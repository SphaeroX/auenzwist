/** Notices when the house of the opponent has something to say, and lets it speak seldom. */
import { t } from "../i18n";
import {
	COMPUTER,
	type House,
	HUMAN,
	type Snapshot,
	type SquadState,
	TICKS_PER_SECOND,
	WALL_PARTS,
} from "../sim/protocol";
import { houseName } from "./houses";
import type { News } from "./news";

type Occasion = "march" | "retreat" | "breach";

/** Between any two sayings, and between two on the same occasion. */
const PAUSE_MS = 60_000;
const SAME_PAUSE_MS = 5 * PAUSE_MS;
/** What could not be said for so long is not said any more. */
const WAIT_MS = 20_000;
/** An announced attack is given up after so long: `LONGEST_WAIT` in `opponent.rs`. */
const GIVEN_UP_TICKS = 120 * TICKS_PER_SECOND;
/** Tiles around his castle in which a squad of the opponent is at home. */
const HOME_TILES = 16;
/** Only these are built with mortar. */
const STONE: readonly unknown[] = ["wall", "gate", "tower"];

export class Sayings {
	/** The army was sent out; once it was seen out there it can turn back. */
	private hasMarched = false;
	private isOut = false;
	private waiting: { occasion: Occasion; since: number } | null = null;
	private lastAt = Number.NEGATIVE_INFINITY;
	private readonly told = new Map<Occasion, number>();

	constructor(
		private readonly news: News,
		private readonly foe: House,
		/** Middle of his castle, in tiles. */
		private readonly home: { x: number; y: number },
	) {}

	/** `isHidden` while no messages are shown. */
	add(
		before: Snapshot | null,
		next: Snapshot,
		{ now, isHidden }: { now: number; isHidden: boolean },
	): void {
		if (next.winner !== null) {
			this.waiting = null;
			return;
		}
		const occasion = this.notice(before, next);
		if (occasion) this.waiting = { occasion, since: now };
		if (!isHidden) this.speak(now);
	}

	private notice(before: Snapshot | null, next: Snapshot): Occasion | null {
		const hasSetOut = setsOut(before, next);
		this.hasMarched ||= hasSetOut;
		const turnsBack = this.turnsBack(before, next);
		const isBroken = next.events.some(
			({ kind, owner, a }) =>
				kind === "wallLost" && owner === HUMAN && STONE.includes(WALL_PARTS[a]),
		);
		if (isBroken) return "breach";
		if (hasSetOut) return "march";
		return turnsBack ? "retreat" : null;
	}

	/** Whether the last ones who were out there have been called back. */
	private turnsBack(before: Snapshot | null, next: Snapshot): boolean {
		if (!this.hasMarched) return false;
		const away = next.squads.filter(
			(squad) => squad.owner === COMPUTER && !this.isAtHome(squad),
		);
		const goOn = away.filter(
			({ id, order }) =>
				(order === "attack" || order === "move") && !flees(next, id),
		);
		if (goOn.length > 0) {
			this.isOut = true;
			return false;
		}
		if (!this.isOut) return false;
		const isCalled = away.some(({ id, order }) => {
			const was = before?.squads.find((squad) => squad.id === id);
			const isNew = was !== undefined && was.order !== "retreat";
			return order === "retreat" && isNew && !flees(next, id);
		});
		if (isCalled || away.length === 0) {
			this.isOut = false;
			this.hasMarched = false;
		}
		return isCalled;
	}

	private isAtHome({ x, y }: SquadState): boolean {
		return Math.hypot(x - this.home.x, y - this.home.y) <= HOME_TILES;
	}

	private speak(now: number): void {
		if (!this.waiting) return;
		const { occasion, since } = this.waiting;
		const last = this.told.get(occasion) ?? Number.NEGATIVE_INFINITY;
		const isTooSoon =
			now - this.lastAt < PAUSE_MS || now - last < SAME_PAUSE_MS;
		if (isTooSoon || now - since > WAIT_MS) {
			this.waiting = null;
			return;
		}
		const { foe } = this;
		const title = t(`saying.${occasion}`, { house: houseName(foe) });
		const text = sayingOf(foe, occasion);
		if (!this.news.say(text, { house: foe, title }, now)) return;
		this.waiting = null;
		this.lastAt = now;
		this.told.set(occasion, now);
	}
}

/** What a house says, in quotation marks. */
export const sayingOf = (
	house: House,
	occasion: Occasion | "letter" | "victory" | "defeat",
): string =>
	t("saying.quote", { text: t(`house.${house}.saying.${occasion}`) });

/** Whether an announced army has left, and neither waits any longer nor gave up. */
function setsOut(before: Snapshot | null, next: Snapshot): boolean {
	const due = before?.feudTick ?? null;
	if (due === null || due === next.feudTick || next.letter?.isTruce)
		return false;
	return next.tick >= due && next.tick < due + GIVEN_UP_TICKS;
}

const flees = ({ war }: Snapshot, id: number): boolean =>
	war?.squads.get(id)?.flees ?? false;
