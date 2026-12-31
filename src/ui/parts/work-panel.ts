/** Second line of the panels of workshops and landing. Boards: `DeskMill`, `DeskSmithy`, `DeskLanding`. */
import { t } from "../../i18n";
import type { SiteState, StandingBuilding } from "../../sim/protocol";
import { formatNumber } from "../format";
import type { Match } from "../match";
import type { ResearchWork } from "../research";
import {
	causeText,
	FORGE_GOAL,
	FREIGHT,
	lackAt,
	raftView,
	TURNS_IN_STORE,
} from "../trade";
import { h, type VNode } from "../vdom";
import { bar } from "./bar";
import { button, fact, icon, value, WARE_ICONS, warning } from "./common";

const FORGED = ["tools", "arms"] as const;
const STEP = 10;

/** What goes in and what comes out, `null` for everything that needs no second line. */
export function workLine(
	match: Match,
	building: StandingBuilding,
): VNode | null {
	if (building.kind === "scriptorium") return studyLine(match);
	const site = match.snapshot?.trade?.sites.get(building.id);
	if (!site) return null;
	if (building.kind === "landing") return raftLine(match, building, site);
	const { input } = match.definition(building.kind);
	return input ? turnLine(match, building, site) : null;
}

/** What the scribes work on. Board: `DeskScribe`. */
function studyLine(match: Match): VNode | null {
	const { research } = match;
	if (!research) return null;
	return h(
		"div",
		{ class: "ui-work-line" },
		h("div", { class: "azs-game-fact azs-research-work" }, studyFact(research)),
		h(
			"div",
			{ class: "azs-row azs-end" },
			button({
				label: t("research.title"),
				icon: icon("research"),
				key: match.keys.sign("research"),
				kind: "main",
				className: "azs-research-go",
				onClick: () => match.act("toggleResearch"),
				extra: { "data-opens": "research" },
			}),
		),
	);
}

function studyFact(research: ResearchWork): VNode {
	const { running, isComplete } = research;
	if (!running) {
		const [label, note] = isComplete
			? (["research.work.allDone", "research.work.free"] as const)
			: (["research.work.none", "research.work.choose"] as const);
		return h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "label" }, t(label)),
			h("span", { class: "caption azs-dim" }, t(note)),
		);
	}
	const { advance, time, share, scribes, places } = running;
	const name = t(`research.${advance}.name`);
	const text =
		time === null
			? t("research.work.rests", { name })
			: t("research.work.running", { name, time });
	return h(
		"span",
		{ class: "azs-lines" },
		h("span", { class: "label" }, text),
		bar(share, text),
		scribes >= places
			? h(
					"span",
					{ class: "caption azs-dim" },
					t("research.work.full", { amount: scribes }),
				)
			: warning(t(scribes > 0 ? "research.work.one" : "research.crewNone")),
	);
}

function turnLine(
	match: Match,
	building: StandingBuilding,
	{ supply, ready, makes }: SiteState,
): VNode | null {
	const { input, load = 0, produces } = match.definition(building.kind);
	const ware = makes ?? produces;
	if (!input || !ware) return null;
	const lack = lackAt(match.snapshot, building.id);
	const most = input.amount * TURNS_IN_STORE;
	const amount = (have: number, of: number, good: typeof ware) => [
		value(have),
		` ${t("work.stock", { most: of, good: t(`good.${good}`) })}`,
	];
	return h(
		"div",
		{ class: "ui-work-line" },
		fact(
			icon(WARE_ICONS[input.ware], 40),
			amount(supply, most, input.ware),
			lack ? causeText(lack) : t("work.input"),
			lack !== undefined,
		),
		h("span", { class: "ui-work-arrow", "aria-hidden": "true" }),
		fact(
			icon(WARE_ICONS[ware], 40),
			amount(ready, load * TURNS_IN_STORE, ware),
			pace(match, building, ware),
		),
		building.kind === "smithy" && forgeChoice(match, building, ware),
	);
}

