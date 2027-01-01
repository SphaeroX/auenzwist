import {
	COMPUTER,
	type GameMap,
	HUMAN,
	type Snapshot,
	type SquadState,
	type StandingKind,
	TICKS_PER_SECOND,
} from "../sim/protocol";
import { isHired } from "./commerce";
import { countOf } from "./rights";
import { wallDistance } from "./wall";

export const GOALS = [
	"woodcutter",
	"food",
	"house",
	"barracks",
	"squad",
	"enemy",
] as const;
export type Goal = (typeof GOALS)[number];

const BUILDINGS: Partial<Record<Goal, readonly StandingKind[]>> = {
	woodcutter: ["woodcutter"],
	food: ["fisher", "garden"],
	house: ["house"],
	barracks: ["barracks"],
};

/** Squads that should march together, and the number that sends them home again. */
export const ARMY = 5;
const BEATEN = 2;

/** Tiles from the wall of the castle; near enough to see it. */
const BEFORE_THE_CASTLE = 12;
/** How long the way over the markets is explained: two minutes. */
const RIGHTS_ADVICE_TICKS = 2 * 60 * TICKS_PER_SECOND;
/** Share of the men that must be left, or filling up is worth a word. */
const STRONG = 2 / 3;

/** Short introduction. Goals are checked off by the state of the match and stay so. */
export class Guide {
	readonly total = GOALS.length;
	/** Own squads. */
	squads = 0;
	private readonly reached: Set<Goal>;
	private hasArmy = false;
	private hasWeakSquad = false;
	private isHungry = false;
	/** The way to the smithy, in a match with research. */
	private toStudy: "scriptorium" | "smithcraft" | null = null;
	/** An own iron mine, if only as a site. The scriptorium should come after it. */
	hasIronMine = false;
	/** The peace is over, so squads come before studies. */
	private isFeud = false;
	/** The markets were not free yet when this was last looked at. */
	private awaitsRights = false;
	/** The markets became free, but the defence of the castle came first. */
	private owesRights = false;
	/** Step until which the markets are explained. */
	private rightsUntil = 0;
	private explainsRights = false;

	constructor(
		private readonly map: GameMap,
		/** Edge length in tiles; without it only the corner counts. */
		private readonly castleSize = 0,
		/** Of a loaded match. */
		reached: readonly Goal[] = [],
	) {
		this.reached = new Set(reached);
	}

	get goals(): Goal[] {
		return [...this.reached];
	}

	get current(): Goal | null {
		return GOALS.find((goal) => !this.reached.has(goal)) ?? null;
	}

	/** Buildings that reach the current goal, or that the advice asks for. */
	get buildings(): readonly StandingKind[] {
		if (this.topic === "scriptorium") return ["scriptorium"];
		return BUILDINGS[this.current ?? "enemy"] ?? [];
	}

	/** What to tell: before the attack on the opponent stand food and the defence. */
	get topic():
		| Goal
		| "army"
		| "refill"
		| "hunger"
		| "rights"
		| "scriptorium"
		| "smithcraft"
		| null {
		if (this.explainsRights) return "rights";
		if (this.current !== "enemy") return this.current;
		if (this.isHungry) return "hunger";
		if (this.toStudy && (this.hasArmy || !this.isFeud)) return this.toStudy;
		if (this.hasArmy) return this.current;
		return this.hasWeakSquad ? "refill" : "army";
	}

	/** The topic is advice on the way and not one of the counted steps. */
	get isAdvice(): boolean {
		return this.topic !== this.current;
	}

	/** Number of the current goal, starting at 1. */
	get step(): number {
		const current = this.current;
		return current ? GOALS.indexOf(current) + 1 : this.total;
	}

	update(snapshot: Snapshot): void {
		const own = snapshot.squads.filter((s) => s.owner === HUMAN);
		this.squads = own.length;
		this.isHungry = snapshot.players[HUMAN]?.goods.food === 0;
		this.hasWeakSquad = own.some(
			(squad) => needsMen(squad) && !isHired(snapshot.commerce, squad.id),
		);
		this.hasArmy =
			this.squads >= ARMY || (this.hasArmy && this.squads > BEATEN);
		for (const goal of GOALS) {
			if (this.isReached(goal, snapshot)) this.reached.add(goal);
		}
		this.toStudy = studyOf(snapshot);
		this.hasIronMine = snapshot.buildings.some(
			({ kind, owner }) => kind === "ironMine" && owner === HUMAN,
		);
		this.isFeud = snapshot.rights?.isOpen === true;
		this.followRights(snapshot);
	}

	/** Hunger or too few squads: the first attack comes when the markets become free. */
	private get isInDanger(): boolean {
		return this.current === "enemy" && (this.isHungry || !this.hasArmy);
	}

	/** The other way to win is told once, when the markets are free and the castle is safe. */
	private followRights({ rights, tick }: Snapshot): void {
		if (rights?.isOpen && this.awaitsRights) this.owesRights = true;
		this.awaitsRights = rights?.isOpen === false;
		const isWanted = rights !== undefined && countOf(rights, HUMAN) === 0;
		if (!isWanted) this.owesRights = false;
		if (this.owesRights && !this.isInDanger) {
			this.owesRights = false;
			this.rightsUntil = tick + RIGHTS_ADVICE_TICKS;
		}
		this.explainsRights =
			isWanted && tick < this.rightsUntil && !this.isInDanger;
	}

	private isReached(goal: Goal, { buildings, squads }: Snapshot): boolean {
		const has = (...kinds: StandingKind[]) =>
			buildings.some(
				(b) => b.owner === HUMAN && b.progress >= 1 && kinds.includes(b.kind),
			);
		const own = squads.filter((squad) => squad.owner === HUMAN);
		switch (goal) {
			case "food":
				return has("fisher", "garden", "dairy");
			case "squad":
				return own.length > 0;
			case "enemy": {
				const castle = this.map.castles[COMPUTER];
				return own.some(
					({ x, y }) =>
						castle !== undefined &&
						wallDistance(castle, this.castleSize, x, y) < BEFORE_THE_CASTLE,
				);
			}
			default:
				return has(goal);
		}
	}
}

/** First the house for the scribes, then the art that opens the smithy, once there are coins. */
function studyOf({ research, buildings }: Snapshot) {
	if (!research || research.known.has("smithcraft")) return null;
	const hasSite = buildings.some(
		({ kind, owner }) => kind === "scriptorium" && owner === HUMAN,
	);
	if (!hasSite) return "scriptorium";
	return research.answers.smithcraft === "ok" ? "smithcraft" : null;
}

function needsMen({ figures, maxFigures, refill }: SquadState): boolean {
	return !refill && figures < maxFigures * STRONG;
}
