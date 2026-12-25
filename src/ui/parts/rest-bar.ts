import { t } from "../../i18n";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { TROOP_ICONS } from "./building-panel";
import { button, icon, line } from "./common";
import { groupName } from "./squad-panel";

/** Buttons over the world while nothing is chosen. */
export function restBar(match: Match): VNode {
	return h(
		"div",
		{ class: "azs-drest" },
		h(
			"div",
			{ class: "ui-rest-left" },
			match.several &&
				h("p", { class: "azs-game-hint label" }, t("several.hint")),
			h(
				"div",
				{ class: "azs-drow" },
				button({
					label: t("build.open"),
					icon: line("hammer"),
					key: "B",
					kind: "main",
					onClick: () => match.act("openBuild"),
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
					key: "V",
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
		key: String(number),
		onClick: () => match.act(`group${number}`),
		extra: { "aria-label": t("group.label", { number, name }) },
	});
}

function viewButtons(match: Match): VNode[] {
	return [
		button({
			label: t("map.open"),
			icon: icon("map"),
			key: "K",
			expanded: match.overlay === "map",
			onClick: () => match.act("toggleMap"),
		}),
		button({
			label: t("map.castle"),
			icon: icon("castle"),
			key: "C",
			onClick: () => match.act("showCastle"),
		}),
	];
}

/** Map and castle stay in reach while a panel is open; `inline` stands above the build bar. */
export function viewBar(match: Match, inline = false): VNode {
	return h(
		"div",
		{ class: `azs-drest ${inline ? "azs-game-inline" : "azs-game-right"}` },
		h("div", { class: "azs-drow" }, ...viewButtons(match)),
	);
}
