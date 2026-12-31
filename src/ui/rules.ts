/** What the interface derives from the rules of the match: costs, reasons, levels. */
import { t } from "../i18n";
import {
	type BuildingDefinition,
	type Formation,
	GOODS,
	type Good,
	type Goods,
	MOOD_FLAGS,
	type PlayerState,
	type StandingBuilding,
	type TroopDefinition,
	type TroopKind,
} from "../sim/protocol";

/** Share of the price that comes back for something finished. */
const REFUND_PERCENT = 50;

export function goodsList(goods: Goods): { good: Good; amount: number }[] {
	return GOODS.map((good) => ({ good, amount: goods[good] })).filter(
		({ amount }) => amount > 0,
	);
}

function goodsText(goods: Goods): string {
	return goodsList(goods)
		.map(({ good, amount }) => `${amount} ${t(`good.${good}`)}`)
		.join(", ");
}

export function costText(cost: Goods): string {
	return goodsText(cost) || t("build.free");
}

export function missingGoods(have: Goods, cost: Goods): Goods {
	const missing = { ...cost };
	for (const good of GOODS) {
		missing[good] = Math.max(0, cost[good] - have[good]);
	}
	return missing;
}

/** What of a price is missing, or `null`. */
export function goodsBlock(have: Goods, cost: Goods): string | null {
	const missing = missingGoods(have, cost);
	const [first, ...others] = goodsList(missing);
	if (!first) return null;
	const isOne = first.amount === 1 && others.length === 0;
	return t(isOne ? "build.missingOne" : "build.missing", {
		goods: goodsText(missing),
	});
}

/** What comes back when something is torn down. The simulation rounds down as well. */
export function refundOf(cost: Goods, isFinished: boolean): Goods {
	const back = { ...cost };
	if (isFinished) {
		for (const good of GOODS) {
			back[good] = Math.floor((cost[good] * REFUND_PERCENT) / 100);
		}
	}
	return back;
}

/** Goods in a sentence, "40 Holz und 20 Stein". */
export function goodsInWords(goods: Goods): string {
	const parts = goodsList(goods).map(
		({ good, amount }) => `${amount} ${t(`good.${good}`)}`,
	);
	const last = parts.pop() ?? "";
	return parts.length > 0
		? t("goods.and", { first: parts.join(", "), last })
		: last;
}

/** Why a building cannot be chosen, or `null`. */
export function buildBlock(
	building: Pick<BuildingDefinition, "cost">,
	player: PlayerState,
): string | null {
	return goodsBlock(player.goods, building.cost);
}

/** Why a barracks cannot take this order, or `null`. */
export function trainBlock(
	troop: TroopDefinition,
	player: PlayerState,
	barracks: StandingBuilding,
): string | null {
	if (barracks.progress < 1) return t("reason.notFinished");
	return recruitBlock(troop.cost, troop.figures, player);
}

/** Why so many residents cannot be armed for this price, or `null`. */
export function recruitBlock(
	cost: Goods,
	men: number,
	player: PlayerState,
): string | null {
	const goods = goodsBlock(player.goods, cost);
	if (goods) return goods;
	const people = men - player.freeWorkers;
	if (people <= 0) return null;
	return people === 1
		? t("training.missingPerson")
		: t("training.missingPeople", { amount: people });
}

/** Why a kind cannot stand like this, or `null`. The simulation refuses the same. */
export function formationBlock(
	troop: TroopKind,
	formation: Formation,
): string | null {
	if (formation === "line") return null;
	if (troop === "archer") return t("squad.onlyLine");
	if (troop === "sapper") return t("squad.onlyLine.sapper");
	return troop === "mountedKnight" && formation === "shieldWall"
		? t("squad.noShieldWall")
		: null;
}

const GOOD_FLAGS: ReadonlySet<string> = new Set([
	"variedFood",
	"tavern",
	"plentyOfFood",
]);

export function moodReasons(flags: number): { text: string; good: boolean }[] {
	return (Object.keys(MOOD_FLAGS) as (keyof typeof MOOD_FLAGS)[])
		.filter((flag) => flags & MOOD_FLAGS[flag])
		.map((flag) => ({
			text: t(`mood.flag.${flag}`),
			good: GOOD_FLAGS.has(flag),
		}));
}

export function moodLevel(mood: number): "good" | "medium" | "bad" {
	if (mood >= 60) return "good";
	return mood >= 40 ? "medium" : "bad";
}

export function moraleLevel(
	morale: number,
): "firm" | "uneasy" | "wavering" | "fleeing" {
	if (morale >= 70) return "firm";
	if (morale >= 40) return "uneasy";
	return morale >= 20 ? "wavering" : "fleeing";
}
