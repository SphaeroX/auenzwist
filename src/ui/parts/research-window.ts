/** The three ways of research over the running match (Z8). Boards: `DeskResearch*`. */
import { t } from "../../i18n";
import {
	ADVANCES,
	type Advance,
	RESEARCH_STEPS,
	RESEARCH_WAYS,
	type ResearchWay,
	TICKS_PER_SECOND,
} from "../../sim/protocol";
import { formatNumber, formatSeconds } from "../format";
import type { Match } from "../match";
import { nextStep, type ResearchWork, type RunningView } from "../research";
import { h, type VNode } from "../vdom";
import { bar } from "./bar";
import { icon, line, picture } from "./common";

const WAY_ICONS: Record<ResearchWay, string> = {
	trade: "trade",
	fortress: "castle",
	war: "weapons",
};
/** Sign and picture of each step. */
const LOOKS: Record<Advance, readonly [sign: string, picture: string]> = {
	marketOrder: ["marktordnung", "market"],
	staple: ["stapelplatz", "landing"],
	tollRight: ["zollrecht", "landing"],
	escortRight: ["geleitrecht", "market"],
	exchange: ["wechselstube", "storehouse"],
	hiredTroops: ["soldvertraege", "barracks"],
	marketDay: ["markttag", "green"],
	masonsLodge: ["bauhuette", "quarry"],
	portcullis: ["fallgatter", "gate"],
	moat: ["wassergraben", "wall"],
	outwall: ["zwinger", "wall"],
	hoardings: ["hurden", "wallTower"],
	keep: ["bergfried", "castle"],
	outwork: ["vorwerk", "tower"],
	smithcraft: ["schmiedekunst", "smithy"],
	marchOrder: ["marschordnung", "barracks"],
	lanceCharge: ["lanzenangriff", "barracks"],
	spearWall: ["spiesswall", "barracks"],
	fieldCamp: ["feldlager", "shelter"],
	masterArmourer: ["ruestmeister", "ram"],
	encirclement: ["einschliessung", "castle"],
};

const minutes = (ticks: number) => formatSeconds(ticks / TICKS_PER_SECOND);
const coinsText = (amount: number) =>
	amount === 1
		? t("research.coinsOne")
		: t("research.coins", { amount: formatNumber(amount) });

export function researchWindow(match: Match, research: ResearchWork): VNode {
	return h(
		"section",
		{
			class: "azs-game-fo azs-research-win",
			role: "dialog",
			"aria-labelledby": "fo-title",
			onKeydown: (event) => stopRepeated(event as KeyboardEvent),
		},
		h(
			"div",
			{ class: "azs-game-fo__main" },
			h(
				"header",
				{ class: "azs-game-fo__head" },
				icon("research", 48),
				h(
					"div",
					{},
					h("h1", { class: "title-lg", id: "fo-title" }, t("research.title")),
					h("p", { class: "body" }, deskLine(research)),
				),
			),
			h(
				"div",
				{
					class: "azs-game-tree",
					onKeydown: (event) => walk(event as KeyboardEvent, research),
				},
				prices(research),
				RESEARCH_WAYS.map((way) => wayRow(research, way)),
			),
		),
		preview(match, research),
	);
}

function deskLine(research: ResearchWork): string {
	const { running } = research;
	if (running) {
		const at = t(`research.${running.advance}.at`);
		return running.time === null
			? t("research.desk.rests", { at })
			: t("research.desk.works", { at, time: running.time });
	}
	if (!research.hasDesk) {
		return t(research.desk ? "research.desk.site" : "research.desk.none");
	}
	return t(research.isComplete ? "research.desk.done" : "research.desk.free");
}

/** A held Enter would run from the button below over the step to the one that spends the coins. */
function stopRepeated(event: KeyboardEvent): void {
	if (event.repeat && event.key === "Enter") event.preventDefault();
}

/** The ways are a single stop for Tab; inside the arrows lead on and show what they reach. */
function walk(event: KeyboardEvent, research: ResearchWork): void {
	const { key, ctrlKey, altKey, metaKey } = event;
	const x = Number(key === "ArrowRight") - Number(key === "ArrowLeft");
	const y = Number(key === "ArrowDown") - Number(key === "ArrowUp");
	if ((x === 0 && y === 0) || ctrlKey || altKey || metaKey) return;
	event.preventDefault();
	research.choose(nextStep(research.rules.advances, research.chosen, x, y));
	const tree = event.currentTarget as HTMLElement;
	tree
		.querySelector<HTMLElement>(`[data-advance="${research.chosen}"]`)
		?.focus();
}

