import { t } from "../../i18n";
import type { KeySign } from "../../input/key-names";
import { DISHES, GOODS, type Good, HUMAN } from "../../sim/protocol";
import { moodView } from "../folk";
import { formatNumber, formatTicks } from "../format";
import type { Match } from "../match";
import { moodLevel, moodReasons } from "../rules";
import { goodsView } from "../trade";
import { h, type VNode } from "../vdom";
import { arrow, DISH_ICONS, GOOD_ICONS, icon, keySign } from "./common";

type Level = "low" | "empty" | "full" | null;

interface Item {
	icon: string;
	name: string;
	value: string;
	change?: number;
	level?: Level;
	tip: (string | VNode)[];
	/** The entry opens a window instead of only telling something. */
	opens?: { label: string; isOpen: boolean; onClick(): void };
}

function resource(item: Item): VNode {
	const { change = 0, level = null, opens } = item;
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
			{
				type: "button",
				class: "az-res-btn",
				"aria-label": opens?.label ?? words.join(", "),
				"aria-expanded": opens && String(opens.isOpen),
				"data-opens": opens && "mood",
				onClick: opens?.onClick,
			},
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
		// The open window says the same and lies in the same place.
		!opens?.isOpen && h("div", { class: "az-res-tip caption" }, item.tip),
	);
}

function trend(change: number): VNode {
	return h(
		"span",
		{
			class: "az-res-trend caption",
			"data-dir": change > 0 ? "up" : "down",
		},
		arrow(),
		`${change > 0 ? "+" : "\u2212"}${Math.abs(change)}`,
	);
}

const paragraph = (text: string) => h("p", {}, text);

function goodItem(match: Match, good: Good): Item {
	const { player } = match;
	const amount = player?.goods[good] ?? 0;
	const change = match.income.perMinute[good];
	const storage = player?.storage ?? 0;
	const tip: (string | VNode)[] = [];
	if (good === "food") {
		tip.push(
			larder(match) ?? "",
			paragraph(t("good.foodUse", { amount: player?.foodUse ?? 0 })),
		);
	}
	tip.push(paragraph(t(`good.${good}.hint`)));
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

/** What of the food is which dish. */
function larder({ snapshot }: Match): VNode | null {
	const folk = snapshot?.folk?.players[HUMAN];
	if (!folk) return null;
	const bread = snapshot?.trade?.players[HUMAN]?.stock.bread;
	const row = (name: string, amount: number, sign?: VNode) =>
		h(
			"li",
			{},
			sign ?? h("span"),
			h("span", {}, name),
			h("b", {}, formatNumber(amount)),
		);
	return h(
		"ul",
		{ class: "ui-larder" },
		...DISHES.map((dish) =>
			row(t(`dish.${dish}`), folk.larder[dish], icon(DISH_ICONS[dish], 22)),
		),
		bread !== undefined &&
			row(t("good.bread"), bread, icon(GOOD_ICONS.food, 22)),
		row(t("dish.castle"), Math.max(0, folk.castleStock - (bread ?? 0))),
	);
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
	const missing = match.snapshot?.folk?.players[HUMAN]?.missingWorkers ?? 0;
	if (missing > 0) {
		const text =
			missing === 1
				? t("people.missingOne")
				: t("people.missing", { amount: missing });
		tip.push(h("p", { class: "azs-warn" }, icon("warning", 20), text));
	}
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
	const view = match.snapshot && moodView(match.snapshot, match.definitions);
	// The same reasons as in the window; only without them the coarse flags have to do.
	const reasons = view
		? [...view.rows, ...(view.rest ? [view.rest] : [])].map(
				({ text, amount }) => ({ text, good: amount > 0 }),
			)
		: moodReasons(moodFlags);
	return {
		icon: `mood-${level}`,
		name: t("mood.name"),
		value: t("mood.value", { amount: mood }),
		...(match.snapshot?.folk && {
			opens: {
				label: t("mood.label", { amount: mood }),
				isOpen: match.overlay === "mood",
				onClick: () => match.toggleOverlay("mood"),
			},
		}),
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
		goodsButton(match),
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

/** One button for all wares of the chains; a sign tells that something is missing. */
function goodsButton(match: Match): VNode | null {
	const view = goodsView(match.snapshot);
	if (!view) return null;
	const { stalled } = view;
	const chain = stalled && t(`chain.${stalled.id}`);
	return h(
		"button",
		{
			type: "button",
			class: "azs-dhead__btn ui-head-goods label",
			"aria-expanded": String(match.overlay === "goods"),
			"aria-label": chain ? t("goods.stalled", { chain }) : t("goods.title"),
			"data-opens": "goods",
			onClick: () => match.toggleOverlay("goods"),
		},
		icon("trade-goods", 30),
		stalled && icon("warning", 20, "ui-head-sign"),
		h("span", {}, t("goods.title")),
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
