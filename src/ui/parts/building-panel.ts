import { t } from "../../i18n";
import type { BuildingState, TroopDefinition } from "../../sim/protocol";
import { formatSeconds } from "../format";
import type { Match } from "../match";
import { costText, trainBlock } from "../rules";
import { h, type VNode } from "../vdom";
import {
	button,
	closeButton,
	GOOD_ICONS,
	icon,
	nameField,
	price,
	prioritySwitch,
	withTip,
} from "./common";

export const percent = (share: number) => Math.floor(share * 100);

export function buildingPanel(match: Match, building: BuildingState): VNode {
	const { kind } = building;
	const isFinished = building.progress >= 1;
	return h(
		"div",
		{ class: "azs-game-stack" },
		kind === "barracks" && isFinished && training(match, building),
		h(
			"section",
			{ class: "azs-game-tafel", "aria-label": t(`building.${kind}.name`) },
			nameField({
				label: t("building.explain", { name: t(`building.${kind}.name`) }),
				picture: `buildings/${kind}.jpg`,
				lines: [
					h("span", { class: "title-sm" }, t(`building.${kind}.name`)),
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
			isFinished && output(match, building),
			isFinished && building.maxWorkers > 0 && crew(building),
			h(
				"div",
				{ class: "azs-row azs-end" },
				prioritySwitch({
					isOn: building.priority,
					isBlocked: building.maxWorkers === 0,
					key: match.keys.sign("togglePriority"),
					onClick: () => match.act("togglePriority"),
				}),
				demolishButton(match, kind === "castle"),
				closeButton(t("deselect"), () => match.act("cancel")),
			),
		),
	);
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

export function warning(text: string): VNode {
	return h(
		"span",
		{ class: "caption azs-warn" },
		icon("warning", 20),
		h("span", {}, text),
	);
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
	const { produces, perMinute } = match.definition(building.kind);
	if (!produces) return null;
	return h(
		"div",
		{ class: "azs-game-fact" },
		icon(GOOD_ICONS[produces], 40),
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: "label" },
				h("span", { class: "value" }, String(building.output)),
				` ${t("building.output", { good: t(`good.${produces}`) })}`,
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

function crew(building: BuildingState): VNode {
	const { workers, maxWorkers, stall } = building;
	const missing = maxWorkers - workers;
	const note =
		stall !== "none" && stall !== "underConstruction"
			? t(`building.stall.${stall}`)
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
