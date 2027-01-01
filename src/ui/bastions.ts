/**
 * Outworks, the way into the keep and hoardings, as the interface needs them. Rules:
 * `crates/sim/src/bastions.rs`.
 */
import { t } from "../i18n";
import {
	type Bastions,
	type Command,
	type Garrison,
	type Goods,
	HUMAN,
	type Reason,
	type Snapshot,
	type SquadState,
	TICKS_PER_SECOND,
	type Tile,
	tileOperand,
	type WallPiece,
	type Walls,
} from "../sim/protocol";
import { type SquadAround, SquadWork } from "./squad-work";
import { rulesOf } from "./walls";

interface OutworkAround extends SquadAround {
	state(): Bastions | undefined;
}

export class OutworkWork extends SquadWork {
	constructor(private readonly outworks: OutworkAround) {
		super(outworks);
	}

	get cost(): Goods | null {
		return this.outworks.state()?.outwork.cost ?? null;
	}

	get seconds(): number {
		const { buildTicks = 0 } = this.outworks.state()?.outwork ?? {};
		return buildTicks / TICKS_PER_SECOND;
	}

	protected get isTaken(): boolean {
		const all = this.outworks.state()?.outworks ?? [];
		return all.some(({ owner }) => owner === HUMAN);
	}

	protected order(a: number, at: Tile): Command {
		return { kind: "buildOutwork", a, b: tileOperand(at) };
	}

	protected draw(at: Tile | null, isAllowed: boolean): void {
		this.around.world.setOutwork?.(at && { ...at, isAllowed });
	}
}

interface KeepAround {
	plan(command: Command): Promise<Reason>;
	knowsHow(): boolean;
	chosen(): SquadState[];
	/** From a squad to the own castle, in tiles. */
	distance(squad: SquadState): number;
	/** An answer came. */
	changed(): void;
}

/** The order into the keep: which of the chosen squads goes, and what speaks against it. */
export class KeepWork {
	/** The last answer and whom it is about. */
	private answer: { squad: number; reason: Reason } | null = null;
	private request = 0;

	constructor(private readonly around: KeepAround) {}

	/** The chosen squad on foot that stands nearest to the castle. */
	get candidate(): SquadState | null {
		if (!this.around.knowsHow()) return null;
		const able = this.around
			.chosen()
			.filter(({ kind }) => kind !== "mountedKnight");
		const { distance } = this.around;
		return able.sort((a, b) => distance(a) - distance(b))[0] ?? null;
	}

	/** Why it cannot go in, or `null`. */
	get block(): string | null {
		const { answer, candidate } = this;
		if (!answer || answer.squad !== candidate?.id) return t("siege.checking");
		switch (answer.reason) {
			case "ok":
				return null;
			case "notNearCastle":
				return t("keep.near");
			case "onlyOne":
				return t("keep.taken");
			case "tooFewMen":
				return t("keep.tooFew");
			default:
				return t(`reason.${answer.reason}`);
		}
	}

	/** Asks anew, as the squad walks and its men fall. */
	async ask(): Promise<void> {
		const { candidate } = this;
		this.request += 1;
		const { request } = this;
		if (!candidate) {
			this.answer = null;
			return;
		}
		const { id: a } = candidate;
		const reason = await this.around.plan({ kind: "garrison", a, b: 1 });
		if (request !== this.request) return;
		this.answer = { squad: a, reason };
		this.around.changed();
	}
}

export const ownGarrison = (snapshot: Snapshot | null): Garrison | null =>
	snapshot?.bastions?.garrisons.find(({ owner }) => owner === HUMAN) ?? null;

/** Why the men cannot come out, or `null`. */
export function garrisonBlock({ answer }: Garrison): string | null {
	if (answer === "ok") return null;
	return t(answer === "notReady" ? "keep.mendFirst" : `reason.${answer}`);
}

export const isOutwork = (
	bastions: Bastions | undefined,
	{ line }: WallPiece,
): boolean => bastions?.outworks.some((one) => one.line === line) ?? false;

export interface HoardedLine {
	/** Pieces of the stretch that can carry one, towers and gates among them. */
	all: number;
	/** Of those, how many have one that stands. */
	done: number;
	/** Of those, how many have none and none under construction. */
	missing: number;
	/** Seconds until the last one stands, 0 if none is being built. */
	seconds: number;
	burns: boolean;
}

/** Hoardings on the whole stretch of a piece, `null` where none can hang. */
export function hoardingsOn(
	{ hoardings }: Bastions,
	walls: Walls,
	piece: WallPiece,
): HoardedLine | null {
	const pieces = walls.pieces.filter(
		(one) =>
			one.line === piece.line &&
			one.owner === piece.owner &&
			one.isUp &&
			rulesOf(walls, one).hasCrown,
	);
	if (pieces.length === 0) return null;
	const own = pieces.flatMap(({ id }) => hoardings.get(id) ?? []);
	const ticks = Math.max(0, ...own.map(({ readyTicks }) => readyTicks));
	return {
		all: pieces.length,
		done: own.filter(({ readyTicks }) => readyTicks === 0).length,
		missing: pieces.length - own.length,
		seconds: ticks / TICKS_PER_SECOND,
		burns: own.some(({ burnTicks }) => burnTicks > 0),
	};
}

export function timesOf(cost: Goods, amount: number): Goods {
	const { wood, stone, iron, food, coins } = cost;
	return {
		wood: wood * amount,
		stone: stone * amount,
		iron: iron * amount,
		food: food * amount,
		coins: coins * amount,
	};
}
