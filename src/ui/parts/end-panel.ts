import { t } from "../../i18n";
import { COMPUTER, HUMAN } from "../../sim/protocol";
import type { Chronicle, TurningPoint } from "../chronicle";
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

/** More does not fit beside the numbers on a small screen. */
const COURSE_LINES = 5;
/** What the course can do without, the least important first. */
const SPARE: readonly TurningPoint[] = ["firstSquad", "hungry", "attack"];

function courseOf(chronicle: Chronicle): ReturnType<Chronicle["course"]> {
	let lines = chronicle.course();
	for (const spare of SPARE) {
		if (lines.length <= COURSE_LINES) break;
		lines = lines.filter(({ key }) => key !== spare);
	}
	return lines;
}

/** Why the match is over, as the end of a key. */
function reasonOf(
	match: Match,
	outcome: Outcome,
): "rights" | "decayed" | "text" {
	if (outcome === "surrendered") return "text";
	if (match.isWonByRights) return "rights";
	return match.isDecayed ? "decayed" : "text";
}

export function endPanel(
	match: Match,
	outcome: Outcome,
	actions: EndActions,
): VNode {
	const { chronicle, houses } = match;
	const house = match.foeName;
	const weaknesses = chronicle.weaknesses();
	const reason = reasonOf(match, outcome);
	// Nothing fell, so the title names the winner.
	const isTakenOver = outcome === "lost" && reason === "rights";
	const winner = isTakenOver ? houses.foe : houses.own;
	if (match.isDecayed && outcome === "lost" && !chronicle.isPartial) {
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
						t(`end.${isTakenOver ? "won" : outcome}.title`, {
							house: houseName(winner),
						}),
					),
					h(
						"p",
						{ class: "body" },
						outcome === "surrendered"
							? t("end.surrendered.text", { house })
							: t(`end.${outcome}.${reason}`, { house }),
					),
					h(
						"p",
						{ class: "label azs-dim" },
						t("end.time", { time: formatTicks(match.snapshot?.tick ?? 0) }),
					),
				),
			),
			// The words speak of a fallen castle: not after giving up, not after the markets.
			outcome !== "surrendered" &&
				reason !== "rights" &&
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
						courseOf(chronicle).map(({ tick, key }) =>
							h(
								"li",
								{},
								h("strong", {}, formatTicks(tick)),
								h("span", {}, t(`end.course.${key}`, { house })),
							),
						),
					),
					chronicle.isPartial &&
						h("p", { class: "caption azs-dim" }, t("end.fromFile")),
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
