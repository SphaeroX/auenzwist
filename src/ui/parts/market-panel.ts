import { t } from "../../i18n";
import { HUMAN } from "../../sim/protocol";
import { formatNumber, formatTicks } from "../format";
import type { Match } from "../match";
import { type Deal, type Offer, offers } from "../trade";
import { h, type VNode } from "../vdom";
import { arrow, closeButton, icon, WARE_ICONS } from "./common";
import { presetButton } from "./preset-panel";

/** Buying and selling, one row for each ware. Boards: `DeskMarket`, `TradeMarks`. */
export function marketPanel(match: Match): VNode | null {
	const rows = offers(match.snapshot, match.definitions);
	if (rows.length === 0) return null;
	const hasPresets = match.research?.knows("marketOrder") === true;
	const rivalIron = match.snapshot?.boughtIron?.[1 - HUMAN] ?? 0;
	const dayLeft = match.snapshot?.commerce?.day.ticksLeft ?? 0;
	return h(
		"section",
		{
			class: `azs-game-mapp ui-trade ui-market${hasPresets ? " azs-research-market" : ""}`,
			"aria-labelledby": "market-title",
			"data-overlay": true,
		},
		h(
			"header",
			{},
			icon("trade-market", 48),
			h(
				"div",
				{},
				h(
					"h2",
					{
						class: "title-md",
						id: "market-title",
						tabindex: -1,
						"data-overlay-focus": true,
					},
					t("building.market.name"),
				),
				h("p", { class: "body" }, t("market.hint")),
				dayLeft > 0 &&
					h(
						"p",
						{ class: "body azs-research-off" },
						t("marketDay.hint", { time: formatTicks(dayLeft) }),
					),
				rivalIron > 0 &&
					h(
						"p",
						{ class: "body" },
						t("market.rivalIron", { house: match.foeName, amount: rivalIron }),
					),
			),
		),
		h(
			"table",
			{ class: "azs-game-tab2 ui-market-tab" },
			h(
				"thead",
				{},
				h(
					"tr",
					{ class: "caption" },
					...COLUMNS.map((key) => h("th", { scope: "col" }, t(key))),
					hasPresets && h("th", { scope: "col" }, t("preset.column")),
				),
			),
			h("tbody", {}, ...rows.map((offer) => row(match, offer, hasPresets))),
		),
		closeButton(t("market.close"), () => match.toggleOverlay("market")),
	);
}

const COLUMNS = [
	"market.ware",
	"market.stock",
	"market.price",
	"market.buy",
	"market.sell",
] as const;

function row(
	match: Match,
	{ ware, stock, trend, buy, sell }: Offer,
	hasPresets: boolean,
): VNode {
	const name = t(`good.${ware}`);
	const dir = { usual: null, high: "down", low: "up" }[trend];
	return h(
		"tr",
		{ key: ware, "data-open": match.openPreset === ware },
		h(
			"th",
			{ scope: "row", class: "label" },
			h("span", { class: "ui-ware" }, icon(WARE_ICONS[ware], 28), name),
		),
		h("td", { class: "value" }, formatNumber(stock)),
		h(
			"td",
			{},
			h(
				"span",
				{ class: "ui-market-trend caption", "data-dir": dir },
				dir && arrow(),
				t(`market.trend.${trend}`),
			),
		),
		h(
			"td",
			{},
			deal(buy, t("market.buyLabel", { name, coins: buy.coins }), "", () =>
				match.buy(ware),
			),
		),
		h(
			"td",
			{},
			deal(sell, t("market.sellLabel", { name, coins: sell.coins }), "+", () =>
				match.sell(ware),
			),
		),
		hasPresets && h("td", {}, presetButton(match, ware)),
	);
}

function deal(
	{ coins, block }: Deal,
	label: string,
	sign: string,
	onClick: () => void,
): VNode {
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary label",
			"aria-label": block ? t("market.blocked", { label, block }) : label,
			"aria-disabled": block ? "true" : null,
			onClick,
		},
		h(
			"span",
			{ class: "ui-market-cost" },
			`${sign}${formatNumber(coins)}`,
			icon("coin", 18),
		),
		block && h("span", { class: "ui-market-why" }, block),
	);
}
