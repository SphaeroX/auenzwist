import { t } from "../../i18n";
import type { Need } from "../../sim/protocol";
import { type MoodView, moodView, type Rate, type Reason } from "../folk";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { closeButton, icon } from "./common";

const NEED_ICONS: Record<Need, string> = {
	food: "bread",
	safety: "folk-house",
	company: "folk-company",
};
const RATE_ICONS: Record<Rate, string> = {
	good: "success",
	fair: "warning",
	poor: "error",
};

/** Why the mood is as it is, and what helps next. Boards: `DeskMood*`, `FolkMarks`. */
export function moodPanel(match: Match): VNode | null {
	const view = match.snapshot && moodView(match.snapshot, match.definitions);
	if (!view) return null;
	const { level, movement, needs, help } = view;
	const isAbove = match.zone.type !== "rest";
	return h(
		"section",
		{
			class: `azs-game-mapp ui-mood${isAbove ? " ui-mood--above" : ""}`,
			"aria-labelledby": "mood-title",
			"data-overlay": true,
		},
		h(
			"header",
			{},
			icon(`mood-${level}`, 48),
			h(
				"div",
				{},
				h(
					"h2",
					{
						class: "title-md",
						id: "mood-title",
						tabindex: -1,
						"data-overlay-focus": true,
					},
					t("mood.title", { amount: view.total }),
				),
				h(
					"p",
					{ class: "body" },
					view.verdict,
					view.trend && " ",
					view.trend && h("span", { class: "azs-dim" }, view.trend),
				),
			),
		),
		h(
			"p",
			{
				class: "ui-mood-move label",
				"data-tone": movement.isBad ? "warn" : null,
				role: "status",
			},
			icon(movement.isBad ? "warning" : "population", 28),
			h("span", {}, movement.text),
		),
		sum(view),
		h(
			"ul",
			{ class: "ui-mood-needs", "aria-label": t("folk.needs") },
			needs.map(({ need, rate, note }) =>
				h(
					"li",
					{},
					icon(NEED_ICONS[need], 32),
					h(
						"span",
						{ class: "azs-lines" },
						h("span", { class: "label" }, t(`folk.need.${need}`)),
						h(
							"span",
							{ class: "caption ui-mood-rate", "data-rate": rate },
							icon(RATE_ICONS[rate], 18),
							t(`folk.rate.${rate}`),
						),
						h("span", { class: "caption azs-dim" }, note),
					),
				),
			),
		),
		h(
			"p",
			{ class: "ui-mood-help body" },
			h("span", { class: "label" }, t("folk.help")),
			help,
		),
		closeButton(t("mood.close"), () => match.toggleOverlay("mood")),
	);
}

function sum({ base, rows, rest, total }: MoodView): VNode {
	return h(
		"table",
		{ class: "azs-game-tab2 ui-mood-sum" },
		h("caption", { class: "label" }, t("mood.reasons")),
		h(
			"tbody",
			{},
			h(
				"tr",
				{},
				h("th", { scope: "row", class: "body" }, t("folk.base")),
				h("td", { class: "value" }, String(base)),
			),
			...rows.map((row) => reasonRow(row)),
			rest && reasonRow(rest, "ui-mood-rest"),
		),
		h(
			"tfoot",
			{},
			h(
				"tr",
				{},
				h("th", { scope: "row", class: "label" }, t("mood.name")),
				h("td", { class: "value" }, String(total)),
			),
		),
	);
}

function reasonRow({ text, amount }: Reason, className?: string): VNode {
	return h(
		"tr",
		{ class: className },
		h("th", { scope: "row", class: "body" }, text),
		h("td", { class: "value", "data-sign": Math.sign(amount) }, signed(amount)),
	);
}

/** With a real minus sign, as wide as the plus. */
function signed(amount: number): string {
	if (amount === 0) return "0";
	return `${amount > 0 ? "+" : "\u2212"}${Math.abs(amount)}`;
}