/** Every step has the same price in all ways. */
function prices({ rules }: ResearchWork): VNode {
	return h(
		"div",
		{ class: "azs-game-stufen" },
		h("span", {}),
		Array.from({ length: RESEARCH_STEPS }, (_, i) => {
			const first = ADVANCES.find((id) => rules.advances[id].step === i + 1);
			const { coins, ticks } = rules.advances[first ?? ADVANCES[0]];
			return h(
				"div",
				{},
				h("span", { class: "label" }, t("research.step", { step: i + 1 })),
				h(
					"span",
					{ class: "azs-game-kost" },
					icon("coin", 20),
					h("span", { class: "value" }, String(coins)),
					h(
						"span",
						{ class: "azs-game-kost__z" },
						icon("game-zeit", 20),
						minutes(ticks),
					),
				),
			);
		}),
	);
}

/** The river reaches the last known step: 24 % for the first, 23 % more for each one after. */
const reach = (known: number) => (known === 0 ? 0 : 1 + 23 * known);

function wayRow(research: ResearchWork, way: ResearchWay): VNode {
	const known = research.knownOf(way);
	const progress = t("research.progress", { known, all: RESEARCH_STEPS });
	const name = t(`research.way.${way}`);
	return h(
		"div",
		{
			class: "azs-game-weg",
			role: "group",
			"aria-label": `${name}, ${progress}`,
		},
		h(
			"div",
			{ class: "azs-game-weg__h" },
			icon(WAY_ICONS[way], 48),
			h("h2", { class: "title-sm" }, name),
			h("span", { class: "caption" }, progress),
		),
		h(
			"div",
			{ class: "azs-game-weg__s" },
			h(
				"span",
				{
					class: "az-river azs-game-fluss",
					style: `--az-fill: ${reach(known)}%`,
					"aria-hidden": "true",
				},
				h("span", { class: "az-river__current" }),
			),
			Array.from({ length: RESEARCH_STEPS }, (_, i) => {
				const { advances } = research.rules;
				const here = ADVANCES.filter(
					(id) => advances[id].way === way && advances[id].step === i + 1,
				);
				return h(
					"div",
					{ class: "azs-game-cell" },
					here.flatMap((id, place) => [
						place > 0 &&
							h("span", { class: "azs-game-oder caption" }, t("research.or")),
						stepButton(research, id),
					]),
				);
			}),
		),
	);
}

function stepButton(research: ResearchWork, id: Advance): VNode {
	const state = research.stateOf(id);
	const isChosen = research.chosen === id;
	return h(
		"button",
		{
			type: "button",
			class: "azs-game-step",
			"data-advance": id,
			"data-state": state,
			"aria-pressed": String(isChosen),
			tabindex: isChosen ? 0 : -1,
			"aria-disabled": ["locked", "shut", "later"].includes(state)
				? "true"
				: null,
			onFocus: () => research.choose(id),
			onClick: (event) => {
				research.choose(id);
				// Enter and Space only lead to the button that spends the coins.
				if ((event as MouseEvent | undefined)?.detail === 0) {
					// It belongs to this step already: the focus chose it before.
					const step = event.currentTarget as HTMLElement;
					step
						.closest(".azs-research-win")
						?.querySelector<HTMLElement>("[data-go]")
						?.focus();
				}
			},
		},
		icon(`game-${LOOKS[id][0]}`, 32),
		h(
			"span",
			{ class: "azs-game-step__t" },
			h("span", { class: "name" }, t(`research.${id}.name`)),
			stepNote(research, id),
			state === "run" && progressBar(research.running, id),
		),
	);
}

function stepNote(research: ResearchWork, id: Advance): VNode {
	const state = research.stateOf(id);
	const sign =
		state === "done"
			? icon("success", 20)
			: state === "locked"
				? icon("game-schloss", 20)
				: null;
	return h(
		"span",
		{ class: "caption" },
		sign,
		state === "run" ? runText(research.running) : t(`research.state.${state}`),
	);
}

const runText = (running: RunningView | null) =>
	running?.time
		? t("research.state.run", { time: running.time })
		: t("research.state.rests");

const progressBar = (running: RunningView | null, id: Advance) =>
	bar(running?.share ?? 0, `${t(`research.${id}.name`)}, ${runText(running)}`);

