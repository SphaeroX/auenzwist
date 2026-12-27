/** Fields, workshops, market and rafts for tests of the interface. Numbers as in `docs/demo.md`. */
import {
	type Definitions,
	type Goods,
	type LackState,
	type PlayerState,
	type SiteState,
	type Snapshot,
	type Trade,
	type TraderState,
	WARES,
	type Ware,
	type WorkDefinition,
	type WorkKind,
} from "../../src/sim/protocol";
import { folkDefinitions, folkSnapshot } from "./folk-state";
import { goods } from "./state";

const work = (
	kind: WorkKind,
	cost: Partial<Goods>,
	more: Partial<WorkDefinition>,
): WorkDefinition => ({
	kind,
	size: 2,
	cost: goods(cost),
	buildSeconds: 20,
	workers: 2,
	hp: 300,
	housing: 0,
	storage: 0,
	produces: null,
	perMinute: 0,
	input: null,
	load: 0,
	...more,
});

const from = (ware: Ware, amount: number) => ({ input: { ware, amount } });

/** Coins for a lot at rest, by hand from the research of Task_10. */
const lot = (buy: number, sell: number, raft: number) => ({
	buy: Array.from({ length: 11 }, (_, i) => buy + 6 * i),
	sell: Array.from({ length: 11 }, (_, i) => sell - i),
	raft,
});

export const tradeDefinitions: Definitions = {
	...folkDefinitions,
	works: {
		buildings: [
			work(
				"grainField",
				{ wood: 20 },
				{ size: 3, produces: "grain", perMinute: 8, load: 3 },
			),
			work(
				"flaxField",
				{ wood: 20 },
				{ size: 3, produces: "flax", perMinute: 8, load: 3 },
			),
			work(
				"mill",
				{ wood: 80, stone: 40 },
				{
					size: 3,
					workers: 3,
					produces: "flour",
					perMinute: 9,
					load: 4,
					...from("grain", 4),
				},
			),
			work(
				"bakery",
				{ wood: 40, stone: 20 },
				{ produces: "bread", perMinute: 36, load: 18, ...from("flour", 3) },
			),
			work(
				"weaver",
				{ wood: 40, stone: 20 },
				{ produces: "cloth", perMinute: 4, load: 2, ...from("flax", 4) },
			),
			work(
				"smithy",
				{ wood: 40, stone: 30 },
				{ produces: "tools", perMinute: 6, load: 2, ...from("iron", 2) },
			),
			work("market", { wood: 30, stone: 20 }, { size: 3, workers: 0 }),
			work("landing", { wood: 30, stone: 10 }, { workers: 1 }),
		],
		prices: {
			wood: lot(10, 6, 8),
			stone: lot(16, 10, 14),
			iron: lot(36, 24, 33),
			food: lot(12, 8, 11),
			grain: lot(18, 12, 16),
			flour: lot(46, 30, 41),
			flax: lot(18, 12, 16),
			cloth: lot(96, 64, 88),
			tools: lot(46, 30, 41),
			arms: lot(46, 30, 41),
		},
		lot: 10,
		largestRaft: 20,
		raftJourneyTicks: 300,
		raftPauseTicks: 1200,
		toolTicks: 2400,
		armedPercent: 110,
	},
};

const everyWare = (some: Partial<Record<Ware, number>>) =>
	Object.fromEntries(WARES.map((ware) => [ware, some[ware] ?? 0])) as Record<
		Ware,
		number
	>;

export const trader = (
	stock: Partial<Record<Ware, number>> = {},
	more: Partial<Omit<TraderState, "stock">> = {},
): TraderState => ({
	stock: everyWare(stock),
	armed: 0,
	hasBread: false,
	lacks: [],
	...more,
});

export const lack = (part: Partial<LackState> = {}): LackState => ({
	stalled: 30,
	ware: "grain",
	cause: "noBuilding",
	kind: "grainField",
	building: null,
	need: 9,
	supply: 0,
	...part,
});

export const site = (part: Partial<SiteState> = {}): SiteState => ({
	supply: 0,
	ready: 0,
	makes: null,
	toolTicks: 0,
	cargo: null,
	reserve: 0,
	raftProgress: 1,
	riverTiles: 12,
	...part,
});

interface TradePart {
	/** Goods of the player and the other wares. */
	stock?: Partial<Record<Ware, number>>;
	own?: Partial<Omit<TraderState, "stock">>;
	steps?: Partial<Record<Ware, number>>;
	sites?: Trade["sites"];
	rafts?: Trade["rafts"];
	player?: Partial<PlayerState>;
	folk?: Parameters<typeof folkSnapshot>[0];
}

/** A snapshot whose first player owns `stock`. */
export const tradeSnapshot = (
	{ stock = {}, own, steps = {}, sites, rafts, player, folk }: TradePart = {},
	rest: Partial<Omit<Snapshot, "folk" | "players" | "trade">> = {},
): Snapshot => {
	const have: Partial<Record<Ware, number>> = {
		wood: 200,
		stone: 100,
		food: 80,
		coins: 100,
		...stock,
	};
	const { wood, stone, iron, food, coins } = everyWare(have);
	return {
		...folkSnapshot(folk ?? {}, {
			...rest,
			player: { goods: { wood, stone, iron, food, coins }, ...player },
		}),
		trade: {
			priceSteps: everyWare(steps),
			players: [trader(have, own), trader()],
			sites: sites ?? new Map(),
			rafts: rafts ?? [],
		},
	};
};
