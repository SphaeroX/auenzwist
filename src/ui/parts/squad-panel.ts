import { t } from "../../i18n";
import { FORMATIONS, HUMAN, type SquadState } from "../../sim/protocol";
import type { Match } from "../match";
import { refillPrice } from "../reinforce";
import { formationBlock, moraleLevel } from "../rules";
import { h, type VNode } from "../vdom";
import { bar, percent, TROOP_ICONS, warning } from "./building-panel";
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
		!match.overlay &&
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
						key: match.keys.sign("toggleHold"),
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
						key: match.keys.sign("retreat"),
						onClick: () => match.act("retreat"),
					}),
					t("squad.retreat"),
					t("squad.retreatHint"),
				),
				tool({
					label: t("several"),
					icon: icon("several", 30),
					key: match.keys.sign("toggleSeveral"),
					pressed: match.several,
					onClick: () => match.act("toggleSeveral"),
				}),
				tool({
					label: t("squad.group"),
					icon: icon("group", 30),
					expanded: match.overlay === "groups",
					onClick: () => match.toggleOverlay("groups"),
					extra: { "data-opens": "groups" },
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
					key: match.keys.sign("askDismiss"),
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
					key: match.keys.sign("toggleRefill"),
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
					key: match.keys.sign("merge"),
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
	const sign = match.keys.sign("nextFormation");
	return h(
		"div",
		{
			class: "azs-game-form",
			role: "group",
			"aria-label": sign
				? t("squad.formation.byKey", { key: sign.label })
				: t("squad.formation"),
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
		sign && keySign(sign.label),
	);
}

/** Name of a remembered group: its troop, or the number of squads. */
export function groupName(match: Match, index: number): string | null {
	const squads = (match.groups[index] ?? [])
		.map((id) => match.squad(id))
		.filter((squad) => squad !== undefined);
	return squads.length > 0 ? nameOf(squads) : null;
}

/** Lies over the panel, so that nothing below moves. */
function groupChoice(match: Match): VNode {
	const slots = ([1, 2, 3] as const).map((number) => groupSlot(match, number));
	const isFresh = match.groups.every((group) => group.length === 0);
	const signs = ([1, 2, 3] as const).flatMap(
		(number) => match.keys.sign(`group${number}`) ?? [],
	);
	return h(
		"section",
		{
			class: "azs-game-tafel azs-set-choice",
			role: "dialog",
			"aria-labelledby": "group-title",
			"aria-describedby": "group-text",
			"data-overlay": true,
		},
		h(
			"header",
			{},
			h("h2", { class: "title-sm", id: "group-title" }, t("group.save")),
			h(
				"p",
				{ class: "body azs-dim", id: "group-text" },
				t(isFresh && signs.length > 0 ? "group.saveFirst" : "group.saveHint"),
			),
			signs.length > 0 &&
				h(
					"span",
					{ class: "azs-set-keys caption azs-dim" },
					keySign(t("key.shift")),
					"+",
					signs.map(({ label }) => keySign(label)),
				),
		),
		h("div", { class: "azs-set-slots" }, slots),
		closeButton(t("group.close"), () => match.toggleOverlay("groups")),
	);
}

function groupSlot(match: Match, number: 1 | 2 | 3): VNode {
	const ids = match.groups[number - 1] ?? [];
	const squads = ids.flatMap((id) => match.squad(id) ?? []);
	const [first] = squads;
	const count = squads.length;
	const isChosen =
		count === match.squads.length &&
		ids.every((id) => match.squads.includes(id));
	const figures = squads.reduce((sum, squad) => sum + squad.figures, 0);
	const plain = t("men", { figures });
	const men = isChosen ? t("group.chosen", { men: plain }) : plain;
	const name =
		first && count === 1
			? t(`troop.${first.kind}.name`)
			: t("group.squads", { count });
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary azs-set-slot",
			"aria-label": first
				? t("group.saveAs", { number, name, men })
				: t("group.saveAsFree", { number }),
			"data-overlay-focus": number === 1,
			onClick: () => match.act(`saveGroup${number}`),
		},
		h("span", { class: "azs-set-num value" }, String(number)),
		first && icon(count > 1 ? "several" : TROOP_ICONS[first.kind], 32),
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: first ? "label" : "label azs-dim" },
				first ? name : t("group.empty"),
			),
			first && h("span", { class: "caption azs-dim" }, men),
		),
	);
}