function preview(match: Match, research: ResearchWork): VNode {
	const { chosen: id } = research;
	const { way, step } = research.rules.advances[id];
	const state = research.stateOf(id);
	const name = t(`research.${id}.name`);
	const sign = match.keys.sign("research");
	return h(
		"aside",
		{ class: "azs-game-vor azs-research-vor", "aria-label": name },
		h(
			"div",
			{ class: "azs-game-vor__bild azs-research-pic" },
			picture(`buildings/${LOOKS[id][1]}.jpg`),
		),
		h(
			"div",
			{ class: "azs-game-vor__in" },
			h(
				"p",
				{ class: "label azs-game-kick" },
				t("research.stepOf", { way: t(`research.way.${way}`), step }),
			),
			h("h2", { class: "title-md" }, name),
			h("p", { class: "body" }, t(`research.${id}.does`)),
			state !== "later" &&
				h(
					"p",
					{ class: "azs-research-how caption" },
					h("strong", {}, t("research.how")),
					` ${t(`research.${id}.how`)}`,
				),
			...(state === "run"
				? [runningPart(research.running, id)]
				: state === "done"
					? [verdict("success", t(`research.${id}.done`))]
					: offer(research, id)),
		),
		h(
			"button",
			{
				type: "button",
				class: "az-close",
				"aria-label": t("research.close"),
				"aria-keyshortcuts": sign?.shortcut ?? "Escape",
				onClick: () => match.act("cancel"),
			},
			line("close"),
		),
	);
}

function verdict(
	sign: "success" | "error",
	text: string,
	note?: string | null,
): VNode {
	return h(
		"div",
		{ class: "azs-research-why" },
		h(
			"p",
			{
				class: `azs-game-ok body${sign === "error" ? " azs-line-bad" : ""}`,
				role: "status",
			},
			icon(sign),
			h("span", {}, text),
		),
		note && h("p", { class: "caption azs-dim" }, note),
	);
}

/** Price, what is waived, what is in the way, and the button. */
function offer(research: ResearchWork, id: Advance): (VNode | null)[] {
	const { coins, ticks, alternative } = research.rules.advances[id];
	const state = research.stateOf(id);
	const block = research.blockOf(id);
	const left = research.coinsAfter(id);
	const { deskCost } = research;
	const isDeskMissing = block === t("reason.needsScriptorium");
	return [
		h(
			"ul",
			{ class: "azs-game-preisliste body" },
			h("li", {}, icon("coin", 28), h("strong", {}, coinsText(coins))),
			h(
				"li",
				{},
				icon("game-zeit", 28),
				h("strong", {}, t("research.minutes", { time: minutes(ticks) })),
			),
		),
		left === null
			? null
			: h(
					"p",
					{ class: "body azs-dim" },
					t("research.left", { coins: coinsText(left) }),
				),
		alternative !== null && (state === "open" || state === "locked")
			? h(
					"p",
					{ class: "azs-game-verzicht body" },
					icon("warning", 28),
					h(
						"span",
						{},
						t("research.waives", { what: t(`research.${alternative}.what`) }),
					),
				)
			: null,
		block === null
			? null
			: verdict(
					"error",
					block,
					isDeskMissing && deskCost
						? t("research.deskCost", { goods: deskCost })
						: null,
				),
		h(
			"button",
			{
				type: "button",
				class: "az-btn az-btn--block label",
				"data-go": true,
				"aria-disabled": block === null ? null : "true",
				onClick: () => research.begin(),
			},
			t("research.go", { name: t(`research.${id}.name`) }),
		),
	];
}

/** Nobody can break it off, so there is no button. */
function runningPart(running: RunningView | null, id: Advance): VNode {
	const { scribes = 0, places = 0 } = running ?? {};
	const note =
		scribes === 0
			? "research.crewNone"
			: scribes < places
				? "research.crewMissing"
				: "research.crewOne";
	return h(
		"div",
		{ class: "azs-research-run" },
		h("p", { class: "label", role: "status" }, runText(running)),
		progressBar(running, id),
		h(
			"div",
			{ class: "azs-research-crew" },
			h(
				"span",
				{ class: "azs-crew" },
				Array.from({ length: places }, (_, i) =>
					icon(i < scribes ? "worker" : "worker-missing", 32),
				),
				h(
					"span",
					{ class: "label" },
					t("building.crew", { workers: scribes, places }),
				),
			),
			h("span", { class: "caption azs-dim" }, t(note)),
		),
	);
}
