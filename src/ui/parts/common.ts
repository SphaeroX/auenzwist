import { t } from "../../i18n";
import type { KeySign } from "../../input/key-names";
import type { Dish, Good, Goods, Ware } from "../../sim/protocol";
import type { FoeChoice } from "../houses";
import { goodsList } from "../rules";
import { type Attributes, h, type VNode } from "../vdom";

export const IMAGES = `${import.meta.env.BASE_URL}images`;

export const GOOD_ICONS: Record<Good, string> = {
	wood: "wood",
	stone: "stone",
	iron: "iron",
	food: "bread",
	coins: "coin",
};

export const WARE_ICONS: Record<Ware, string> = {
	...GOOD_ICONS,
	grain: "grain",
	flour: "flour",
	flax: "flax",
	cloth: "cloth",
	tools: "tools",
	arms: "weapons",
	bread: "bread",
};

/** Kinds of food; the bread stands for all of it. */
export const DISH_ICONS: Record<Dish, string> = {
	fish: "fish",
	vegetables: "folk-vegetables",
	cheese: "cheese",
};

export function icon(name: string, size = 24, className?: string): VNode {
	return h("img", {
		class: className,
		src: `${IMAGES}/icons/${name}.svg`,
		alt: "",
		width: size,
		height: size,
	});
}

export function picture(path: string): VNode {
	return h("img", { src: `${IMAGES}/${path}`, alt: "", draggable: "false" });
}

/** `drawn` is the shield of an opponent whom the lot will choose. */
export function crest(name: FoeChoice, className = ""): VNode {
	return h("img", {
		class: `az-crest ${className}`,
		src: `${IMAGES}/icons/crest-${name}.svg`,
		alt: "",
		width: 240,
		height: 280,
	});
}

const PATHS = {
	close: "M5.500 5.500l13 13M18.500 5.500l-13 13",
	down: "M5 9l7 7 7-7",
	letter:
		"M3 5.500H21V18.500H3ZM3 5.500l9 7.500 9-7.500M3 18.500l5.500-6M21 18.500l-5.500-6",
	check: "M4.500 12.500l5 5 10-11",
	warning: "M12 3.500L21.500 20H2.500ZM12 9.500V14.500M12 17v.4",
	hammer:
		"M8 2.500L16 9.500 13.800 13 11 10.600 5 20.500 2.500 18.500 9 9 5.500 6Z",
} as const;

export function line(name: keyof typeof PATHS, small = false): VNode {
	return h(
		"svg",
		{
			class: small ? "az-icon az-icon--sm" : "az-icon",
			viewBox: "0 0 24 24",
			"aria-hidden": "true",
		},
		h("path", { d: PATHS[name] }),
	);
}

/** Points up; the styles turn it where something falls. */
export function arrow(): VNode {
	return h(
		"svg",
		{ viewBox: "0 0 12 14", "aria-hidden": "true" },
		h("path", {
			d: "M6 1 11 7H7.500V13H4.500V7H1Z",
			fill: "currentColor",
		}),
	);
}

export function warning(text: string): VNode {
	return h(
		"span",
		{ class: "caption azs-warn" },
		icon("warning", 20),
		h("span", {}, text),
	);
}

export const value = (text: string | number): VNode =>
	h("span", { class: "value" }, String(text));

/** One line of a panel: a picture, what is so, and a remark below. */
export function fact(
	image: VNode | null,
	label: (string | VNode)[],
	note?: string,
	isBad = false,
): VNode {
	return h(
		"div",
		{ class: "azs-game-fact" },
		image,
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "label" }, ...label),
			note &&
				(isBad ? warning(note) : h("span", { class: "caption azs-dim" }, note)),
		),
	);
}

export function keySign(label: string): VNode {
	return h("kbd", { class: "azs-kbd", "aria-hidden": "true" }, label);
}

export interface ButtonOptions {
	label: string;
	onClick(): void;
	icon?: VNode;
	/** Key that does the same; without one there is no sign. */
	key?: KeySign | undefined;
	/** Main buttons are blue, dangerous ones red, all others parchment. */
	kind?: "main" | "danger" | "plain";
	pressed?: boolean;
	expanded?: boolean;
	/** The button stays reachable and tells the reason. */
	blocked?: boolean;
	className?: string;
	extra?: Attributes;
}

