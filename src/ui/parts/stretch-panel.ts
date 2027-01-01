import { t } from "../../i18n";
import {
	METERS_PER_TILE,
	type Stretch,
	TICKS_PER_SECOND,
} from "../../sim/protocol";
import { formatSeconds } from "../format";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { bar } from "./bar";
import { demolishButton } from "./building-panel";
import { closeButton, icon, nameField, prioritySwitch } from "./common";

/** A chosen piece of a way or of a moat. Board: `DeskWaySelected`. */
export function stretchPanel(match: Match, stretch: Stretch): VNode {
	const { line, tiles } = stretch;
	const name = t(`line.${line}.name`);
	const left = match.secondsLeft(stretch);
	const isCut = line === "way" && match.isCut(stretch);
	const state = left > 0 ? "waits" : "does";
	return h(
		"div",
		{ class: "azs-game-stack" },
		h(
			"section",
			{ class: "azs-game-tafel", "aria-label": name },
			nameField({
				label: t("building.explain", { name }),
				picture: `buildings/${line}.jpg`,
				className: "azs-line-bild",
				lines: [
					h("span", { class: "title-sm" }, name),
					h(
						"span",
						{ class: "body azs-dim" },
						t(isCut ? "line.way.cut" : `line.${line}.${state}`),
					),
				],
				onExplain: (x, y) => match.explainLine(line, x, y),
			}),
			h(
				"div",
				{ class: "azs-game-fact" },
				h(
					"span",
					{ class: "label" },
					h("span", { class: "value" }, String(tiles.length * METERS_PER_TILE)),
					` ${t("line.long")}`,
				),
			),
			left > 0 && construction(left, stretch),
			h(
				"div",
				{ class: "azs-row azs-end" },
				prioritySwitch({
					isOn: false,
					isBlocked: true,
					key: match.keys.sign("togglePriority"),
					onClick: () => match.act("togglePriority"),
				}),
				demolishButton(match),
				closeButton(t("deselect"), () => match.act("cancel")),
			),
		),
	);
}

function construction(left: number, { buildTicks }: Stretch): VNode {
	const text = t("building.site", { time: formatSeconds(left) });
	return h(
		"div",
		{ class: "azs-game-fact" },
		icon("tools", 32),
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "label" }, text),
			bar(1 - (left * TICKS_PER_SECOND) / buildTicks, text),
		),
	);
}
