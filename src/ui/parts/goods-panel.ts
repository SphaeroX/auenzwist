import { t } from "../../i18n";
import type { Ware } from "../../sim/protocol";
import { formatNumber } from "../format";
import type { Match } from "../match";
import { type ChainView, finishedMarket, goodsView } from "../trade";
import { h, type VNode } from "../vdom";
import { arrow, button, closeButton, icon, WARE_ICONS } from "./common";

const SIGNS: Record<ChainView["state"], string> = {
	runs: "success",
	stalls: "warning",
	unfinished: "info",
	none: "info",
};

/** What is there, what is missing and why. Boards: `DeskGoods`, `TradeMarks`. */
export function goodsPanel(match: Match): VNode | null {
	const view = goodsView(match.snapshot);
	if (!view) return null;
	const { tone, sentence, remedy, chains } = view;
	return h(
		"section",
		{
			class: "azs-game-mapp ui-trade ui-goods",
			"aria-labelledby": "goods-title",
			"data-overlay": true,
		},
		h(
			"header",
			{},
			icon("trade-goods", 48),
			h(
				"div",
				{},
				h(
					"h2",
					{
						class: "title-md",
						id: "goods-title",
						tabindex: -1,
						"data-overlay-focus": true,
					},
					t("goods.title"),
				),
				h("p", { class: "body" }, t("goods.hint")),
			),
		),
		h(
			"p",
			{
				class: "ui-mood-move label",
				"data-tone": tone === "warning" ? "warn" : null,
				role: "status",
			},
			icon(tone, 28),
			h("span", {}, sentence),
		),
		h("p", { class: "ui-goods-help body", hidden: !remedy }, remedy),
		...chains.map((chain) => chainRow(match, chain)),
		foot(match),
		closeButton(t("goods.close"), () => match.toggleOverlay("goods")),
	);
}

function chainRow(match: Match, { id, state, wares }: ChainView): VNode {
	return h(
		"section",
		{ key: id, class: "ui-chain", "data-chain": id },
		h(
			"div",
			{},
			h("h3", { class: "label" }, t(`chain.${id}`)),
			h(
				"span",
				{ class: "ui-chain-state caption", "data-state": state },
				icon(SIGNS[state], 18),
				t(`chain.state.${state}`),
			),
		),
		h(
			"ul",
			{ class: "ui-chain-steps" },
			...wares.map((ware, i) =>
				// Tools and arms both come from the iron, one after the other.
				step(match, ware, i > 0 && ware !== "arms", state === "stalls"),
			),
		),
	);
}

/** What a finished ware is good for. */
function hintOf(ware: Ware): string | null {
	switch (ware) {
		case "bread":
			return t("building.bakery.pays");
		case "cloth":
			return t("building.weaver.pays");
		case "tools":
			return t("work.toolsHelp");
		case "arms":
			return t("work.armsHelp");
		default:
			return null;
	}
}

function step(
	match: Match,
	ware: Ware,
	isMade: boolean,
	isShort: boolean,
): VNode {
	const amount = match.snapshot?.trade?.players[0]?.stock[ware] ?? 0;
	const change = match.income.ofWares[ware];
	return h(
		"li",
		{ "data-from": isMade ? "true" : null, title: hintOf(ware) },
		icon(WARE_ICONS[ware], 32),
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: "az-res-line" },
				h(
					"span",
					{
						class: "value",
						"data-empty": isShort && amount === 0 ? "true" : null,
					},
					formatNumber(amount),
				),
				change !== 0 &&
					h(
						"span",
						{
							class: "az-res-trend caption",
							"data-dir": change > 0 ? "up" : "down",
						},
						arrow(),
						`${change > 0 ? "+" : "\u2212"}${Math.abs(change)}`,
					),
			),
			h("span", { class: "caption azs-dim" }, t(`good.${ware}`)),
		),
	);
}

/** The way to the market: whatever is missing can also be bought. */
function foot(match: Match): VNode {
	const own = match.ownBuildings;
	const isOpen = finishedMarket(own) !== undefined;
	const isComing = own.some(({ kind }) => kind === "market");
	const key = isOpen
		? "goods.atMarket"
		: isComing
			? "goods.marketSoon"
			: "goods.noMarket";
	return h(
		"div",
		{ class: "ui-trade-foot" },
		h("p", { class: "body" }, t(key)),
		isOpen &&
			button({
				label: t("goods.toMarket"),
				icon: icon("trade-market"),
				onClick: () => match.openMarket(),
			}),
	);
}
