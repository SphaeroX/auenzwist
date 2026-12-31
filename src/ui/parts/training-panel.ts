/** Arming squads in the barracks. Boards: `DeskTraining`, `DeskTrainingLocked`. */
import { t } from "../../i18n";
import type {
	StandingBuilding,
	TroopDefinition,
	TroopKind,
} from "../../sim/protocol";
import type { Match } from "../match";
import { costText, trainBlock } from "../rules";
import {
	missingBuildings,
	needBlock,
	needSentences,
	STRONG_AGAINST,
	TRAINING_ORDER,
	weakAgainst,
} from "../troops";
import { h, type VNode } from "../vdom";
import { bar, percent } from "./bar";
import { closeButton, icon, price } from "./common";

export const TROOP_ICONS = {
	spearman: "welt-spiess",
	archer: "bow",
	footKnight: "welt-ritter",
	sapper: "welt-pionier",
	shieldBearer: "welt-schild",
	mountedKnight: "welt-reiter",
} as const satisfies Record<TroopKind, string>;
/** For what is no troop, as sappers take it on. */
const BUILDINGS_ICON = "folk-house";
const LOCK = "welt-schloss";

const nameOf = (kind: TroopKind) => t(`troop.${kind}.name`);

export function training(match: Match, barracks: StandingBuilding): VNode {
	const troops = TRAINING_ORDER.flatMap(
		(kind) => match.troops.find((troop) => troop.kind === kind) ?? [],
	);
	const touched =
		troops.find(({ kind }) => kind === match.touchedTroop) ?? troops[0];
	return h(
		"section",
		{
			class: "azs-game-tafel azs-war-train",
			"aria-labelledby": "train-title",
		},
		h(
			"div",
			{ class: "azs-war-pick" },
			h("h2", { class: "title-sm", id: "train-title" }, t("training.title")),
			h(
				"div",
				{ class: "azs-war-grid" },
				troops.map((troop) => troopButton(match, barracks, troop)),
			),
		),
		touched && about(match, touched),
	);
}

function troopButton(
	match: Match,
	barracks: StandingBuilding,
	troop: TroopDefinition,
): VNode {
	const { kind, cost, figures } = troop;
	const { player } = match;
	const block =
		needBlock(troop, match.ownBuildings) ??
		(player && trainBlock(troop, player, barracks));
	const weak = weakAgainst(troop);
	const strong = STRONG_AGAINST[kind];
	const label = t("training.troop", {
		name: nameOf(kind),
		does: t(`troop.${kind}.does`),
		figures,
		cost: costText(cost),
		strong: strong.map(nameOf).join(", ") || t("training.buildings"),
		weak: weak.map(nameOf).join(", "),
	});
	const reason = block?.replace(/\.$/, "") ?? "";
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary azs-war-troop",
			"aria-label": block
				? `${label} ${t("training.blocked", { reason })}`
				: label,
			"aria-disabled": block ? "true" : null,
			onPointerenter: () => match.touchTroop(kind),
			onFocus: () => match.touchTroop(kind),
			onClick: () => match.train(kind),
		},
		h(
			"span",
			{ class: "azs-war-troop__top" },
			icon(TROOP_ICONS[kind], 38),
			h(
				"span",
				{ class: "azs-lines" },
				h(
					"span",
					{ class: "label" },
					nameOf(kind),
					h(
						"span",
						{ class: "caption azs-war-men" },
						` ${t("training.men", { amount: figures })}`,
					),
				),
				price(cost, 18, player?.goods),
			),
		),
		block
			? h(
					"span",
					{ class: "azs-war-why caption" },
					icon(LOCK, 20),
					h("span", {}, block),
				)
			: h(
					"span",
					{ class: "azs-war-vs caption" },
					h("span", {}, t("training.strongShort")),
					strong.length > 0
						? strong.map((foe) => icon(TROOP_ICONS[foe], 22))
						: icon(BUILDINGS_ICON, 22),
					h("span", { class: "azs-war-vs__weak" }, t("training.weakShort")),
					weak.map((foe) => icon(TROOP_ICONS[foe], 22)),
				),
	);
}

/** The same in words. The place stays as large, whatever is told. */
function about(match: Match, troop: TroopDefinition): VNode {
	const { kind, figures, trainSeconds } = troop;
	const missing = missingBuildings(troop, match.ownBuildings);
	const weak = weakAgainst(troop);
	const row = (sign: string, name: string) =>
		h("span", {}, icon(sign, 22), name);
	const strong = STRONG_AGAINST[kind];
	return h(
		"div",
		{ class: "azs-war-about" },
		h("h3", { class: "title-sm" }, nameOf(kind)),
		h("p", { class: "body" }, `${t(`troop.${kind}.does`)}.`),
		h(
			"dl",
			{ class: "azs-war-dl" },
			h("dt", { class: "caption" }, t("training.strong")),
			h(
				"dd",
				{ class: "label" },
				strong.length > 0
					? strong.map((foe) => row(TROOP_ICONS[foe], nameOf(foe)))
					: row(BUILDINGS_ICON, t("training.buildings")),
			),
			h("dt", { class: "caption" }, t("training.weak")),
			h(
				"dd",
				{ class: "label" },
				weak.map((foe) => row(TROOP_ICONS[foe], nameOf(foe))),
			),
		),
		missing.length > 0
			? h(
					"ul",
					{ class: "azs-war-miss caption" },
					needSentences(missing).map((text) =>
						h("li", {}, icon(LOCK, 20), h("span", {}, text)),
					),
				)
			: h(
					"p",
					{ class: "caption azs-dim" },
					t("training.size", { figures, seconds: Math.round(trainSeconds) }),
				),
	);
}

/** Fields 2 and 3 of the panel of the barracks: the running order and the free people. */
export function orders(match: Match, barracks: StandingBuilding): VNode[] {
	const { queue, training: kind, trainingProgress } = barracks;
	const running =
		kind &&
		t("training.running", {
			name: nameOf(kind),
			amount: percent(trainingProgress),
		});
	const waiting = queue - 1;
	const row =
		waiting > 1
			? t("training.waiting", { amount: waiting })
			: t(waiting === 1 ? "training.waitingOne" : "training.waitingNone");
	return [
		h(
			"div",
			{ class: "azs-game-fact azs-war-queue" },
			h(
				"span",
				{ class: "azs-lines" },
				h("span", { class: "label" }, running ?? t("training.idle")),
				running && bar(trainingProgress, running),
				h(
					"span",
					{ class: "caption azs-dim" },
					running ? row : t("training.choose"),
				),
			),
			queue > 0 &&
				closeButton(t("training.cancel"), () => match.cancelTraining(), false),
		),
		freePeople(match),
	];
}

/** Houses only help when they are full; otherwise open workplaces take everybody who comes. */
function freePeople({ player }: Match): VNode {
	const { freeWorkers: amount, residents, housing } = player ?? NOBODY;
	const words =
		amount > 0
			? [
					h(
						"span",
						{ class: "label" },
						h("span", { class: "value" }, String(amount)),
						` ${t("training.freeCount")}`,
					),
					h("span", { class: "caption azs-dim" }, t("training.freeWhat")),
				]
			: [
					h(
						"span",
						{ class: "caption" },
						t(residents < housing ? "training.bound" : "training.free", {
							amount,
						}),
					),
				];
	return h(
		"div",
		{ class: "azs-game-fact azs-war-free" },
		icon("population", 36),
		h("span", { class: "azs-lines" }, ...words),
	);
}

const NOBODY = { freeWorkers: 0, residents: 0, housing: 0 };
