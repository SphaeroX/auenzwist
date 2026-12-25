import { t } from "../../i18n";
import type { Match } from "../match";
import { h, type VNode } from "../vdom";
import { button } from "./common";
import { nameOf } from "./squad-panel";

/** Fixed window of the match. Its `key` lets the focus follow a change. */
export function dialog(match: Match): VNode | null {
	switch (match.dialog?.type) {
		case "menu":
			return menu(match);
		case "keys":
			return keysWindow(() => match.act("cancel"));
		case "surrender":
			return question({
				title: t("surrender.title"),
				text: t("surrender.text"),
				confirm: t("surrender.confirm"),
				keep: t("surrender.keep"),
				onConfirm: () => match.surrender(),
				onKeep: () => match.act("cancel"),
			});
		case "demolish": {
			const building = match.building(match.dialog.id);
			if (!building) return null;
			return question({
				title: t("demolish.title", {
					name: t(`building.${building.kind}.name`),
				}),
				text: t(
					building.progress < 1 ? "demolish.textUnfinished" : "demolish.text",
				),
				confirm: t("demolish.confirm"),
				keep: t("demolish.keep"),
				onConfirm: () => match.demolish(),
				onKeep: () => match.act("cancel"),
			});
		}
		case "dismiss": {
			const squads = match.dialog.ids
				.map((id) => match.squad(id))
				.filter((squad) => squad !== undefined);
			return question({
				title: t("dismiss.title", { name: nameOf(squads) }),
				text: t("dismiss.text"),
				confirm: t("dismiss.confirm"),
				keep: t("demolish.keep"),
				onConfirm: () => match.dismiss(),
				onKeep: () => match.act("cancel"),
			});
		}
		default:
			return null;
	}
}

function frame(
	key: string,
	title: string,
	text: string | null,
	className: string,
	...content: (VNode | null)[]
): VNode {
	return h(
		"div",
		{ class: "azs-veil", key },
		h(
			"section",
			{
				class: `azs-menuw azs-menuw--desk ${className}`,
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "dialog-title",
			},
			h(
				"header",
				{},
				h(
					"h1",
					{
						class: "title-lg",
						id: "dialog-title",
						tabindex: -1,
						"data-autofocus": key !== "question",
					},
					title,
				),
				text && h("p", { class: "body" }, text),
			),
			...content,
		),
	);
}

function menu(match: Match): VNode {
	return frame(
		"menu",
		t("menu.title"),
		t("menu.paused"),
		"",
		button({
			label: t("menu.resume"),
			key: t("key.escape"),
			kind: "main",
			onClick: () => match.act("cancel"),
		}),
		h(
			"div",
			{ class: "azs-tempo" },
			h("span", { class: "label", id: "speed" }, t("menu.speed")),
			h(
				"div",
				{ class: "azs-join", role: "group", "aria-labelledby": "speed" },
				(["slow", "normal", "fast"] as const).map((speed) =>
					h(
						"button",
						{
							type: "button",
							class: "az-btn az-btn--secondary label",
							"aria-pressed": String(match.speed === speed),
							onClick: () => match.setSpeed(speed),
						},
						t(`menu.speed.${speed}`),
					),
				),
			),
		),
		button({
			label: t("menu.keys"),
			onClick: () => match.setDialog({ type: "keys" }),
		}),
		match.guide?.current
			? null
			: button({
					label: t("menu.guide"),
					onClick: () => {
						match.restartGuide();
						match.act("cancel");
					},
				}),
		button({
			label: t("menu.surrender"),
			onClick: () => match.setDialog({ type: "surrender" }),
		}),
	);
}

function question(options: {
	title: string;
	text: string;
	confirm: string;
	keep: string;
	onConfirm(): void;
	onKeep(): void;
}): VNode {
	return frame(
		"question",
		options.title,
		options.text,
		"",
		h(
			"div",
			{ class: "azs-menuw__row" },
			button({
				label: options.confirm,
				kind: "danger",
				onClick: options.onConfirm,
			}),
			button({
				label: options.keep,
				key: t("key.escape"),
				onClick: options.onKeep,
				extra: { "data-autofocus": true },
			}),
		),
	);
}

const MOUSE_KEYS = [
	"left",
	"drag",
	"shiftClick",
	"right",
	"middle",
	"wheel",
] as const;
const KEYBOARD_KEYS = [
	"move",
	"turn",
	"zoom",
	"arrows",
	"build",
	"building",
	"squad",
	"strength",
	"groups",
	"several",
	"views",
	"time",
	"menu",
	"escape",
] as const;

export function keysWindow(onClose: () => void): VNode {
	const list = (
		title: string,
		names: readonly (typeof MOUSE_KEYS | typeof KEYBOARD_KEYS)[number][],
	) =>
		h(
			"div",
			{},
			h("h2", { class: "title-sm" }, title),
			h(
				"dl",
				{ class: "ui-keys" },
				names.map((name) =>
					h(
						"div",
						{},
						h("dt", { class: "label" }, t(`keys.${name}`)),
						h("dd", { class: "body" }, t(`keys.${name}.does`)),
					),
				),
			),
		);
	return frame(
		"keys",
		t("keys.title"),
		null,
		"ui-keys-window",
		h(
			"div",
			{ class: "ui-keys-lists" },
			list(t("keys.mouse"), MOUSE_KEYS),
			list(t("keys.keyboard"), KEYBOARD_KEYS),
		),
		button({
			label: t("keys.close"),
			key: t("key.escape"),
			kind: "main",
			onClick: onClose,
		}),
	);
}
