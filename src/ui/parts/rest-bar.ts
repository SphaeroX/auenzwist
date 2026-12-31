import { t } from "../../i18n";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";

import { button, icon, line } from "./common";
import { groupName } from "./squad-panel";
import { TROOP_ICONS } from "./training-panel";

/** Buttons over the world while nothing is chosen. */
export function restBar(match: Match): VNode {
	return h(
		"div",
		{ class: "azs-drest" },
		h(
			"div",
			{ class: "ui-rest-left" },
			match.several &&
				!match.overlay &&
				h("p", { class: "azs-game-hint label" }, t("several.hint")),
			h(
				"div",
				{ class: "azs-drow" },
				button({
					label: t("build.open"),
					icon: line("hammer"),
					key: match.keys.sign("openBuild"),
					kind: "main",
					onClick: () => match.act("openBuild"),
				}),
				match.research &&
					button({
						label: t("research.title"),
						icon: icon("research"),
						key: match.keys.sign("research"),
						onClick: () => match.act("toggleResearch"),
						extra: { "data-opens": "research" },
					}),
				([1, 2, 3] as const).map((number) => groupButton(match, number)),
			),
		),
		h(
			"div",
			{ class: "azs-drow" },
			match.hasSquads &&
				button({
					label: t("several"),
					icon: icon("several"),
					key: match.keys.sign("toggleSeveral"),
					pressed: match.several,
					onClick: () => match.act("toggleSeveral"),
				}),
			...viewButtons(match),
		),
	);
}

function groupButton(match: Match, number: 1 | 2 | 3): VNode | null {
	const name = groupName(match, number - 1);
	const first = match.squad(match.groups[number - 1]?.[0] ?? -1);
	if (!name || !first) return null;
	return button({
		label: name,
		icon: icon(TROOP_ICONS[first.kind]),
		key: match.keys.sign(`group${number}`),
		onClick: () => match.act(`group${number}`),
		extra: { "aria-label": t("group.label", { number, name }) },
	});
}

function viewButtons(match: Match): VNode[] {
	return [
		button({
			label: t("map.open"),
			icon: icon("map"),
			key: match.keys.sign("toggleMap"),
			expanded: match.overlay === "map",
			onClick: () => match.act("toggleMap"),
			extra: { "data-opens": "map" },
		}),
		button({
			label: t("map.castle"),
			icon: icon("castle"),
			key: match.keys.sign("showCastle"),
			onClick: () => match.act("showCastle"),
		}),
	];
}

/** Map and castle stay in reach while a panel is open; `inline` stands above the build bar. */
export function viewBar(match: Match, inline = false): VNode {
	const chosen = match.selectedBuilding;
	// Two wares with what stays of them fill the whole width.
	const isWide =
		!inline &&
		chosen?.kind === "landing" &&
		chosen.progress >= 1 &&
		match.research?.knows("staple") === true;
	return h(
		"div",
		{
			class: `azs-drest ${inline ? "azs-game-inline" : "azs-game-right"}${isWide ? " azs-research-lift" : ""}`,
		},
		h("div", { class: "azs-drow" }, ...viewButtons(match)),
	);
}
