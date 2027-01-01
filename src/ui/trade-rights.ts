/** Presets of the market, staples and coins instead of goods. Rules: `crates/sim/src/trade_rights.rs`. */
import {
	type Command,
	type Goods,
	type Preset,
	type SiteState,
	type StapleState,
	type TradeRights,
	WARES,
	type Ware,
	type WorksDefinition,
} from "../sim/protocol";
import { missingGoods } from "./rules";

const NOTHING: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
/** Pieces by which a limit moves. */
export const LIMIT_STEP = 10;

// ---------- Exchange ----------

export interface Swapped {
	/** What leaves the store. */
	paid: Goods;
	/** What the coins stand for. */
	instead: Goods;
	/** Without those that the building costs anyway. */
	coins: number;
}

/** A price as it is really paid: with the exchange on, coins stand for missing wood and stone. */
export function swapped(
	cost: Goods,
	have: Goods,
	rights: TradeRights | undefined,
): Swapped {
	const plain = { paid: cost, instead: NOTHING, coins: 0 };
	if (!rights?.exchange.isOn) return plain;
	const { perThousand } = rights.exchange;
	const { wood, stone } = missingGoods(have, cost);
	const coins =
		Math.ceil((wood * perThousand.wood) / 1000) +
		Math.ceil((stone * perThousand.stone) / 1000);
	if (coins === 0) return plain;
	const paid = {
		...cost,
		wood: cost.wood - wood,
		stone: cost.stone - stone,
		coins: cost.coins + coins,
	};
	return { paid, instead: { ...NOTHING, wood, stone }, coins };
}

/** What a site gives back when it was partly paid with coins. */
export function withShares(
	back: Goods,
	ids: readonly number[],
	rights: TradeRights | undefined,
): Goods {
	const goods = { ...back };
	for (const id of ids) {
		const share = rights?.shares.get(id);
		if (!share) continue;
		goods.wood -= share.wood;
		goods.stone -= share.stone;
		goods.coins += share.coins;
	}
	return goods;
}

// ---------- Presets ----------

/** A price that the player can name, with the most generous step that has it. */
interface NamedPrice {
	coins: number;
	steps: number;
}

type Prices = NonNullable<WorksDefinition["prices"][Ware]>;

/** From the lowest price to the highest, each once. */
export function namedPrices(prices: Prices, isSale: boolean): NamedPrice[] {
	const byCoins = new Map<number, number>();
	const list = isSale ? prices.sell : prices.buy;
	for (const [i, coins] of list.entries()) {
		byCoins.set(coins, isSale ? 0 - i : i);
	}
	return [...byCoins]
		.map(([coins, steps]) => ({ coins, steps }))
		.sort((a, b) => a.coins - b.coins);
}

/** Coins for ten at which a preset trades at the least. */
export function presetCoins(prices: Prices, { isSale, steps }: Preset): number {
	const list = isSale ? prices.sell : prices.buy;
	return list[Math.abs(steps)] ?? 0;
}

/** The preset after its price moved to the next one, `null` at the end of the list. */
export function movedPrice(
	prices: Prices,
	preset: Preset,
	by: 1 | -1,
): Preset | null {
	const all = namedPrices(prices, preset.isSale);
	const coins = presetCoins(prices, preset);
	const next = all[all.findIndex((one) => one.coins === coins) + by];
	return next ? { ...preset, steps: next.steps } : null;
}

/** The preset after its limit moved by ten, `null` where the store ends. */
export function movedLimit(
	preset: Preset,
	by: 1 | -1,
	storage: number,
): Preset | null {
	const stock = preset.stock + by * LIMIT_STEP;
	return stock < 0 || stock > storage ? null : { ...preset, stock };
}

/**
 * What a new preset begins with: the price at rest and the stock of now as its limit, so that
 * nothing is traded before the player has chosen the limit himself. One that turns round keeps
 * the limit that the player has named.
 */
export function newPreset(
	prices: Prices,
	isSale: boolean,
	stock: number,
	old: Preset | null,
): Preset {
	const atRest = (isSale ? prices.sell : prices.buy)[0];
	const steps =
		namedPrices(prices, isSale).find(({ coins }) => coins === atRest)?.steps ??
		0;
	const lots = stock / LIMIT_STEP;
	const limitFor = (sells: boolean) =>
		(sells ? Math.ceil(lots) : Math.floor(lots)) * LIMIT_STEP;
	const isNamed = old !== null && old.stock !== limitFor(old.isSale);
	return { isSale, steps, stock: isNamed ? old.stock : limitFor(isSale) };
}

export function presetOrder(ware: Ware, preset: Preset | null): Command {
	const a = WARES.indexOf(ware);
	if (!preset) return { kind: "preset", a, b: 0, c: 0, d: 0 };
	const { isSale, steps, stock } = preset;
	return { kind: "preset", a, b: isSale ? 2 : 1, c: steps, d: stock };
}

// ---------- Staple ----------

const EMPTY: StapleState = { second: null, reserve: 0, piles: [0, 0] };

export const stapleOf = (
	rights: TradeRights | undefined,
	landing: number,
): StapleState => rights?.staples.get(landing) ?? EMPTY;

const cargoOrder = (a: number, ware: Ware | null, c: number): Command => ({
	kind: "loadRafts",
	a,
	b: ware ? WARES.indexOf(ware) : -1,
	c,
});
const secondOrder = (a: number, ware: Ware | null, c: number): Command => ({
	kind: "staple",
	a,
	b: ware ? WARES.indexOf(ware) : -1,
	c,
});

/** Orders after a click on a ware: takes it, lets go of it, or puts it in place of the first. */
export function wareOrders(
	landing: number,
	{ cargo, reserve }: Pick<SiteState, "cargo" | "reserve">,
	{ second, reserve: other }: StapleState,
	ware: Ware,
): Command[] {
	if (ware === second) return [secondOrder(landing, null, 0)];
	if (ware === cargo) {
		// The second ware moves up with its pile.
		const rest = second ? other : reserve;
		return [cargoOrder(landing, second, rest)];
	}
	if (!cargo) return [cargoOrder(landing, ware, reserve)];
	const added = secondOrder(landing, ware, reserve);
	return second ? [cargoOrder(landing, second, other), added] : [added];
}

/** Orders after a step of the rest: the first ware belongs to the landing, the second to the staple. */
export const restOrder = (
	landing: number,
	ware: Ware,
	isSecond: boolean,
	reserve: number,
): Command => (isSecond ? secondOrder : cargoOrder)(landing, ware, reserve);
