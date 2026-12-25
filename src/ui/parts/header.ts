import { t } from "../../i18n";
import type { KeySign } from "../../input/key-names";
import { GOODS, type Good } from "../../sim/protocol";
import { formatNumber, formatTicks } from "../format";
import type { Match } from "../match";
import { moodLevel, moodReasons } from "../rules";
import { h, type VNode } from "../vdom";
import { GOOD_ICONS, icon, keySign } from "./common";

type Level = "low" | "empty" | "full" | null;

interface Item {
	icon: string;
	name: string;
	value: string;
	change?: number;
	level?: Level;
	tip: (string | VNode)[];
}

function resource(item: Item): VNode {
	const { change = 0, level = null } = item;
	const words = [t("good.label", { name: item.name, amount: item.value })];
	if (level) words.push(t(`good.state.${level}`));
	if (change !== 0) {
		words.push(
			t(change > 0 ? "good.up" : "good.down", { amount: Math.abs(change) }),
		);
	}
	return h(
		"li",
		{ class: "az-res-item", "data-state": level },
		h(
			"button",
			{ type: "button", class: "az-res-btn", "aria-label": words.join(", ") },
			icon(item.icon, 34, "az-res-icon"),
			h(
				"span",
				{ class: "az-res-text" },
				h(
					"span",
					{ class: "az-res-line" },
					h("span", { class: "value" }, item.value),
					change !== 0 && trend(change),
				),
				h(
					"span",
					{ class: "az-res-name caption" },
					h("span", {}, item.name),
					level &&
						h("span", { class: "az-res-state" }, t(`good.state.${level}`)),
				),
			),
		),
		h("div", { class: "az-res-tip caption" }, item.tip),
	);
}

function trend(change: number): VNode {
	return h(
		"span",
		{
			class: "az-res-trend caption",
			"data-dir": change > 0 ? "up" : "down",
		},
		h(
			"svg",
			{ viewBox: "0 0 12 14", "aria-hidden": "true" },
			h("path", {
				d: "M6 1 11 7H7.500V13H4.500V7H1Z",
				fill: "currentColor",
			}),
		),
		`${change > 0 ? "+" : "\u2212"}${Math.abs(change)}`,
	);
}

const paragraph = (text: string) => h("p", {}, text);

function goodItem(match: Match, good: Good): Item {
	const { player } = match;
	const amount = player?.goods[good] ?? 0;
	const change = match.income.perMinute[good];
	const storage = player?.storage ?? 0;
	const tip = [paragraph(t(`good.${good}.hint`))];
	if (good === "food") {
		tip.push(paragraph(t("good.foodUse", { amount: player?.foodUse ?? 0 })));
	}
	if (good !== "coins") {
		tip.push(paragraph(t("good.storage", { amount: storage })));
	}
	let level: Level = null;
	if (good !== "coins" && storage > 0 && amount >= storage) level = "full";
	else if (good === "food" && amount === 0) level = "empty";
	else if (good === "food" && change < 0 && amount < 20) level = "low";
	return {
		icon: GOOD_ICONS[good],
		name: t(`good.${good}`),
		value: formatNumber(amount),
		change,
		level,
		tip,
	};
}

function peopleItem(match: Match): Item {
	const {
		residents = 0,
		housing = 0,
		soldiers = 0,
		freeWorkers = 0,
	} = match.player ?? {};
	const tip = [
		paragraph(
			t("people.hint", { residents, housing, soldiers, free: freeWorkers }),
		),
	];
	if (residents >= housing) tip.push(paragraph(t("people.crowded")));
	return {
		icon: "population",
		name: t("people.name"),
		value: t("people.value", { residents, housing }),
		tip,
	};
}

function moodItem(match: Match): Item {
	const { mood = 0, moodFlags = 0 } = match.player ?? {};
	const level = moodLevel(mood);
	const reasons = moodReasons(moodFlags);
	return {
		icon: `mood-${level}`,
		name: t("mood.name"),
		value: t("mood.value", { amount: mood }),
		tip: [
			paragraph(t(`mood.${level}`)),
			...(reasons.length > 0
				? [
						h("p", { class: "label" }, t("mood.reasons")),
						h(
							"ul",
							{ class: "ui-reasons" },
							reasons.map(({ text, good }) =>
								h("li", { "data-good": String(good) }, text),
							),
						),
					]
				: []),
		],
	};
}

export function header(match: Match): VNode {
	const items = [
		...GOODS.map((good) => goodItem(match, good)),
		peopleItem(match),
		moodItem(match),
	];
	return h(
		"header",
		{ class: "azs-dhead" },
		h(
			"div",
			{ class: "az-res-wrap" },
			h(
				"ul",
				{ class: "az-res", "aria-label": t("head.goods") },
				items.map(resource),
			),
		),
		h(
			"p",
			{ class: "azs-dtime caption" },
			h("span", { class: "az-sr-only" }, t("head.time")),
			h("strong", {}, formatTicks(match.snapshot?.tick ?? 0)),
		),
		headButton(
			t(match.paused ? "head.resume" : "head.pause"),
			icon(match.paused ? "resume" : "pause"),
			match.keys.sign("togglePause"),
			() => match.act("togglePause"),
		),
		headButton(t("head.menu"), icon("menu"), match.keys.sign("openMenu"), () =>
			match.act("openMenu"),
		),
	);
}

function headButton(
	label: string,
	image: VNode,
	key: KeySign | undefined,
	onClick: () => void,
): VNode {
	return h(
		"button",
		{
			type: "button",
			class: "azs-dhead__btn label",
			"aria-keyshortcuts": key?.shortcut,
			onClick,
		},
		image,
		h("span", {}, label),
		key && keySign(key.label),
	);
}
