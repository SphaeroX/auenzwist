import { t } from "../../i18n";
import {
	type FolkState,
	type HomeState,
	HUMAN,
	type StandingBuilding,
} from "../../sim/protocol";
import { isCutOff, ringAtHome } from "../campaign";
import { formatSeconds, formatTicks } from "../format";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { bar, percent } from "./bar";
import { keepFacts, keepNote } from "./bastion-panel";
import { campPanel } from "./camp-panel";
import { marketDayButton, tollFact } from "./commerce-panel";
import {
	button,
	closeButton,
	DISH_ICONS,
	fact,
	icon,
	nameField,
	prioritySwitch,
	value,
	WARE_ICONS,
	warning,
	withTip,
} from "./common";
import { orders, training } from "./training-panel";
import { stapleFact, workLine } from "./work-panel";

export { warning } from "./common";

export function buildingPanel(match: Match, building: StandingBuilding): VNode {
	const { kind } = building;
	if (kind === "camp") {
		return campPanel(match, building, demolishButton(match));
	}
	const isFinished = building.progress >= 1;
	const label = t(`building.${kind}.name`);
	const toll = isFinished && tollFact(match, building);
	const ring = kind === "castle" && ringFact(match);
	const garrison = kind === "castle" ? keepFacts(match) : [];
	// Ring and garrison beside each other would be wider than the window.
	const isKeepBelow = ring && garrison.length > 0;
	const work = isFinished ? workLine(match, building) : null;
	const more = isKeepBelow
		? h("div", { class: "ui-work-line" }, ...garrison)
		: work;
	const line = [
		nameField({
			label: t("building.explain", { name: label }),
			picture: `buildings/${kind}.jpg`,
			lines: [
				h("span", { class: "title-sm" }, label),
				h("span", { class: "body azs-dim" }, match.describeBuilding(kind)),
				isFinished &&
					building.hp < building.maxHp &&
					warning(
						t("building.damaged", {
							amount: percent(building.hp / building.maxHp),
						}),
					),
			],
			onExplain: (x, y) => match.explainBuilding(kind, x, y),
		}),
		!isFinished && construction(match, building),
		isFinished && !more && output(match, building),
		ring,
		...(isKeepBelow ? [] : garrison),
		...(isFinished ? folkFacts(match, building) : []),
		...(isFinished && kind === "barracks" ? orders(match, building) : []),
		isFinished && building.maxWorkers > 0 && crew(match, building),
		isFinished && stapleFact(match, building),
		toll,
		h(
			"div",
			{ class: "azs-row azs-end" },
			kind === "market"
				? isFinished && tradeButton(match)
				: kind !== "barracks" &&
						prioritySwitch({
							isOn: building.priority,
							isBlocked: building.maxWorkers === 0,
							key: match.keys.sign("togglePriority"),
							onClick: () => match.act("togglePriority"),
						}),
			kind === "market" && isFinished && marketDayButton(match),
			demolishButton(match, kind === "castle"),
			closeButton(t("deselect"), () => match.act("cancel")),
		),
	];
	return h(
		"div",
		{ class: "azs-game-stack" },
		kind === "barracks" && isFinished && training(match, building),
		kind === "castle" && keepNote(match),
		h(
			"section",
			{
				class: `azs-game-tafel${more ? " ui-work" : ""}${toll ? " azs-research-full" : ""}${ring || garrison.length > 0 ? " azs-research-ring" : ""}`,
				"aria-label": label,
			},
			...(more ? [h("div", { class: "ui-work-line" }, ...line), more] : line),
		),
	);
}

/** Who stands before the castle. */
function ringFact(match: Match): VNode | null {
	const ring = ringAtHome(match.snapshot);
	return (
		ring && fact(icon("game-einschliessung", 40), [ring.text], ring.note, true)
	);
}

/** Opens the window again after it was closed over the chosen market. */
function tradeButton(match: Match): VNode {
	return button({
		label: t("market.open"),
		icon: icon("trade-market"),
		expanded: match.overlay === "market",
		onClick: () => match.toggleOverlay("market"),
		extra: { "data-opens": "market" },
	});
}

/** Tears down what is chosen. Only the castle stays, and says so. */
export function demolishButton(match: Match, isKept = false): VNode {
	const control = button({
		label: t("building.demolish"),
		key: match.keys.sign("askDemolish"),
		kind: "danger",
		blocked: isKept,
		onClick: () => match.act("askDemolish"),
	});
	return isKept
		? withTip(control, t("building.demolish"), t("building.castleStays"))
		: control;
}

/** Two men build as fast as planned; without anybody no time can be told. */
const BUILDERS = 2;

function construction(match: Match, building: StandingBuilding): VNode {
	const { progress, workers, kind } = building;
	const { buildSeconds } = match.definition(kind);
	const text =
		workers > 0
			? t("building.site", {
					time: formatSeconds(
						((1 - progress) * buildSeconds * BUILDERS) / workers,
					),
				})
			: t("building.stall.underConstruction", { amount: percent(progress) });
	return h(
		"div",
		{ class: "azs-game-fact" },
		icon("tools", 32),
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "label" }, text),
			bar(building.progress, text),
		),
	);
}

