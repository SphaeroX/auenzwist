import {
	type BuildingKind,
	COMPUTER,
	type GameMap,
	HUMAN,
	type Snapshot,
	type SquadState,
} from "../sim/protocol";
import { wallDistance } from "./wall";

const GOALS = [
	"woodcutter",
	"food",
	"house",
	"barracks",
	"squad",
	"enemy",
] as const;
export type Goal = (typeof GOALS)[number];

const BUILDINGS: Partial<Record<Goal, readonly BuildingKind[]>> = {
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
/** Share of the men that must be left, or filling up is worth a word. */
const STRONG = 2 / 3;

/** Short introduction. Goals are checked off by the state of the match and stay so. */
export class Guide {
	readonly total = GOALS.length;
	/** Own squads. */
	squads = 0;
	private readonly reached = new Set<Goal>();
	private hasArmy = false;
	private hasWeakSquad = false;
	private isHungry = false;

	constructor(
		private readonly map: GameMap,
		/** Edge length in tiles; without it only the corner counts. */
		private readonly castleSize = 0,
	) {}

	get current(): Goal | null {
		return GOALS.find((goal) => !this.reached.has(goal)) ?? null;
	}

	/** Buildings that reach the current goal. */
	get buildings(): readonly BuildingKind[] {
		return BUILDINGS[this.current ?? "enemy"] ?? [];
	}

	/** What to tell: before the attack on the opponent stand food and the defence. */
	get topic(): Goal | "army" | "refill" | "hunger" | null {
		if (this.current !== "enemy") return this.current;
		if (this.isHungry) return "hunger";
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
		this.hasWeakSquad = own.some(needsMen);
		this.hasArmy =
			this.squads >= ARMY || (this.hasArmy && this.squads > BEATEN);
		for (const goal of GOALS) {
			if (this.isReached(goal, snapshot)) this.reached.add(goal);
		}
	}

	private isReached(goal: Goal, { buildings, squads }: Snapshot): boolean {
		const has = (...kinds: BuildingKind[]) =>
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

function needsMen({ figures, maxFigures, refill }: SquadState): boolean {
	return !refill && figures < maxFigures * STRONG;
}
