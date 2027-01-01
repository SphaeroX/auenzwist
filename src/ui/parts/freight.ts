/** What rafts and carts take along and what stays at home. */
import { t } from "../../i18n";
import type { Ware } from "../../sim/protocol";
import { FREIGHT } from "../trade";
import { h, type VNode } from "../vdom";
import { icon, value, WARE_ICONS } from "./common";

const STEP = 10;

/** The amount at the start of a sentence stands out like every other number. */
export function emphasized(text: string) {
	const [, amount, rest] = /^(\d+)( .*)$/.exec(text) ?? [];
	return amount && rest ? [value(Number(amount)), rest] : [text];
}

export function freightButtons(
	label: string,
	isChosen: (ware: Ware) => boolean,
	onClick: (ware: Ware) => void,
): VNode {
	return h(
		"div",
		{ class: "azs-join", role: "group", "aria-label": label },
		...FREIGHT.map((ware) =>
			h(
				"button",
				{
					type: "button",
					class: "az-btn az-btn--secondary",
					"aria-label": t(`good.${ware}`),
					"aria-pressed": String(isChosen(ware)),
					title: t(`good.${ware}`),
					onClick: () => onClick(ware),
				},
				icon(WARE_ICONS[ware], 28),
			),
		),
	);
}

/** How much of a ware stays in the store. */
export function restStepper(
	label: string,
	reserve: number,
	set: (reserve: number) => void,
): VNode {
	const step = (name: string, sign: string, by: number) =>
		h(
			"button",
			{
				type: "button",
				class: "az-btn az-btn--secondary",
				"aria-label": name,
				"aria-disabled": reserve + by < 0 ? "true" : null,
				onClick: () => set(reserve + by),
			},
			sign,
		);
	return h(
		"div",
		{ class: "ui-pick" },
		h("span", { class: "caption azs-dim" }, label),
		h(
			"div",
			{ class: "ui-pick-stock" },
			step(t("raft.less", { amount: STEP }), "\u2212", -STEP),
			h("span", { class: "value", role: "status" }, String(reserve)),
			step(t("raft.more", { amount: STEP }), "+", STEP),
		),
	);
}