function output(match: Match, building: StandingBuilding): VNode | null {
	const { produces, perMinute, dish } = match.definition(building.kind);
	if (!produces) return null;
	const good = dish ? t(`dish.${dish}`) : t(`good.${produces}`);
	return h(
		"div",
		{ class: "azs-game-fact" },
		icon(dish ? DISH_ICONS[dish] : WARE_ICONS[produces], 40),
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: "label" },
				h("span", { class: "value" }, String(building.output)),
				` ${t("building.output", { good })}`,
			),
			building.workers < building.maxWorkers &&
				h(
					"span",
					{ class: "caption azs-dim" },
					t("building.outputFull", { amount: perMinute }),
				),
		),
	);
}

/** What house, well and green mean for the people. Boards: `DeskHouse`, `DeskWell`, `DeskGreen`. */
function folkFacts(match: Match, building: StandingBuilding): VNode[] {
	const all = match.snapshot?.folk;
	const folk = all?.players[HUMAN];
	if (!all || !folk) return [];
	switch (building.kind) {
		case "house":
			return homeFacts(match, all.homes.get(building.id));
		case "well":
			return [wellFact(folk, all.wells.get(building.id) ?? 0)];
		case "green":
			return feastFacts(folk);
		default:
			return [];
	}
}

function homeFacts(match: Match, home: HomeState | undefined): VNode[] {
	if (!home) return [];
	const { housing: places } = match.definition("house");
	const free = places - home.residents;
	const beds =
		free <= 0
			? t("building.homesFull")
			: free === 1
				? t("building.homesFreeOne")
				: t("building.homesFree", { amount: free });
	return [
		fact(
			icon("population", 40),
			[value(home.residents), ` ${t("building.homes", { places })}`],
			beds,
		),
		home.hasWater
			? fact(
					icon("folk-water", 40),
					[t("building.water")],
					t("building.water.from"),
				)
			: fact(
					icon("folk-water", 40),
					[t("building.water.none")],
					t("building.water.missing"),
					true,
				),
	];
}

function wellFact({ dryHomes }: FolkState, served: number): VNode {
	const words =
		served === 1 ? t("building.well.servesOne") : t("building.well.serves");
	const label = [value(served), ` ${words}`];
	const sign = icon("folk-water", 40);
	if (served === 0) {
		return fact(sign, label, t("building.well.nobody"), true);
	}
	if (dryHomes === 0) return fact(sign, label, t("building.well.all"));
	const dry =
		dryHomes === 1
			? t("building.well.dryOne")
			: t("building.well.dry", { amount: dryHomes });
	return fact(sign, label, dry, true);
}

function feastFacts({ feast, parts, wanted, hasFoes }: FolkState): VNode[] {
	const { effectTicks, pauseTicks, cost, missingFood } = feast;
	const sign = icon("folk-feast", 40);
	const next = fact(
		icon("game-zeit", 32),
		[
			pauseTicks > 0
				? t("building.green.next", { time: formatTicks(pauseTicks) })
				: t("building.green.soon"),
		],
		t("building.green.cost", { amount: cost }),
	);
	if (effectTicks > 0) {
		const isRising = parts.feast < wanted.feast;
		const note = isRising
			? t("building.green.rises", { amount: wanted.feast })
			: t("building.green.lasts", { time: formatTicks(effectTicks) });
		const label = [value(`+${parts.feast}`), ` ${t("mood.name")}`];
		return [fact(sign, label, note), next];
	}
	const none = [t("building.green.none")];
	if (hasFoes) return [fact(sign, none, t("building.green.foes"), true)];
	if (missingFood > 0) {
		const food = t("building.green.food", { amount: missingFood });
		return [fact(sign, none, food, true)];
	}
	return [fact(sign, none), next];
}

/** Why nobody works although people are there; workshops name the ware. */
function stallText(
	match: Match,
	{ id, kind }: StandingBuilding,
	stall: Exclude<StandingBuilding["stall"], "none">,
): string {
	const { input, produces } = match.definition(kind);
	if (stall === "noMaterial" && input) {
		return t("building.stall.noWare", { good: t(`good.${input.ware}`) });
	}
	if (stall === "storageFull" && kind === "smithy") {
		const makes = match.snapshot?.trade?.sites.get(id)?.makes ?? produces;
		const good = t(`good.${makes ?? "tools"}`);
		return t("building.stall.enough", { good });
	}
	if (stall === "storageFull" && isCutOff(match.snapshot)) {
		return t("building.stall.encircled");
	}
	return t(`building.stall.${stall}`);
}

function crew(match: Match, building: StandingBuilding): VNode {
	const { maxWorkers, stall } = building;
	// Right after the topping-out the builders still count for a moment.
	const workers = Math.min(building.workers, maxWorkers);
	const missing = maxWorkers - workers;
	const note =
		stall !== "none" && stall !== "underConstruction"
			? stallText(match, building, stall)
			: missing === 1
				? t("building.crewMissingOne")
				: missing > 1
					? t("building.crewMissing", { amount: missing })
					: null;
	return h(
		"div",
		{ class: "azs-game-fact" },
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: "azs-crew" },
				Array.from({ length: maxWorkers }, (_, i) =>
					icon(i < workers ? "worker" : "worker-missing", 32),
				),
				h(
					"span",
					{ class: "label" },
					t("building.crew", { workers, places: maxWorkers }),
				),
			),
			note
				? warning(note)
				: h("span", { class: "caption azs-dim" }, t("building.crewFull")),
		),
	);
}
