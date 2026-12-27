/** Second line of the panels of workshops and landing. Boards: `DeskMill`, `DeskSmithy`, `DeskLanding`. */
import { t } from "../../i18n";
import type { BuildingState, SiteState } from "../../sim/protocol";
import { formatNumber } from "../format";
import type { Match } from "../match";
import {
	causeText,
	FORGE_GOAL,
	FREIGHT,
	lackAt,
	raftView,
	TURNS_IN_STORE,
} from "../trade";
import { h, type VNode } from "../vdom";
import { button, fact, icon, value, WARE_ICONS } from "./common";

const FORGED = ["tools", "arms"] as const;
const STEP = 10;

/** What goes in and what comes out, `null` for everything that needs no second line. */
export function workLine(match: Match, building: BuildingState): VNode | null {
	const site = match.snapshot?.trade?.sites.get(building.id);
	if (!site) return null;
	if (building.kind === "landing") return raftLine(match, building, site);
	const { input } = match.definition(building.kind);
	return input ? turnLine(match, building, site) : null;
}

function turnLine(
	match: Match,
	building: BuildingState,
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
	{ kind, output, workers, maxWorkers, stall }: BuildingState,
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
	building: BuildingState,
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
	building: BuildingState,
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
