/** Matches with research for tests of the interface. Numbers as in `docs/research/Task_18-research.md`. */
import {
	ADVANCES,
	type Advance,
	type AdvanceRules,
	type Definitions,
	type Reason,
	type ResearchState,
	type ResearchWay,
	type Snapshot,
	type StandingBuilding,
} from "../../src/sim/protocol";
import { building, goods } from "./state";
import { tradeDefinitions, tradeSnapshot } from "./trade-state";

const COINS = [40, 70, 110, 150, 200];
const TICKS = [600, 900, 1200, 1500, 1800];
/** Step and place of the other choice for the seven of each way. */
const PLACES: readonly (readonly [step: number, other: number])[] = [
	[1, 0],
	[2, 0],
	[3, 1],
	[3, -1],
	[4, 0],
	[5, 1],
	[5, -1],
];
const WAYS: readonly ResearchWay[] = ["trade", "fortress", "war"];

const rulesOf = (i: number): AdvanceRules => {
	const [step, other] = PLACES[i % 7] ?? [1, 0];
	return {
		way: WAYS[Math.floor(i / 7)] ?? "trade",
		step,
		alternative: other === 0 ? null : (ADVANCES[i + other] ?? null),
		coins: COINS[step - 1] ?? 0,
		ticks: TICKS[step - 1] ?? 0,
	};
};
const each = <T>(of: (id: Advance, i: number) => T) =>
	Object.fromEntries(ADVANCES.map((id, i) => [id, of(id, i)])) as Record<
		Advance,
		T
	>;

export const researchDefinitions: Definitions = {
	...tradeDefinitions,
	research: {
		advances: each((_, i) => rulesOf(i)),
		buildings: [
			{
				kind: "scriptorium",
				size: 2,
				cost: goods({ wood: 40, stone: 30 }),
				buildSeconds: 20,
				workers: 2,
				hp: 450,
				housing: 0,
				storage: 0,
				produces: null,
				perMinute: 0,
			},
		],
		scribes: 2,
	},
};

interface ResearchPart {
	known?: readonly Advance[];
	running?: { advance: Advance; left: number } | null;
	scribes?: number;
	hasDesk?: boolean;
	foe?: readonly Advance[] | null;
	coins?: number;
}

/** As the simulation would answer, in its order. */
function answerTo(id: Advance, part: Required<ResearchPart>): Reason {
	const { step, alternative, way, coins } = rulesOf(ADVANCES.indexOf(id));
	const { known, running, hasDesk } = part;
	if (known.includes(id)) return "alreadyKnown";
	const isGone =
		alternative !== null &&
		(known.includes(alternative) || running?.advance === alternative);
	if (isGone) return "excluded";
	const isBefore = (other: Advance) => {
		const rules = rulesOf(ADVANCES.indexOf(other));
		return rules.way === way && rules.step === step - 1;
	};
	if (step > 1 && !known.some(isBefore)) return "earlierStep";
	if (!hasDesk) return "needsScriptorium";
	if (running) return "researchRunning";
	return part.coins < coins ? "notEnoughGoods" : "ok";
}

export function researchState(part: ResearchPart = {}): ResearchState {
	const all = {
		known: [],
		running: null,
		scribes: 2,
		hasDesk: true,
		foe: null,
		coins: 100,
		...part,
	};
	return {
		known: new Set(all.known),
		running: all.running,
		scribes: all.scribes,
		hasDesk: all.hasDesk,
		foe: all.foe && new Set(all.foe),
		answers: each((id) => answerTo(id, all)),
	};
}

export const DESK = 77;
/** The own scriptorium, finished and fully manned. */
export const desk = (
	part: Partial<StandingBuilding> = {},
): StandingBuilding => ({
	...building({ id: DESK, x: 20, y: 60, workers: 2, maxWorkers: 2 }),
	kind: "scriptorium",
	...part,
});

export const researchSnapshot = (
	part: ResearchPart = {},
	rest: Partial<Omit<Snapshot, "folk" | "players" | "trade">> = {},
): Snapshot => ({
	...tradeSnapshot(
		{ stock: { coins: part.coins ?? 100 } },
		{ buildings: [], ...rest },
	),
	research: researchState(part),
});
