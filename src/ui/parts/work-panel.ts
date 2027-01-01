/** Second line of the panels of workshops and landing. Boards: `DeskMill`, `DeskSmithy`, `DeskLanding`. */
import { t } from "../../i18n";
import type { SiteState, StandingBuilding, Ware } from "../../sim/protocol";
import { formatNumber } from "../format";
import type { Match } from "../match";
import type { ResearchWork } from "../research";
import {
	causeText,
	FORGE_GOAL,
	lackAt,
	raftView,
	stapleView,
	TURNS_IN_STORE,
} from "../trade";
import { stapleOf } from "../trade-rights";
import { h, type VNode } from "../vdom";
import { bar } from "./bar";
import { cartLine } from "./commerce-panel";
import { button, fact, icon, value, WARE_ICONS, warning } from "./common";
import { emphasized, freightButtons, restStepper } from "./freight";

const FORGED = ["tools", "arms"] as const;

/** What goes in and what comes out, `null` for everything that needs no second line. */
export function workLine(
	match: Match,
	building: StandingBuilding,
): VNode | null {
	if (building.kind === "scriptorium") return studyLine(match);
	if (building.kind === "market") return cartLine(match, building);
	const site = match.snapshot?.trade?.sites.get(building.id);
	if (!site) return null;
	if (building.kind === "landing") {
		return match.research?.knows("staple")
			? stapleLine(match, building, site)
			: raftLine(match, building, site);
	}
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
			freightButtons(
				t("raft.wares"),
				(ware) => ware === cargo,
				(ware) =>
					match.loadRafts(building.id, ware === cargo ? null : ware, reserve),
			),
		),
		restStepper(t("raft.keep"), reserve, (rest) =>
			match.loadRafts(building.id, cargo, rest),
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

/** What lies at the jetty. Board: `DeskStaple`. */
export function stapleFact(
	match: Match,
	building: StandingBuilding,
): VNode | null {
	if (building.kind !== "landing" || !match.research?.knows("staple")) {
		return null;
	}
	const rights = match.snapshot?.tradeRights;
	const site = match.snapshot?.trade?.sites.get(building.id);
	if (!rights || !site) return null;
	const { second, piles } = stapleOf(rights, building.id);
	const goods = [site.cargo, second]
		.flatMap((ware, i) =>
			ware && piles[i] ? [`${piles[i]} ${t(`good.${ware}`)}`] : [],
		)
		.join(", ");
	return fact(
		icon("research-staple", 40),
		[goods ? t("staple.pile", { goods }) : t("staple.empty")],
		second
			? t("staple.roomEach", { amount: rights.pile / 2 })
			: t("staple.room", { amount: rights.pile }),
	);
}

function stapleLine(
	match: Match,
	building: StandingBuilding,
	site: SiteState,
): VNode | null {
	const { snapshot, definitions } = match;
	const { works } = definitions;
	const rights = snapshot?.tradeRights;
	if (!snapshot || !works || !rights) return null;
	const { id } = building;
	const staple = stapleOf(rights, id);
	const { cargo, reserve } = site;
	const { second } = staple;
	const isManned = building.workers > 0;
	const { raft, revenue } = stapleView(
		snapshot,
		works,
		site,
		staple,
		rights.pile,
		isManned,
	);
	const names = [cargo, second].flatMap((ware) =>
		ware ? [t(`good.${ware}`)] : [],
	);
	const [first, last] = names;
	const both = first && last ? t("goods.and", { first, last }) : first;
	const seconds = works.raftJourneyTicks / 10;
	return h(
		"div",
		{ class: "ui-work-line" },
		h(
			"div",
			{ class: "ui-pick ui-pick--wares" },
			h(
				"span",
				{ class: "caption azs-dim" },
				`${t(second ? "staple.wares" : "raft.ware")} `,
				h("strong", {}, both ?? t("raft.noWare")),
			),
			freightButtons(
				t("staple.choose"),
				(ware) => ware === cargo || ware === second,
				(ware) => match.toggleFreight(id, ware),
			),
		),
		cargo &&
			restStepper(keepLabel(cargo), reserve, (rest) =>
				match.keepFreight(id, cargo, false, rest),
			),
		second &&
			restStepper(keepLabel(second), staple.reserve, (rest) =>
				match.keepFreight(id, second, true, rest),
			),
		fact(icon("trade-raft", 40), [raft.text], raft.note, raft.isBad),
		revenue > 0 &&
			fact(
				icon("coin", 34),
				[value(`+${formatNumber(revenue)}`), ` ${t("good.coins")}`],
				t("staple.pays", { seconds }),
			),
	);
}

const keepLabel = (ware: Ware) =>
	t(ware === "arms" ? "staple.keepOf" : "staple.keep", {
		good: t(`good.${ware}`),
	});
