/** What the market shall do with one ware by itself. Board: `DeskPreset`. */
import { t } from "../../i18n";
import type { Preset, Ware } from "../../sim/protocol";
import type { Match } from "../match";
import {
	LIMIT_STEP,
	movedLimit,
	movedPrice,
	newPreset,
	presetCoins,
} from "../trade-rights";
import { h, type VNode } from "../vdom";
import { button, icon, WARE_ICONS } from "./common";

/** The button in the last column of the market. */
export function presetButton(match: Match, ware: Ware): VNode {
	const name = t(`good.${ware}`);
	const preset = match.presetOf(ware);
	const prices = match.definitions.works?.prices[ware];
	const terms =
		preset && prices
			? t(preset.isSale ? "preset.sellTerms" : "preset.buyTerms", {
					coins: presetCoins(prices, preset),
					stock: preset.stock,
				})
			: null;
	const what = preset && t(preset.isSale ? "preset.sell" : "preset.buy");
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary label azs-research-order",
			"data-preset": ware,
			"data-on": preset !== null,
			"aria-expanded": String(match.openPreset === ware),
			"aria-label": terms
				? t("preset.label", { name, what: what ?? "", terms })
				: t("preset.labelOff", { name }),
			onClick: () => match.togglePreset(ware),
		},
		h("span", {}, what ?? t("preset.off")),
		terms && h("span", { class: "ui-market-why" }, terms),
	);
}

export function presetPanel(match: Match): VNode | null {
	const { openPreset: ware, player } = match;
	const prices = ware && match.definitions.works?.prices[ware];
	if (!ware || !prices || !player) return null;
	const name = t(`good.${ware}`);
	const preset = match.presetOf(ware);
	const stock = match.snapshot?.trade?.players[0]?.stock[ware] ?? 0;
	const set = (next: Preset | null) => void match.setPreset(ware, next);
	const choice = (isSale: boolean) =>
		button({
			label: t(isSale ? "preset.sell" : "preset.buy"),
			pressed: preset?.isSale === isSale,
			onClick: () => {
				if (preset?.isSale === isSale) return;
				set(newPreset(prices, isSale, stock, preset));
			},
		});
	return h(
		"section",
		{
			class: "azs-game-tafel azs-research-preset",
			role: "group",
			"aria-labelledby": "preset-title",
		},
		h(
			"h2",
			{ class: "title-sm", id: "preset-title" },
			icon(WARE_ICONS[ware], 28),
			t("preset.title", { name }),
		),
		h(
			"div",
			{ class: "azs-join", role: "group", "aria-label": t("preset.column") },
			choice(false),
			choice(true),
			button({
				label: t("preset.off"),
				pressed: preset === null,
				onClick: () => preset && set(null),
			}),
		),
		preset &&
			h(
				"div",
				{ class: "azs-research-two" },
				stepper({
					label: t(preset.isSale ? "preset.sellPrice" : "preset.buyPrice"),
					value: presetCoins(prices, preset),
					less: t("preset.lower"),
					more: t("preset.higher"),
					preset,
					latest: () => match.presetOf(ware),
					move: (one, by) => movedPrice(prices, one, by),
					set,
				}),
				stepper({
					label: t(preset.isSale ? "preset.sellStock" : "preset.buyStock"),
					value: preset.stock,
					less: t(preset.isSale ? "raft.less" : "preset.buyLess", {
						amount: LIMIT_STEP,
					}),
					more: t(preset.isSale ? "raft.more" : "preset.buyMore", {
						amount: LIMIT_STEP,
					}),
					preset,
					latest: () => match.presetOf(ware),
					move: (one, by) => movedLimit(one, by, player.storage),
					set,
				}),
			),
		h(
			"p",
			{ class: "body" },
			preset
				? t(preset.isSale ? "preset.sells" : "preset.buys", { name })
				: t("preset.none", { name }),
		),
	);
}

function stepper(options: {
	label: string;
	value: number;
	less: string;
	more: string;
	preset: Preset;
	/** More presses can come before the next picture: each goes on from the last one. */
	latest(): Preset | null;
	/** `null` where it cannot go on. */
	move(preset: Preset, by: 1 | -1): Preset | null;
	set(preset: Preset): void;
}): VNode {
	const step = (label: string, sign: string, by: 1 | -1) => {
		const press = () => {
			const latest = options.latest();
			const next = latest && options.move(latest, by);
			if (next) options.set(next);
		};
		return h(
			"button",
			{
				type: "button",
				class: "az-btn az-btn--secondary",
				"aria-label": label,
				"aria-disabled": options.move(options.preset, by) ? null : "true",
				onClick: press,
			},
			sign,
		);
	};
	return h(
		"div",
		{ class: "ui-pick" },
		h("span", { class: "caption azs-dim" }, options.label),
		h(
			"div",
			{ class: "ui-pick-stock" },
			step(options.less, "\u2212", -1),
			h("span", { class: "value", role: "status" }, String(options.value)),
			step(options.more, "+", 1),
		),
	);
}
