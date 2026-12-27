import { t } from "../../i18n";
import {
	type BuildingState,
	type FolkState,
	type HomeState,
	HUMAN,
	type TroopDefinition,
} from "../../sim/protocol";
import { formatSeconds, formatTicks } from "../format";
import type { Match } from "../match";
import { costText, trainBlock } from "../rules";
import { h, type VNode } from "../vdom";
import {
	button,
	closeButton,
	DISH_ICONS,
	fact,
	icon,
	nameField,
	price,
	prioritySwitch,
	value,
	WARE_ICONS,
	warning,
	withTip,
} from "./common";
import { workLine } from "./work-panel";

export { warning } from "./common";

export const percent = (share: number) => Math.floor(share * 100);

export function buildingPanel(match: Match, building: BuildingState): VNode {
	const { kind } = building;
	const isFinished = building.progress >= 1;
	const label = t(`building.${kind}.name`);
	const more = isFinished ? workLine(match, building) : null;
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
		...(isFinished ? folkFacts(match, building) : []),
		isFinished && building.maxWorkers > 0 && crew(match, building),
		h(
			"div",
			{ class: "azs-row azs-end" },
			kind === "market"
				? isFinished && tradeButton(match)
				: prioritySwitch({
						isOn: building.priority,
						isBlocked: building.maxWorkers === 0,
						key: match.keys.sign("togglePriority"),
						onClick: () => match.act("togglePriority"),
					}),
			demolishButton(match, kind === "castle"),
			closeButton(t("deselect"), () => match.act("cancel")),
		),
	];
	return h(
		"div",
		{ class: "azs-game-stack" },
		kind === "barracks" && isFinished && training(match, building),
		h(
			"section",
			{
				class: more ? "azs-game-tafel ui-work" : "azs-game-tafel",
				"aria-label": label,
			},
			...(more ? [h("div", { class: "ui-work-line" }, ...line), more] : line),
		),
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

export function bar(share: number, label: string): VNode {
	return h(
		"span",
		{
			class: "ui-bar",
			role: "progressbar",
			"aria-label": label,
			"aria-valuenow": percent(share),
		},
		h("span", { style: `width: ${percent(share)}%` }),
	);
}

/** Two men build as fast as planned; without anybody no time can be told. */
const BUILDERS = 2;

function construction(match: Match, building: BuildingState): VNode {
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

function output(match: Match, building: BuildingState): VNode | null {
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
function folkFacts(match: Match, building: BuildingState): VNode[] {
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
	{ id, kind }: BuildingState,
	stall: Exclude<BuildingState["stall"], "none">,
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
	return t(`building.stall.${stall}`);
}

function crew(match: Match, building: BuildingState): VNode {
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

function training(match: Match, barracks: BuildingState): VNode {
	const { queue, trainingProgress } = barracks;
	const running =
		barracks.training &&
		t("training.running", {
			name: t(`troop.${barracks.training}.name`),
			amount: percent(trainingProgress),
		});
	return h(
		"section",
		{ class: "azs-game-tafel ui-training", "aria-label": t("training.title") },
		h("h2", { class: "title-sm" }, t("training.title")),
		h(
			"div",
			{ class: "azs-row" },
			match.definitions.troops.map((troop) =>
				troopButton(match, barracks, troop),
			),
		),
		h(
			"div",
			{ class: "azs-game-fact ui-queue" },
			h(
				"span",
				{ class: "azs-lines" },
				h("span", { class: "label" }, running ?? t("training.idle")),
				h("span", { class: "caption azs-dim" }, freeText(match)),
				running && bar(trainingProgress, running),
				queue > 1 &&
					h(
						"span",
						{ class: "caption azs-dim" },
						t("training.waiting", { amount: queue - 1 }),
					),
			),
			queue > 0 &&
				closeButton(t("training.cancel"), () => match.cancelTraining()),
		),
	);
}

export const TROOP_ICONS = {
	spearman: "welt-spiess",
	archer: "bow",
	footKnight: "troops",
} as const;

function troopButton(
	match: Match,
	barracks: BuildingState,
	troop: TroopDefinition,
): VNode {
	const { kind, cost, figures } = troop;
	const name = t(`troop.${kind}.name`);
	const does = t(`troop.${kind}.does`);
	const block = match.player && trainBlock(troop, match.player, barracks);
	const control = h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary ui-troop",
			"aria-label": t("training.troop", {
				name,
				does,
				figures,
				cost: costText(cost),
			}),
			"aria-disabled": block ? "true" : null,
			onClick: () => match.train(kind),
		},
		icon(TROOP_ICONS[kind], 32),
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: "label" },
				name,
				h(
					"span",
					{ class: "caption azs-dim" },
					` ${t("training.men", { amount: figures })}`,
				),
			),
			h("span", { class: "caption" }, price(cost, 18, match.player?.goods)),
		),
	);
	return withTip(control, name, does, ...(block ? [block] : []));
}

/** Houses only help when they are full; otherwise open workplaces take everybody who comes. */
function freeText({ player }: Match): string {
	const { freeWorkers: amount, residents, housing } = player ?? NOBODY;
	const isBound = amount === 0 && residents < housing;
	return t(isBound ? "training.bound" : "training.free", { amount });
}

const NOBODY = { freeWorkers: 0, residents: 0, housing: 0 };
