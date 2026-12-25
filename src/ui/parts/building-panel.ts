import { t } from "../../i18n";
import type { BuildingState, TroopDefinition } from "../../sim/protocol";
import type { Match } from "../match";
import { costText, trainBlock } from "../rules";
import { h, type VNode } from "../vdom";
import {
	button,
	closeButton,
	GOOD_ICONS,
	icon,
	picture,
	price,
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
			h(
				"div",
				{ class: "azs-game-name" },
				h("span", { class: "azs-game-bild" }, picture(`buildings/${kind}.jpg`)),
				h(
					"span",
					{ class: "azs-lines" },
					h("span", { class: "title-sm" }, t(`building.${kind}.name`)),
					h("span", { class: "body azs-dim" }, match.describeBuilding(kind)),
					isFinished &&
						building.hp < building.maxHp &&
						warning(
							t("building.damaged", {
								amount: percent(building.hp / building.maxHp),
							}),
						),
				),
			),
			!isFinished && construction(building),
			isFinished && output(match, building),
			isFinished && building.maxWorkers > 0 && crew(building),
			h(
				"div",
				{ class: "azs-row azs-end" },
				building.maxWorkers > 0 && priority(match, building),
				kind !== "castle" &&
					button({
						label: t("building.demolish"),
						key: match.keys.sign("askDemolish"),
						kind: "danger",
						onClick: () => match.act("askDemolish"),
					}),
				closeButton(t("deselect"), () => match.act("cancel")),
			),
		),
	);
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

function construction(building: BuildingState): VNode {
	const text = t("building.stall.underConstruction", {
		amount: percent(building.progress),
	});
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

function priority(match: Match, building: BuildingState): VNode {
	const control = h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary azs-game-switch label",
			"aria-pressed": String(building.priority),
			"aria-keyshortcuts": match.keys.sign("togglePriority")?.shortcut,
			onClick: () => match.act("togglePriority"),
		},
		h(
			"span",
			{ class: "azs-switch__track" },
			h("span", { class: "azs-switch__knob" }),
		),
		h("span", {}, t("building.priority")),
		h("kbd", { class: "azs-kbd", "aria-hidden": "true" }, "O"),
	);
	return withTip(control, t("building.priority"), t("building.priorityHint"));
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
