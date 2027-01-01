/** Toll, carts, hired men and market days in words. Rules: `crates/sim/src/commerce.rs`. */
import { t } from "../i18n";
import {
	type CartRoute,
	type Commerce,
	HUMAN,
	type PlayerState,
	type Snapshot,
	TICKS_PER_SECOND,
	type TroopKind,
	WARES,
	type Ware,
	type WorksDefinition,
} from "../sim/protocol";
import { formatSeconds } from "./format";
import { goodsBlock } from "./rules";
import type { Note } from "./trade";

/** Whoever builds or breaks walls is no mercenary, and knights cost iron. */
export const FOR_HIRE: readonly TroopKind[] = ["spearman", "archer"];

/** "Noch 28 Sekunden" */
function restText(ticks: number): string {
	const seconds = Math.ceil(ticks / TICKS_PER_SECOND);
	return seconds === 1
		? t("commerce.restsOne")
		: t("commerce.rests", { seconds });
}

// ---------- Toll ----------

/** What a landing gets from strange merchants. */
export function tollView({ toll }: Commerce, landing: number): Note {
	if (toll.landing === landing && !toll.stop) {
		const text = t("toll.pays", { amount: toll.coins });
		return { text, note: t("toll.each") };
	}
	const isOther = toll.landing !== null && toll.landing !== landing;
	const stop = toll.stop ?? "noWay";
	const note = isOther ? t("toll.other") : t(`toll.stop.${stop}`);
	return { text: t("toll.none"), note, isBad: !isOther };
}

// ---------- Carts ----------

const NO_ROUTE: CartRoute = {
	ware: null,
	reserve: 0,
	ticksLeft: 0,
	hasWay: true,
};

export const routeOf = (
	commerce: Commerce | undefined,
	market: number,
): CartRoute => commerce?.carts.routes.get(market) ?? NO_ROUTE;

/** What the cart of a market does next, and what it will bring. */
export function cartView(
	{ commerce, trade }: Snapshot,
	{ lot, largestRaft, prices }: WorksDefinition,
	{ ware, reserve, ticksLeft, hasWay }: CartRoute,
): { cart: Note; revenue: number } {
	const alone = (text: string, note: string, isBad = false) => ({
		cart: { text, note, isBad },
		revenue: 0,
	});
	const left = formatSeconds(ticksLeft / TICKS_PER_SECOND);
	const { pauseTicks, journeyTicks } = commerce?.carts ?? {
		pauseTicks: 0,
		journeyTicks: 0,
	};
	const isAway =
		ticksLeft > pauseTicks - journeyTicks &&
		(commerce?.wagons ?? []).some(({ owner }) => owner === HUMAN);
	if (isAway) return alone(t("cart.away"), t("cart.next", { time: left }));
	if (!ware) return alone(t("cart.none"), t("raft.choose"));
	const waits = t("cart.waits");
	if (!hasWay) return alone(waits, t("cart.noWay"), true);
	const stock = trade?.players[HUMAN]?.stock[ware] ?? 0;
	const spare = Math.min(Math.max(stock - reserve, 0), largestRaft);
	// Only whole lots are sold.
	const lots = Math.floor(spare / lot);
	if (lots === 0) {
		return spare > 0
			? alone(waits, t("raft.from", { amount: lot }))
			: alone(waits, t("staple.nothing"), true);
	}
	const text = `${lots * lot} ${t(`good.${ware}`)}`;
	const note =
		ticksLeft > 0 ? t("raft.leaves", { time: left }) : t("raft.leavesNow");
	return { cart: { text, note }, revenue: lots * (prices[ware]?.raft ?? 0) };
}

export const wareId = (ware: Ware | null) => (ware ? WARES.indexOf(ware) : -1);

// ---------- Market day ----------

export interface MarketDayView {
	isRunning: boolean;
	/** Why it cannot be called now, or how long it still lasts. */
	block: string | null;
}

export function marketDayView(
	{ day }: Commerce,
	{ goods }: PlayerState,
): MarketDayView {
	const { ticksLeft, rest, answer, price } = day;
	if (ticksLeft > 0) return { isRunning: true, block: restText(ticksLeft) };
	const block = () => {
		switch (answer) {
			case "ok":
				return null;
			case "notReady":
				return rest < 60 * TICKS_PER_SECOND
					? restText(rest)
					: t("marketDay.rests", {
							time: formatSeconds(rest / TICKS_PER_SECOND),
						});
			case "notEnoughGoods":
				return goodsBlock(goods, price) ?? t("reason.notEnoughGoods");
			case "enemyNear":
				return t("marketDay.enemies");
			default:
				return t(`reason.${answer}`);
		}
	};
	return { isRunning: false, block: block() };
}

// ---------- Hired men ----------

/** Why no mercenaries come to this barracks, or `null`. */
export function hireBlock(
	{ hire }: Commerce,
	{ goods }: PlayerState,
	barracks: number,
): string | null {
	const rest = hire.rests.get(barracks) ?? 0;
	return rest > 0 ? restText(rest) : goodsBlock(goods, hire.price);
}

/** Whether mercenaries serve in a squad. It cannot be filled up then. */
export const isHired = (
	commerce: Commerce | undefined,
	squad: number,
): boolean => (commerce?.hire.men.get(squad) ?? 0) > 0;
