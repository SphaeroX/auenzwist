import { t } from "../../i18n";
import { GOODS, type TownNeed, type TownPlan } from "../../sim/protocol";
import { formatTicks } from "../format";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { button } from "./common";

/** Needs that are listed; the others can wait anyway. */
const LISTED = 5;

const nameOf = ({ kind }: Pick<TownNeed, "kind">) => t(`building.${kind}.name`);

function decimal(value: number): string {
	const tenths = Math.round(value * 10);
	return t("steward.decimal", {
		whole: Math.floor(tenths / 10),
		tenth: tenths % 10,
	});
}

/** For finding mistakes, only with `?steward=1`: what the computer wants, why and where. */
export function townPlanPanel(match: Match): VNode | null {
	const plan = match.snapshot?.townPlan;
	if (!plan) return null;
	const { food } = plan;
	return h(
		"section",
		{ class: "azs-game-tafel ui-steward", "aria-labelledby": "steward-title" },
		h(
			"h2",
			{ class: "title-sm", id: "steward-title" },
			t("steward.title", { house: match.foeName }),
		),
		...goal(match, plan),
		plan.needsArmy && h("p", { class: "label" }, t("steward.army")),
		h(
			"p",
			{ class: "caption" },
			t("steward.people", {
				residents: plan.residents,
				beds: plan.beds,
				goal: plan.residentsGoal,
			}),
		),
		h(
			"p",
			{ class: "caption" },
			t("steward.food", {
				made: decimal(food.made),
				eaten: decimal(food.eaten),
			}),
		),
		h(
			"p",
			{ class: "caption" },
			t("steward.sites", { sites: plan.sites, limit: plan.siteLimit }),
		),
		plan.needs.length > 0 &&
			h("ol", {}, ...plan.needs.slice(0, LISTED).map(need)),
	);
}

function goal(match: Match, plan: TownPlan): (VNode | null)[] {
	if (!plan.goal) return [h("p", { class: "body" }, t("steward.idle"))];
	const tick = match.snapshot?.tick ?? 0;
	const missing = GOODS.filter((good) => plan.missing[good] > 0).map((good) =>
		t("steward.amount", {
			amount: plan.missing[good],
			good: t(`good.${good}`),
		}),
	);
	return [
		h("p", { class: "label" }, nameOf(plan.goal)),
		h(
			"p",
			{ class: "caption" },
			t("steward.rating", {
				stage: plan.goal.stage,
				time: formatTicks(tick - plan.goal.since),
			}),
		),
		h("p", { class: "body" }, t(`steward.why.${plan.goal.why}`)),
		site(match, plan),
		h(
			"p",
			{ class: "body" },
			missing.length > 0
				? t("steward.missing", { goods: missing.join(", ") })
				: t("steward.paid"),
		),
	];
}

function site(match: Match, { site, goal }: TownPlan): VNode {
	if (!site) return h("p", { class: "body" }, t("steward.noSite"));
	const { kind, x, y } = site;
	const half = match.definition(kind).size / 2;
	const place = { x, y };
	return h(
		"div",
		{ class: "ui-steward-site" },
		h(
			"p",
			{ class: "body" },
			kind === goal?.kind
				? t("steward.site", place)
				: t("steward.otherSite", { ...place, name: nameOf(site) }),
		),
		button({
			label: t("steward.look"),
			onClick: () => match.look(x + half, y + half),
		}),
	);
}

function need(entry: TownPlan["needs"][number]): VNode {
	return h(
		"li",
		{ class: "caption" },
		h("span", {}, String(entry.stage)),
		h("span", {}, nameOf(entry)),
		h(
			"span",
			{ class: "azs-dim" },
			entry.rest > 0
				? t("steward.rests", { time: formatTicks(entry.rest) })
				: t(`steward.short.${entry.why}`),
		),
	);
}
