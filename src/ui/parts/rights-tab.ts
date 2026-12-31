import { t } from "../../i18n";
import { HUMAN, TICKS_PER_SECOND } from "../../sim/protocol";
import { formatSeconds } from "../format";
import { houseName, houseOf } from "../houses";
import { marketName } from "../market-name";
import type { Match } from "../match";
import { type Standing, standingOf, termOf } from "../rights";
import { h, type VNode } from "../vdom";
import { crest, icon, keySign } from "./common";

const timeOf = (ticks: number) => formatSeconds(ticks / TICKS_PER_SECOND);

function tabText(standing: Standing, house: string): string {
	switch (standing.kind) {
		case "foeAll":
		case "ownAll": {
			const time = timeOf(standing.ticks);
			return t(`rights.tab.${standing.kind}`, { house, time });
		}
		case "danger":
		case "taking": {
			const market = marketName(standing.market);
			const time = timeOf(standing.ticks);
			return t(`rights.tab.${standing.kind}`, { market, time });
		}
		case "contested":
			return t("rights.tab.contested", {
				market: marketName(standing.market),
			});
		case "count": {
			const { own, foe } = standing;
			return t("rights.tab.count", { own, foe, house });
		}
	}
}

/** From the end of the peace on. The open map tells the same, so it is missing beside it. */
export function rightsTab(match: Match): VNode | null {
	const { rights } = match;
	if (!rights?.isOpen || match.overlay === "map") return null;
	const standing = standingOf(rights);
	const { kind } = standing;
	const isWarning = kind === "foeAll" || kind === "danger";
	const holder = { foeAll: match.houses.foe, ownAll: match.houses.own };
	const sign = match.keys.sign("toggleMap");
	return h(
		"button",
		{
			type: "button",
			class: `az-dialog-tab azs-match-tab${isWarning ? " azs-match-tab--warn" : ""}`,
			"aria-expanded": "false",
			"aria-keyshortcuts": sign?.shortcut,
			"data-opens": "map",
			onClick: () => match.act("toggleMap"),
		},
		kind === "foeAll" || kind === "ownAll"
			? crest(holder[kind], "az-crest--sm")
			: icon("trade-market", 28),
		h(
			"span",
			{ class: "az-dialog-tab__text label" },
			tabText(standing, match.foeName),
		),
		sign && keySign(sign.label),
	);
}

function termText(match: Match): { text: string; isWarning: boolean } | null {
	const term = match.rights && termOf(match.rights);
	if (!term) return null;
	if (term.kind === "closed") {
		return { text: t("rights.term.closed"), isWarning: false };
	}
	const side = term.owner === HUMAN ? "own" : "foe";
	const text = t(`rights.term.${side}.${term.kind}`, {
		house: match.foeName,
		time: timeOf(term.ticks),
	});
	return { text, isWarning: side === "foe" && term.kind === "runs" };
}

/** The markets on the map: who holds them, and how long somebody still needs. */
export function rightsList(match: Match): VNode[] {
	const { rights } = match;
	if (!rights) return [];
	const term = termText(match);
	return [
		h(
			"div",
			{ class: "azs-match-row" },
			h("h3", { class: "title-sm", id: "rights-title" }, t("rights.title")),
			term &&
				h(
					"p",
					{
						class: `label azs-match-term${term.isWarning ? " azs-match-term--warn" : ""}`,
					},
					term.isWarning && icon("warning", 22),
					h("span", {}, term.text),
				),
		),
		h(
			"ul",
			{ class: "azs-game-rechte", "aria-labelledby": "rights-title" },
			rights.markets.map(({ owner }, at) => {
				const house = owner === null ? null : houseOf(match.houses, owner);
				return h(
					"li",
					{},
					house
						? crest(house, "az-crest--sm")
						: h("span", { class: "azs-game-frei", "aria-hidden": "true" }),
					h(
						"span",
						{ class: "azs-lines" },
						h("span", { class: "name" }, marketName(at)),
						h(
							"span",
							{ class: "caption" },
							house ? houseName(house) : t("rights.free"),
						),
					),
				);
			}),
		),
	];
}
