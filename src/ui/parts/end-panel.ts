import { t } from "../../i18n";
import { COMPUTER, HUMAN } from "../../sim/protocol";
import { formatNumber, formatTicks } from "../format";
import { houseName, houseOf } from "../houses";
import type { Match, Outcome } from "../match";
import { sayingOf } from "../sayings";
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
	const { chronicle, houses } = match;
	const house = match.foeName;
	const weaknesses = chronicle.weaknesses();
	const { isDecayed } = match;
	if (isDecayed && outcome === "lost") {
		weaknesses.unshift(t("end.bad.decay", { house }));
	}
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
				crest(outcome === "won" ? houses.own : houses.foe),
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
						t(`end.${outcome}.title`, { house: houseName(houses.own) }),
					),
					h(
						"p",
						{ class: "body" },
						t(
							isDecayed && outcome !== "surrendered"
								? `end.${outcome}.decayed`
								: `end.${outcome}.text`,
							{ house },
						),
					),
					h(
						"p",
						{ class: "label azs-dim" },
						t("end.time", { time: formatTicks(match.snapshot?.tick ?? 0) }),
					),
				),
			),
			// Whoever gives up has lost no castle, and the words speak of one.
			outcome !== "surrendered" &&
				h(
					"p",
					{ class: "ui-end-saying body" },
					sayingOf(houses.foe, outcome === "won" ? "defeat" : "victory"),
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
									h("span", {}, t(`end.course.${key}`, { house })),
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
	const house = (owner: number) => {
		const name = houseOf(match.houses, owner);
		return h(
			"th",
			{ scope: "col" },
			h("span", {}, crest(name, "az-crest--sm"), houseName(name)),
		);
	};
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
