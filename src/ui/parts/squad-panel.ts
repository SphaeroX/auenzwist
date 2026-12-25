import { t } from "../../i18n";
import { FORMATIONS, HUMAN, type SquadState } from "../../sim/protocol";
import type { Match } from "../match";
import { refillPrice } from "../reinforce";
import { formationBlock, moraleLevel } from "../rules";
import { h, type VNode } from "../vdom";
import { bar, percent, warning } from "./building-panel";
import {
	button,
	closeButton,
	crest,
	icon,
	keySign,
	price,
	tool,
	withTip,
} from "./common";

const FORMATION_ICONS = {
	line: "line",
	wedge: "wedge",
	shieldWall: "shieldwall",
} as const;

export function squadPanel(match: Match, squads: SquadState[]): VNode {
	return h(
		"div",
		{ class: "azs-game-stack" },
		h(
			"p",
			{ class: "azs-game-hint label" },
			t(match.several ? "several.hint" : "squad.hint"),
		),
		match.overlay === "groups" && groupChoice(match),
		strength(match, squads),
		h(
			"section",
			{
				class: "azs-game-tafel azs-game-tafel--trupp",
				"aria-label": nameOf(squads),
			},
			summary(squads),
			formations(match, squads),
			h(
				"div",
				{ class: "azs-row azs-end" },
				withTip(
					tool({
						label: t("squad.hold"),
						icon: icon("hold", 30),
						key: "H",
						pressed: match.isHolding,
						onClick: () => match.act("toggleHold"),
					}),
					t("squad.hold"),
					t("squad.holdHint"),
				),
				withTip(
					tool({
						label: t("squad.retreat"),
						icon: icon("retreat", 30),
						key: "X",
						onClick: () => match.act("retreat"),
					}),
					t("squad.retreat"),
					t("squad.retreatHint"),
				),
				tool({
					label: t("several"),
					icon: icon("several", 30),
					key: "V",
					pressed: match.several,
					onClick: () => match.act("toggleSeveral"),
				}),
				tool({
					label: t("squad.group"),
					icon: icon("group", 30),
					expanded: match.overlay === "groups",
					onClick: () => match.toggleOverlay("groups"),
				}),
				closeButton(t("deselect"), () => match.chooseSquads([])),
			),
		),
	);
}

/** Its troop, or the number of squads and men. */
export function nameOf(squads: SquadState[]): string {
	const [first] = squads;
	if (!first) return "";
	if (squads.length === 1) return t(`troop.${first.kind}.name`);
	const figures = squads.reduce((sum, squad) => sum + squad.figures, 0);
	return t("squad.several", { count: squads.length, figures });
}

function summary(squads: SquadState[]): VNode {
	const [first] = squads;
	const morale = Math.min(...squads.map((squad) => squad.morale));
	const level = moraleLevel(morale);
	return h(
		"div",
		{ class: "azs-game-name" },
		crest(HUMAN),
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "title-sm" }, nameOf(squads)),
			squads.length === 1 &&
				first &&
				h(
					"span",
					{ class: "label" },
					t("squad.men", { figures: first.figures, max: first.maxFigures }),
				),
			h(
				"span",
				{ class: "body" },
				t("squad.morale", {
					amount: morale,
					level: t(`squad.morale.${level}`),
				}),
			),
		),
	);
}

