/** Orders for outwork and keep, and the garrison at the castle. Boards: `DeskFort`, `DeskKeep`. */
import { t } from "../../i18n";
import { garrisonBlock, ownGarrison } from "../bastions";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { workOrder } from "./camp-panel";
import { button, fact, icon, value } from "./common";
import { TROOP_ICONS } from "./training-panel";

const KEEP = "game-bergfried";

/** In the panel of the squad. */
export function outworkOrder(match: Match): VNode[] {
	const { outwork } = match;
	return workOrder(match, outwork, {
		name: t("outwork.build"),
		sign: "game-vorwerk",
		seconds: outwork?.seconds ?? 0,
		mark: "data-outwork",
	});
}

export function keepOrder(match: Match): VNode[] {
	const { keep } = match;
	if (!keep?.candidate) return [];
	const { block } = keep;
	const name = t("keep.enter");
	const text = block ?? t("keep.atGate");
	return [
		button({
			label: name,
			icon: icon(KEEP),
			blocked: block !== null,
			onClick: () => void match.enterKeep(),
			extra: { "aria-label": `${name}, ${text}`, "data-keep": "enter" },
		}),
		h(
			"span",
			{ class: `caption ${block ? "azs-research-off" : "azs-dim"}` },
			text,
		),
	];
}

/** Who holds the keep, and the way out. */
export function keepFacts(match: Match): VNode[] {
	const garrison = ownGarrison(match.snapshot);
	if (!garrison) return [];
	const { men, kind, hp, manHp } = garrison;
	const block = garrisonBlock(garrison);
	const name = t("keep.leave");
	const text = block ?? t("keep.toGate");
	const isHurt = hp < men * manHp;
	return [
		fact(
			icon(TROOP_ICONS[kind], 36),
			[value(men), ` ${t(`troop.${kind}.name`)}`],
			t(isHurt ? "keep.garrison.hurt" : "keep.garrison"),
		),
		h(
			"div",
			{ class: "azs-research-act" },
			button({
				label: name,
				icon: icon("hold"),
				blocked: block !== null,
				onClick: () => void match.leaveKeep(),
				extra: { "aria-label": `${name}, ${text}`, "data-keep": "leave" },
			}),
			h(
				"span",
				{ class: `caption ${block ? "azs-research-off" : "azs-dim"}` },
				text,
			),
		),
	];
}

export function keepNote(match: Match): VNode | null {
	if (!ownGarrison(match.snapshot)) return null;
	return h(
		"div",
		{ class: "azs-war-notes" },
		h(
			"p",
			{ class: "azs-game-hint azs-war-note label", role: "status" },
			icon(KEEP, 26),
			h("span", {}, t("keep.holds")),
		),
	);
}
