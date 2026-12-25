import { t } from "../../i18n";
import { COMPUTER, HUMAN } from "../../sim/protocol";
import { formatNumber, formatTicks } from "../format";
import type { Match, Outcome } from "../match";
import { h, type VNode } from "../vdom";
import { button, crest } from "./common";

export interface EndActions {
	again(): void;
	home(): void;
}

export function endPanel(
	match: Match,
	outcome: Outcome,
	actions: EndActions,
): VNode {
	const { chronicle } = match;
	const weaknesses = chronicle.weaknesses();
	const { isDecayed } = match;
	if (isDecayed && outcome === "lost") weaknesses.unshift(t("end.bad.decay"));
	return h(
		"div",
		{ class: "azs-veil", key: "end" },
		h(
			"main",
			{
				class: "azs-game-end",
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "end-title",
			},
			h(
				"header",
				{},
				crest(outcome === "won" ? HUMAN : COMPUTER),
				h(
					"div",
					{},
					h(
						"h1",
						{
							class: "title-lg",
							id: "end-title",
							tabindex: -1,
							"data-autofocus": true,
						},
						t(`end.${outcome}.title`),
					),
					h(
						"p",
						{ class: "body" },
						t(
							isDecayed && outcome !== "surrendered"
								? `end.${outcome}.decayed`
								: `end.${outcome}.text`,
						),
					),
					h(
						"p",
						{ class: "label azs-dim" },
						t("end.time", { time: formatTicks(match.snapshot?.tick ?? 0) }),
					),
				),
			),
			h(
				"div",
				{ class: "azs-game-end__in" },
				table(match),
				h(
					"div",
					{ class: "azs-game-end__text" },
					h("h2", { class: "title-sm" }, t("end.course")),
					h(
						"ol",
						{ class: "azs-game-lauf body" },
						chronicle
							.course()
							.map(({ tick, key }) =>
								h(
									"li",
									{},
									h("strong", {}, formatTicks(tick)),
									h("span", {}, t(`end.course.${key}`)),
								),
							),
					),
					weaknesses.length > 0 && h("h2", { class: "title-sm" }, t("end.bad")),
					weaknesses.map((text) => h("p", { class: "body" }, text)),
				),
			),
			h(
				"footer",
				{},
				button({
					label: t("end.again"),
					kind: "main",
					onClick: actions.again,
				}),
				button({ label: t("end.home"), onClick: actions.home }),
			),
		),
	);
}

function table(match: Match): VNode {
	const house = (owner: 0 | 1) =>
		h(
			"th",
			{ scope: "col" },
			h("span", {}, crest(owner, "az-crest--sm"), t(`house.${owner}`)),
		);
	return h(
		"table",
		{ class: "azs-game-tab2" },
		h(
			"thead",
			{},
			h("tr", { class: "label" }, h("td", {}), house(HUMAN), house(COMPUTER)),
		),
		h(
			"tbody",
			{},
			match.chronicle.totals().map(({ key, values }) =>
				h(
					"tr",
					{},
					h("th", { scope: "row", class: "body" }, t(key)),
					values.map((value) =>
						h("td", { class: "value" }, formatNumber(value)),
					),
				),
			),
		),
	);
}