export function button(options: ButtonOptions): VNode {
	const { kind = "plain" } = options;
	const classes = ["az-btn", "azs-dbtn", "label"];
	if (kind === "plain") classes.push("az-btn--secondary");
	if (kind === "danger") classes.push("az-btn--danger");
	if (options.className) classes.push(options.className);
	return h(
		"button",
		{
			type: "button",
			class: classes.join(" "),
			"aria-pressed": state(options.pressed),
			"aria-expanded": state(options.expanded),
			"aria-disabled": options.blocked ? "true" : null,
			"aria-keyshortcuts": options.key?.shortcut,
			onClick: options.onClick,
			...options.extra,
		},
		options.icon,
		h("span", {}, options.label),
		options.key && keySign(options.key.label),
	);
}

/** Icon above the word, as on the squad panel. */
export function tool(options: ButtonOptions): VNode {
	return button({
		...options,
		className: `azs-game-tool ${options.className ?? ""}`,
	});
}

function state(on: boolean | undefined): string | null {
	return on === undefined ? null : String(on);
}

/** Cross of something that Escape closes too, unless told otherwise. */
export function closeButton(
	label: string,
	onClick: () => void,
	byEscape = true,
): VNode {
	return h(
		"button",
		{
			type: "button",
			class: "az-close",
			"aria-label": label,
			"aria-keyshortcuts": byEscape ? "Escape" : null,
			onClick,
		},
		line("close"),
	);
}

/** Name and picture on a panel; a click explains them. */
export function nameField(options: {
	label: string;
	picture: string;
	className?: string;
	lines: (VNode | string | false | null)[];
	/** Middle of the upper edge of the field on the screen. */
	onExplain(x: number, y: number): void;
}): VNode {
	return h(
		"button",
		{
			type: "button",
			class: "azs-game-name",
			"aria-label": options.label,
			onClick: (event) => {
				const field = event.currentTarget as HTMLElement;
				const { left, top, width } = field.getBoundingClientRect();
				options.onExplain(left + width / 2, top);
			},
		},
		h(
			"span",
			{ class: `azs-game-bild ${options.className ?? ""}` },
			picture(options.picture),
		),
		h("span", { class: "azs-lines" }, ...options.lines),
		icon("info", 20),
	);
}

/** Switch that lets a building have workers first. Where nobody works it says so. */
export function prioritySwitch(options: {
	isOn: boolean;
	isBlocked: boolean;
	key: KeySign | undefined;
	onClick(): void;
}): VNode {
	const control = h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary azs-game-switch label",
			"aria-pressed": String(options.isOn),
			"aria-disabled": options.isBlocked ? "true" : null,
			"aria-keyshortcuts": options.key?.shortcut,
			onClick: options.onClick,
		},
		h(
			"span",
			{ class: "azs-switch__track" },
			h("span", { class: "azs-switch__knob" }),
		),
		h("span", {}, t("building.priority")),
		options.key && keySign(options.key.label),
	);
	return withTip(
		control,
		t("building.priority"),
		t(options.isBlocked ? "building.noWork" : "building.priorityHint"),
	);
}

/** Explanation above a control, for mouse and keyboard focus. */
export function withTip(control: VNode, title: string, ...lines: string[]) {
	return h(
		"span",
		{ class: "az-tooltip-host" },
		control,
		h(
			"span",
			{ class: "az-tooltip caption", role: "tooltip" },
			h("span", { class: "az-tooltip__title label" }, title),
			lines.map((text) => h("span", { class: "ui-tip-line" }, text)),
		),
	);
}

/** Amounts with pictures; the words are for screen readers. Marks what `have` lacks. */
export function price(cost: Goods, size = 18, have?: Goods): VNode {
	return h(
		"span",
		{ class: "ui-price" },
		goodsList(cost).map(({ good, amount }) =>
			h(
				"span",
				{ "data-missing": have && have[good] < amount ? "true" : null },
				String(amount),
				icon(GOOD_ICONS[good], size),
				h("span", { class: "az-sr-only" }, ` ${t(`good.${good}`)} `),
			),
		),
	);
}
