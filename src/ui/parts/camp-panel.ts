/** Camp of a squad: its button, its preview and the chosen camp itself. Board: `DeskCamp`. */
import { t } from "../../i18n";
import { enterSign, escapeSign } from "../../input/key-names";
import type { StandingBuilding } from "../../sim/protocol";
import type { Match } from "../match";
import { goodsInWords } from "../rules";
import type { SquadWork } from "../squad-work";
import { h, type VNode } from "../vdom";
import { bar, percent } from "./bar";
import { surcharge } from "./build-bar";
import {
	button,
	closeButton,
	fact,
	icon,
	line,
	nameField,
	picture,
	price,
	value,
} from "./common";

const SIGN = "game-feldlager";

/** In the panel of the squad. Below stands the price or why it cannot be done. */
export function campOrder(match: Match): VNode[] {
	const { camp } = match;
	const seconds = match.snapshot?.campaign?.definition.buildSeconds ?? 0;
	return workOrder(match, camp, {
		name: t("camp.pitch"),
		sign: SIGN,
		seconds,
		mark: "data-camp",
	});
}

/** Button and price of something that a squad puts up. */
export function workOrder(
	match: Match,
	work: SquadWork | null,
	look: { name: string; sign: string; seconds: number; mark: string },
): VNode[] {
	const cost = work?.cost;
	if (!work || !cost || work.able.length === 0) return [];
	const isLost = work.able.every(({ id }) => match.isFleeing(id));
	const block = isLost ? t("reason.fleeing") : work.block;
	const { name, sign } = look;
	const time = t("camp.seconds", { seconds: look.seconds });
	return [
		button({
			label: name,
			icon: icon(sign),
			blocked: block !== null,
			onClick: () => void work.open(),
			extra: {
				"aria-label": `${name}, ${block ?? `${goodsInWords(cost)}, ${time}`}`,
				[look.mark]: true,
			},
		}),
		block
			? h("span", { class: "caption azs-research-off" }, block)
			: h(
					"span",
					{ class: "caption azs-dim azs-research-cost" },
					price(cost, 18),
					time,
				),
	];
}

/** In place of the strength while a camp or an outwork looks for its place. */
export function squadAimPanel(match: Match): VNode | null {
	const { camp, outwork } = match;
	if (camp?.aim) {
		const seconds = match.snapshot?.campaign?.definition.buildSeconds ?? 0;
		return aimPanel(match, camp, {
			name: t("building.camp.name"),
			file: "camp",
			order: t("camp.pitch"),
			ready: t("camp.ready", { seconds }),
		});
	}
	if (!outwork?.aim) return null;
	const { seconds } = outwork;
	const men = 4 * (match.walls?.rules.menPerPiece ?? 0);
	return aimPanel(match, outwork, {
		name: t("wall.outwork.name"),
		file: "outwork",
		order: t("outwork.build"),
		ready: t("outwork.ready", { seconds, men }),
	});
}

function aimPanel(
	match: Match,
	work: SquadWork,
	look: { name: string; file: string; order: string; ready: string },
): VNode | null {
	const { cost, aim, placeBlock: block } = work;
	if (!cost || !aim) return null;
	const { name } = look;
	const isBad = aim.reason !== null && block !== null;
	return h(
		"section",
		{
			class: "azs-game-tafel azs-siege-aim ui-strength",
			"aria-label": t("siege.preview", { name }),
		},
		h(
			"div",
			{ class: "azs-siege-name" },
			h(
				"span",
				{ class: "azs-game-bild" },
				picture(`buildings/${look.file}.jpg`),
			),
			h(
				"span",
				{ class: "azs-lines" },
				h("span", { class: "title-sm" }, name),
				h("span", { class: "label" }, goodsInWords(cost)),
			),
		),
		h(
			"div",
			{ class: "azs-lines azs-siege-say" },
			h(
				"p",
				{ class: "azs-game-ok body", role: "status" },
				icon(isBad ? "error" : "success"),
				h(
					"span",
					{ class: isBad ? "azs-line-bad" : null },
					block ?? t("camp.freePlace"),
				),
			),
			h("span", { class: "caption azs-dim" }, look.ready),
			surcharge(match),
		),
		h(
			"div",
			{ class: "azs-row azs-end" },
			button({
				label: t("build.cancel"),
				key: escapeSign(),
				onClick: () => match.act("cancel"),
			}),
			button({
				label: look.order,
				icon: line("hammer"),
				key: enterSign(),
				kind: "main",
				blocked: block !== null,
				onClick: () => match.act("confirm"),
			}),
		),
	);
}

/** Strength of the tents, or how far they are. */
function stateOf({ progress, hp, maxHp }: StandingBuilding): VNode {
	const isSite = progress < 1;
	const share = isSite ? progress : hp / maxHp;
	const stage =
		share > 2 / 3 ? "intact" : share > 1 / 3 ? "damaged" : "brittle";
	const strength = t("wall.hp", { hp, max: maxHp });
	const text = isSite
		? t("building.stall.underConstruction", { amount: percent(progress) })
		: t(`wall.stage.${stage}`);
	return h(
		"div",
		{ class: "azs-game-fact azs-wall-hp" },
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "label" }, text),
			bar(share, isSite ? text : strength),
			h(
				"span",
				{ class: "caption azs-dim" },
				isSite ? t("camp.bySquad") : strength,
			),
		),
	);
}

/** Who recovers there. */
function wounded(amount: number): VNode {
	const sign = icon("retreat", 36);
	if (amount === 0) return fact(sign, [t("camp.nobodyHurt")]);
	return amount === 1
		? fact(sign, [value(1), ` ${t("camp.woundedOne")}`], t("camp.recoversOne"))
		: fact(sign, [value(amount), ` ${t("camp.wounded")}`], t("camp.recovers"));
}

export function campPanel(
	match: Match,
	building: StandingBuilding,
	demolish: VNode,
): VNode {
	const { kind, progress } = building;
	const camp = match.snapshot?.campaign?.camp;
	const name = t(`building.${kind}.name`);
	const isFinished = progress >= 1;
	const isSafe = camp?.isShelter ?? false;
	const key = match.keys.sign("retreat");
	const note = isSafe
		? t("camp.retreat", { key: key ? ` (${key.label})` : "" })
		: t("camp.threatened");
	return h(
		"div",
		{ class: "azs-game-stack" },
		isFinished &&
			h(
				"div",
				{ class: "azs-war-notes" },
				h(
					"p",
					{
						class: "azs-game-hint azs-war-note label",
						"data-tone": isSafe ? undefined : "warn",
						role: "status",
					},
					icon(SIGN, 26),
					h("span", {}, note),
				),
			),
		h(
			"section",
			{ class: "azs-game-tafel", "aria-label": name },
			nameField({
				label: t("building.explain", { name }),
				picture: `buildings/${kind}.jpg`,
				lines: [
					h("span", { class: "title-sm" }, name),
					h("span", { class: "body azs-dim" }, match.describeBuilding(kind)),
				],
				onExplain: (x, y) => match.explainBuilding(kind, x, y),
			}),
			stateOf(building),
			isFinished && wounded(camp?.wounded ?? 0),
			h(
				"div",
				{ class: "azs-row azs-end" },
				demolish,
				closeButton(t("deselect"), () => match.act("cancel")),
			),
		),
	);
}