function pace(
	match: Match,
	{ kind, output, workers, maxWorkers, stall }: StandingBuilding,
	ware: string,
): string {
	const { perMinute } = match.definition(kind);
	const now = t("work.pace", { amount: output });
	if (kind === "smithy") {
		const goal = FORGE_GOAL[ware === "arms" ? "arms" : "tools"];
		return t("work.paceGoal", { now, goal });
	}
	if (stall !== "none") return t("work.paceElse", { now, amount: perMinute });
	return workers < maxWorkers
		? t("work.paceFull", { now, amount: perMinute })
		: now;
}

function forgeChoice(
	match: Match,
	building: StandingBuilding,
	made: string,
): VNode {
	return h(
		"div",
		{ class: "ui-pick" },
		h(
			"div",
			{ class: "azs-join", role: "group", "aria-label": t("work.forge") },
			...FORGED.map((ware) =>
				button({
					label: t(`good.${ware}`),
					icon: icon(WARE_ICONS[ware], 24),
					pressed: ware === made,
					onClick: () => match.forge(building.id, ware),
				}),
			),
		),
		h(
			"span",
			{ class: "caption azs-dim" },
			t(made === "arms" ? "work.armsHelp" : "work.toolsHelp"),
		),
	);
}

/** The amount at the start of a sentence stands out like every other number. */
function emphasized(text: string) {
	const [, amount, rest] = /^(\d+)( .*)$/.exec(text) ?? [];
	return amount && rest ? [value(Number(amount)), rest] : [text];
}

function raftLine(
	match: Match,
	building: StandingBuilding,
	site: SiteState,
): VNode | null {
	const { snapshot, definitions } = match;
	if (!snapshot || !definitions.works) return null;
	const { cargo, reserve } = site;
	const isManned = building.workers > 0;
	const { raft, revenue } = raftView(
		snapshot,
		definitions.works,
		site,
		isManned,
	);
	const seconds = definitions.works.raftJourneyTicks / 10;
	const keep = (label: string, sign: string, by: number) =>
		h(
			"button",
			{
				type: "button",
				class: "az-btn az-btn--secondary",
				"aria-label": label,
				"aria-disabled": reserve + by < 0 ? "true" : null,
				onClick: () => match.loadRafts(building.id, cargo, reserve + by),
			},
			sign,
		);
	return h(
		"div",
		{ class: "ui-work-line" },
		h(
			"div",
			{ class: "ui-pick ui-pick--wares" },
			h(
				"span",
				{ class: "caption azs-dim" },
				`${t("raft.ware")} `,
				h("strong", {}, cargo ? t(`good.${cargo}`) : t("raft.noWare")),
			),
			h(
				"div",
				{ class: "azs-join", role: "group", "aria-label": t("raft.wares") },
				...FREIGHT.map((ware) =>
					h(
						"button",
						{
							type: "button",
							class: "az-btn az-btn--secondary",
							"aria-label": t(`good.${ware}`),
							"aria-pressed": String(ware === cargo),
							title: t(`good.${ware}`),
							onClick: () =>
								match.loadRafts(
									building.id,
									ware === cargo ? null : ware,
									reserve,
								),
						},
						icon(WARE_ICONS[ware], 28),
					),
				),
			),
		),
		h(
			"div",
			{ class: "ui-pick" },
			h("span", { class: "caption azs-dim" }, t("raft.keep")),
			h(
				"div",
				{ class: "ui-pick-stock" },
				keep(t("raft.less", { amount: STEP }), "\u2212", -STEP),
				h("span", { class: "value", role: "status" }, String(reserve)),
				keep(t("raft.more", { amount: STEP }), "+", STEP),
			),
		),
		fact(icon("trade-raft", 40), emphasized(raft.text), raft.note, raft.isBad),
		revenue > 0 &&
			fact(
				icon("coin", 34),
				[value(`+${formatNumber(revenue)}`), ` ${t("good.coins")}`],
				t("raft.pays", { seconds }),
			),
	);
}
