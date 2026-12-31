import { t } from "../i18n";
import {
	COMPUTER,
	type GameEvent,
	type House,
	HUMAN,
	type Snapshot,
	STANDARD_HOUSES,
} from "../sim/protocol";
import { houseName } from "./houses";
import type { FrontAt } from "./news";
import { countOf, holderOf } from "./rights";

const LOW_MOOD = 40;

export const TURNING_POINTS = [
	"firstSquad",
	"feud",
	"attack",
	"hungry",
	"ownRights",
	"foeRights",
	"decay",
	"over",
] as const;
export type TurningPoint = (typeof TURNING_POINTS)[number];

/** What was told up to a save. */
export interface ChronicleView {
	points: [TurningPoint, number][];
	lowestMood: number;
	residentsLeft: number;
	buildingsLost: number;
	attackedWithoutSquads: boolean;
	/** The beginning is missing, because the match came out of a file. */
	isPartial: boolean;
}

const BLANK: ChronicleView = {
	points: [],
	lowestMood: 100,
	residentsLeft: 0,
	buildingsLost: 0,
	attackedWithoutSquads: false,
	isPartial: false,
};

function turningPoint(event: GameEvent): TurningPoint | null {
	// The letter tells it first; without one the first announcement does.
	if (event.kind === "feud" || event.kind === "feudLetter") return "feud";
	if (event.kind === "decay") return event.a > 0 ? null : "decay";
	if (event.owner !== HUMAN) return null;
	if (event.kind === "squadReady") return "firstSquad";
	if (event.kind === "underAttack") return "attack";
	return event.kind === "hungry" ? "hungry" : null;
}

/** Counts during the match what the evaluation at its end tells. */
export class Chronicle {
	/** Then nobody can say what went badly. */
	readonly isPartial: boolean;
	private readonly points: Map<TurningPoint, number>;
	private lowestMood: number;
	private residentsLeft: number;
	private buildingsLost: number;
	private attackedWithoutSquads: boolean;
	private last: Snapshot | null = null;
	/** Steps with all rights before the match was loaded, if nobody knows when they began. */
	private heldBefore: readonly number[] | null = null;

	constructor(
		private readonly frontAt: FrontAt = () => "town",
		private readonly foe: House = STANDARD_HOUSES.foe,
		/** Of a loaded match; `null` if nothing is known of it. */
		before: ChronicleView | null = BLANK,
	) {
		const known = before ?? { ...BLANK, isPartial: true };
		this.isPartial = known.isPartial;
		this.points = new Map(known.points);
		this.lowestMood = known.lowestMood;
		this.residentsLeft = known.residentsLeft;
		this.buildingsLost = known.buildingsLost;
		this.attackedWithoutSquads = known.attackedWithoutSquads;
	}

	get view(): ChronicleView {
		return {
			points: [...this.points],
			lowestMood: this.lowestMood,
			residentsLeft: this.residentsLeft,
			buildingsLost: this.buildingsLost,
			attackedWithoutSquads: this.attackedWithoutSquads,
			isPartial: this.isPartial,
		};
	}

	/** After a missing beginning nobody knows what happened for the first time. */
	private isKnown(point: TurningPoint): boolean {
		return !this.isPartial || point === "decay";
	}

	add(snapshot: Snapshot): void {
		this.last = snapshot;
		const mood = snapshot.players[HUMAN]?.mood ?? 100;
		this.lowestMood = Math.min(this.lowestMood, mood);
		// It may have come before the match was loaded.
		const { letter } = snapshot;
		if (letter && letter.from !== HUMAN && !this.points.has("feud")) {
			this.points.set("feud", letter.arrivedTick);
		}
		for (const event of snapshot.events) {
			const point = turningPoint(event);
			const isFar =
				point === "attack" && this.frontAt(event.x, event.y) === "field";
			const isNew = point && this.isKnown(point) && !this.points.has(point);
			if (isNew && !isFar) {
				this.points.set(point, snapshot.tick);
				if (point === "attack") {
					this.attackedWithoutSquads = !snapshot.squads.some(
						(squad) => squad.owner === HUMAN,
					);
				}
			}
			if (event.owner !== HUMAN) continue;
			if (event.kind === "residentLeft") this.residentsLeft += 1;
			if (event.kind === "buildingLost") this.buildingsLost += 1;
		}
		const { rights } = snapshot;
		const holder = holderOf(rights);
		const point = holder === HUMAN ? "ownRights" : "foeRights";
		if (this.isPartial) this.heldBefore ??= rights?.held ?? [];
		const isOlder = holder !== null && (this.heldBefore?.[holder] ?? 0) > 0;
		if (holder !== null && !isOlder && !this.points.has(point)) {
			// In a loaded match it began before.
			this.points.set(point, snapshot.tick - (rights?.held[holder] ?? 0));
		}
		if (snapshot.winner !== null && !this.points.has("over")) {
			this.points.set("over", snapshot.tick);
		}
	}

	course(): { tick: number; key: TurningPoint }[] {
		return [...this.points].map(([key, tick]) => ({ key, tick }));
	}

	weaknesses(): string[] {
		if (this.isPartial) return [];
		const mood = this.lowestMood;
		const found: string[] = [];
		if (this.points.has("hungry")) found.push(t("end.bad.hungry", { mood }));
		else if (this.residentsLeft > 0 && mood < LOW_MOOD) {
			found.push(t("end.bad.left", { amount: this.residentsLeft, mood }));
		}
		if (this.attackedWithoutSquads) {
			found.push(t("end.bad.noSquads", { house: houseName(this.foe) }));
		}
		if (this.buildingsLost > 0) {
			found.push(t("end.bad.buildings", { amount: this.buildingsLost }));
		}
		return found;
	}

	/** Numbers of both houses, human first. */
	totals() {
		const { players = [], buildings = [], rights, research } = this.last ?? {};
		const markets = rights && {
			key: "end.rights" as const,
			values: [HUMAN, COMPUTER].map((owner) => countOf(rights, owner)),
		};
		const last = research
			? {
					key: "end.research" as const,
					values: [research.known.size, research.foe?.size ?? 0],
				}
			: {
					key: "end.buildings" as const,
					values: players.map(
						(_, owner) => buildings.filter((b) => b.owner === owner).length,
					),
				};
		return [
			{ key: "end.residents", values: players.map((p) => p.residents) },
			{ key: "end.soldiers", values: players.map((p) => p.soldiers) },
			{ key: "end.fallen", values: players.map((p) => p.fallen) },
			{ key: "end.coins", values: players.map((p) => p.coinsEarned) },
			last,
			...(markets ? [markets] : []),
		] as const;
	}
}