/** Filling up, merging and dismissing, with price and progress. */
function strength(match: Match, squads: SquadState[]): VNode {
	const action = (
		control: VNode,
		title: string,
		hint: string,
		block: string | null,
	) => withTip(control, title, hint, ...(block ? [block] : []));
	return h(
		"section",
		{
			class: "azs-game-tafel ui-strength",
			"aria-label": t("squad.strength"),
		},
		h(
			"div",
			{ class: "azs-row azs-end" },
			// At the edge of the screen, away from where the mouse chooses squads.
			action(
				button({
					label: t("dismiss.confirm"),
					key: t("key.delete"),
					blocked: match.dismissBlock !== null,
					onClick: () => match.act("askDismiss"),
				}),
				t("dismiss.confirm"),
				t("dismiss.hint"),
				match.dismissBlock,
			),
			action(
				button({
					label: t("squad.refill"),
					key: "U",
					pressed: match.isRefilling,
					blocked: match.refillBlock !== null,
					onClick: () => match.act("toggleRefill"),
				}),
				t("squad.refill"),
				t("squad.refillHint"),
				match.refillBlock,
			),
			action(
				button({
					label: t("squad.merge"),
					key: "J",
					blocked: match.mergeBlock !== null,
					onClick: () => match.act("merge"),
				}),
				t("squad.merge"),
				t("squad.mergeHint"),
				match.mergeBlock,
			),
		),
		h("div", { class: "azs-lines" }, ...strengthLines(match, squads)),
	);
}

function strengthLines(match: Match, squads: SquadState[]): VNode[] {
	const missing = squads.reduce(
		(sum, { figures, maxFigures }) => sum + maxFigures - figures,
		0,
	);
	if (missing === 0) {
		return [h("span", { class: "label" }, t("squad.complete"))];
	}
	const men =
		missing === 1
			? t("squad.missingOne")
			: t("squad.missing", { amount: missing });
	const cost = refillPrice(squads, match.definitions.troops);
	const lines = [
		h(
			"span",
			{ class: "label" },
			men,
			h("span", { class: "caption" }, price(cost, 18, match.player?.goods)),
		),
	];
	const refills = squads.flatMap(({ refill }) => refill ?? []);
	const coming = refills.filter(({ waitsFor }) => waitsFor === null);
	const waitsFor = refills[0]?.waitsFor;
	if (coming.length > 0) {
		const progress = Math.max(...coming.map((refill) => refill.progress));
		const text = t("squad.nextMan", { amount: percent(progress) });
		lines.push(
			bar(progress, text),
			h("span", { class: "caption azs-dim" }, text),
		);
	} else if (waitsFor && waitsFor !== "ok") {
		lines.push(warning(t("squad.waits", { reason: t(`reason.${waitsFor}`) })));
	}
	return lines;
}

function formations(match: Match, squads: SquadState[]): VNode {
	return h(
		"div",
		{
			class: "azs-game-form",
			role: "group",
			"aria-label": t("squad.formation"),
		},
		h(
			"div",
			{ class: "azs-join ui-join" },
			FORMATIONS.map((formation) => {
				const isBlocked = squads.every(({ kind }) =>
					formationBlock(kind, formation),
				);
				const name = t(`squad.formation.${formation}`);
				return withTip(
					tool({
						label: name,
						icon: icon(FORMATION_ICONS[formation], 30),
						pressed: squads.some((squad) => squad.formation === formation),
						blocked: isBlocked,
						onClick: () => match.setFormation(formation),
					}),
					name,
					isBlocked
						? t("squad.onlyLine")
						: t(`squad.formation.${formation}Hint`),
				);
			}),
		),
		keySign("F"),
	);
}

/** Name of a remembered group: its troop, or the number of squads. */
export function groupName(match: Match, index: number): string | null {
	const squads = (match.groups[index] ?? [])
		.map((id) => match.squad(id))
		.filter((squad) => squad !== undefined);
	return squads.length > 0 ? nameOf(squads) : null;
}

function groupChoice(match: Match): VNode {
	return h(
		"div",
		{
			class: "azs-game-hint ui-groups",
			role: "group",
			"aria-label": t("group.save"),
		},
		h("span", { class: "label" }, t("group.save")),
		([1, 2, 3] as const).map((number) =>
			h(
				"button",
				{
					type: "button",
					class: "az-btn az-btn--secondary label",
					onClick: () => match.act(`saveGroup${number}`),
				},
				h("span", { class: "value" }, String(number)),
				h(
					"span",
					{ class: "caption" },
					groupName(match, number - 1) ?? t("group.empty"),
				),
			),
		),
	);
}
