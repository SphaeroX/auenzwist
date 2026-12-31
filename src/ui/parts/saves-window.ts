/** Window of the saves on the start page. Boards: `DeskSaves` and those that follow. */
import { t } from "../../i18n";
import { escapeSign } from "../../input/key-names";
import type { SavedMatch } from "../../saves/store";
import { dayOf, formatTicks } from "../format";
import { houseName } from "../houses";
import type { StartSaves } from "../screens";
import { h, type VNode } from "../vdom";
import { askWindow } from "./ask-window";
import { button, crest, icon } from "./common";

const housesOf = ({ houses }: SavedMatch): string =>
	t("saves.versus", {
		own: houseName(houses.own),
		foe: houseName(houses.foe),
	});

/** "Binsenfurt gegen Sturmhut, 16:20" */
export const whoOf = (save: SavedMatch): string =>
	t("saves.who", { houses: housesOf(save), time: formatTicks(save.tick) });

export function savesWindow(actions: StartSaves): VNode {
	const { list } = actions;
	const { saves, asked, trouble } = list;
	if (asked) return deletion(asked, actions);
	return h(
		"div",
		{ class: "azs-veil", key: "saves" },
		h(
			"section",
			{
				class: "azs-menuw azs-match-saves",
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "saves-title",
			},
			h(
				"header",
				{},
				h(
					"h1",
					{
						class: "title-lg",
						id: "saves-title",
						tabindex: -1,
						"data-autofocus": true,
					},
					t("saves.title"),
				),
			),
			saves.length > 0
				? h(
						"ul",
						{ class: "azs-match-list", "aria-labelledby": "saves-title" },
						saves.map((save, i) => row(save, i === 0, actions)),
					)
				: h(
						"div",
						{ class: "azs-match-empty" },
						h("p", { class: "title-sm" }, t("saves.none")),
						h("p", { class: "body azs-dim" }, t("saves.none.text")),
					),
			trouble &&
				h(
					"p",
					{
						class: "az-note az-note--error body azs-match-note",
						role: "alert",
						// Another reason is told anew.
						key: trouble,
					},
					icon("error"),
					h("span", {}, t(`saves.trouble.${trouble}`)),
				),
			h(
				"footer",
				{},
				button({
					label: t("saves.fromFile"),
					icon: icon("menu-load"),
					onClick: actions.loadFile,
				}),
				button({
					label: t("saves.done"),
					key: escapeSign(),
					kind: saves.length > 0 ? "plain" : "main",
					onClick: actions.close,
				}),
			),
		),
	);
}

function row(save: SavedMatch, isFirst: boolean, actions: StartSaves): VNode {
	const { list, load, toFile, ask } = actions;
	const mark = list.markOf(save);
	const who = whoOf(save);
	const named = (what: string, extra = {}) => ({
		label: what,
		extra: { "aria-label": t("saves.of", { what, who }), ...extra },
	});
	return h(
		"li",
		{ class: "azs-match-save", key: save.id },
		h(
			"span",
			{ class: "azs-match-pair" },
			crest(save.houses.own),
			crest(save.houses.foe),
		),
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "name" }, housesOf(save)),
			h(
				"span",
				{ class: "caption azs-dim" },
				t("saves.about", {
					difficulty: t(`start.difficulty.${save.difficulty}`),
					land: t(`start.land.${save.land.size}`),
					...dayOf(save.at, Date.now()),
				}),
			),
		),
		h(
			"span",
			{ class: "azs-match-when" },
			h("span", { class: "value" }, formatTicks(save.tick)),
			mark && mark !== "notASave"
				? h(
						"span",
						{ class: "caption azs-match-bad" },
						icon("warning", 18),
						t(`saves.mark.${mark}`),
					)
				: h(
						"span",
						{ class: "caption azs-dim" },
						t(save.kind === "auto" ? "saves.auto" : "saves.played"),
					),
		),
		h(
			"span",
			{ class: "azs-row" },
			button({
				...named(t("saves.load")),
				kind: isFirst ? "main" : "plain",
				blocked: mark !== null,
				onClick: () => (mark === null ? load(save) : list.explain(save)),
			}),
			button({
				...named(t("saves.toFile")),
				onClick: () => toFile(save),
			}),
			button({
				...named(t("saves.delete"), { "data-deletes": save.id }),
				onClick: () => ask(save),
			}),
		),
	);
}

/** Board: `DeskSavesDelete`. */
function deletion(save: SavedMatch, { ask, remove }: StartSaves): VNode {
	return askWindow({
		key: "delete",
		title: t("saves.ask"),
		text: t("saves.ask.text", { who: whoOf(save) }),
		buttons: [
			button({ label: t("saves.delete"), kind: "danger", onClick: remove }),
			button({
				label: t("saves.ask.keep"),
				key: escapeSign(),
				onClick: () => ask(null),
				extra: { "data-autofocus": true },
			}),
		],
	});
}

export function provingWindow(onCancel: () => void): VNode {
	return h(
		"div",
		{ class: "azs-veil", key: "prove" },
		h(
			"section",
			{
				class: "azs-menuw azs-match-ask",
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "prove-title",
				"aria-describedby": "prove-text",
			},
			h(
				"h1",
				{
					class: "title-md",
					id: "prove-title",
					tabindex: -1,
					"data-autofocus": true,
				},
				t("prove.title"),
			),
			h(
				"p",
				{ class: "body azs-match-wait", id: "prove-text", role: "status" },
				icon("menu-wait", 32),
				h("span", {}, t("prove.text")),
			),
			h(
				"div",
				{ class: "azs-menuw__row" },
				button({
					label: t("loading.cancel"),
					key: escapeSign(),
					onClick: onCancel,
				}),
			),
		),
	);
}
