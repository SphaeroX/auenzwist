import { t } from "../../i18n";
import { escapeSign } from "../../input/key-names";
import {
	DEFAULT_CODES,
	KEY_IDS,
	type KeyId,
	RESEARCH_KEY_IDS,
} from "../../input/keys";
import { GRAPHICS_CHOICES, type GraphicsSettings } from "../graphics-settings";
import { type KeySettings, nameOfAction, TABS, type Tab } from "../settings";
import { h, type VNode } from "../vdom";
import { button, icon } from "./common";

type FixedId = (typeof KEY_IDS)[number];
const until = (first: FixedId, after?: FixedId): readonly KeyId[] =>
	KEY_IDS.slice(
		KEY_IDS.indexOf(first),
		after === undefined ? undefined : KEY_IDS.indexOf(after),
	);
const COLUMNS = [
	[{ name: "map", ids: until("panUp", "openBuild") }],
	[
		{ name: "build", ids: until("openBuild", "togglePause") },
		{ name: "match", ids: until("togglePause", "nextFormation") },
	],
	[
		{ name: "squad", ids: until("nextFormation", "group1") },
		{ name: "groups", ids: until("group1") },
	],
] as const;
/**
 * The rows of a group. The key of the research, where there is one, stands below the overview map:
 * no other column has room for another row at 1280 x 720.
 */
const rowsOf = (
	name: string,
	ids: readonly KeyId[],
	offered: readonly KeyId[],
): readonly KeyId[] =>
	name === "map"
		? [...ids, ...RESEARCH_KEY_IDS.filter((id) => offered.includes(id))]
		: ids;
/** The words of the lowest rows open upwards, or the end of the list would cut them. */
const LOWEST = 2;

/**
 * Fixed window "Einstellungen", the same in the match and on the start page. All areas stay in
 * the tree, those of the other tabs are hidden.
 */
export function settingsWindow(
	settings: KeySettings,
	onClose: () => void,
): VNode {
	const { sound, graphics } = settings;
	return h(
		"div",
		{ class: "azs-veil", key: "settings" },
		h(
			"section",
			{
				class: "azs-menuw azs-set azs-match-set",
				role: "dialog",
				"aria-modal": "true",
				"aria-labelledby": "set-title",
			},
			h(
				"header",
				{ class: "azs-set-head" },
				h(
					"h1",
					{
						class: "title-lg",
						id: "set-title",
						tabindex: -1,
						"data-autofocus": true,
					},
					t("settings.title"),
				),
				tabList(settings),
			),
			area(settings, "keys", "azs-match-keys", keyFields(settings)),
			area(settings, "sound", "azs-match-area", [
				soundFields("battle", {
					isOn: sound.isOn,
					volume: sound.volume,
					toggle: () => sound.toggle(),
					setVolume: (volume) => sound.setVolume(volume),
				}),
				soundFields("music", {
					isOn: sound.isMusicOn,
					volume: sound.musicVolume,
					toggle: () => sound.toggleMusic(),
					setVolume: (volume) => sound.setMusicVolume(volume),
				}),
			]),
			area(settings, "graphics", "azs-match-area", graphicsFields(graphics)),
			foot(settings, onClose),
		),
	);
}

const tabId = (tab: Tab) => `set-tab-${tab}`;
const areaId = (tab: Tab) => `set-area-${tab}`;

/**
 * Buttons that are a single stop for Tab: the arrow keys choose the one beside, round and round.
 * The focus goes along.
 */
function walk<T>(
	event: Event,
	keys: { back: readonly string[]; on: readonly string[] },
	all: readonly T[],
	chosen: T,
	choose: (next: T) => void,
	idOf: (one: T) => string,
): void {
	const { key, ctrlKey, altKey, metaKey, currentTarget } =
		event as KeyboardEvent;
	const step = Number(keys.on.includes(key)) - Number(keys.back.includes(key));
	// With these keys the browser is meant.
	if (step === 0 || ctrlKey || altKey || metaKey) return;
	event.preventDefault();
	const next = all.at((all.indexOf(chosen) + step) % all.length) as T;
	choose(next);
	const list = currentTarget as HTMLElement;
	list.querySelector<HTMLElement>(`#${idOf(next)}`)?.focus();
}

function tabList(settings: KeySettings): VNode {
	return h(
		"div",
		{
			class: "azs-match-tabs",
			role: "tablist",
			"aria-label": t("settings.tabs"),
			onKeydown: (event) =>
				walk(
					event,
					{ back: ["ArrowLeft"], on: ["ArrowRight"] },
					TABS,
					settings.tab,
					(tab) => settings.chooseTab(tab),
					tabId,
				),
		},
		TABS.map((tab) => {
			const isChosen = tab === settings.tab;
			return h(
				"button",
				{
					type: "button",
					class: "label",
					role: "tab",
					id: tabId(tab),
					"aria-controls": areaId(tab),
					"aria-selected": String(isChosen),
					tabindex: isChosen ? 0 : -1,
					onClick: () => settings.chooseTab(tab),
				},
				t(`settings.tab.${tab}`),
			);
		}),
	);
}

function area(
	settings: KeySettings,
	tab: Tab,
	className: string,
	content: VNode[],
): VNode {
	return h(
		"div",
		{
			class: className,
			role: "tabpanel",
			id: areaId(tab),
			"aria-labelledby": tabId(tab),
			hidden: tab !== settings.tab,
		},
		content,
	);
}

/** Board: `DeskSettingsTabs`. */
function keyFields(settings: KeySettings): VNode[] {
	const { keys } = settings;
	return [
		h(
			"div",
			{ class: "azs-set-bar" },
			h(
				"div",
				{},
				h("h2", { class: "title-sm" }, t("settings.keys")),
				h(
					"p",
					{ class: "body azs-dim" },
					t(keys.off ? "settings.hintOff" : "settings.hint"),
				),
			),
			h(
				"div",
				{ class: "azs-set-off" },
				h(
					"button",
					{
						type: "button",
						class: "azs-set-switch label",
						role: "switch",
						"aria-checked": String(keys.off),
						"aria-describedby": "off-why",
						onClick: () => settings.toggleOff(),
					},
					h(
						"span",
						{ class: "azs-switch__track" },
						h("span", { class: "azs-switch__knob" }),
					),
					t("settings.off"),
				),
				h(
					"p",
					{ class: "caption azs-dim", id: "off-why" },
					t("settings.offWhy"),
				),
			),
		),
		h(
			"div",
			{
				class: "azs-set-cols",
				role: "region",
				"aria-label": t("settings.keys"),
			},
			COLUMNS.map((groups) =>
				h(
					"div",
					{},
					groups.map(({ name, ids }, i) =>
						h(
							"section",
							{ class: "azs-set-group", "aria-labelledby": `set-${name}` },
							h(
								"h3",
								{ class: "title-sm", id: `set-${name}` },
								t(`settings.group.${name}`),
							),
							name === "groups" &&
								!keys.off &&
								h("p", { class: "caption azs-dim" }, t("settings.groupHint")),
							h(
								"ul",
								{},
								rowsOf(name, ids, keys.ids).map((id, row, rows) =>
									action(
										settings,
										id,
										i === groups.length - 1 && row >= rows.length - LOWEST,
									),
								),
							),
						),
					),
				),
			),
		),
	];
}

/** Switch and volume of one kind of sound. Board: `DeskSettingsTone`. */
function soundFields(
	kind: "battle" | "music",
	{
		isOn,
		volume,
		toggle,
		setVolume,
	}: {
		isOn: boolean;
		volume: number;
		toggle(): void;
		setVolume(volume: number): void;
	},
): VNode {
	const id = `set-${kind}-volume`;
	const name = t(`settings.${kind}.volume`);
	return h(
		"section",
		{ class: "azs-match-sound" },
		h(
			"button",
			{
				type: "button",
				class: "azs-set-switch label",
				"aria-pressed": String(isOn),
				onClick: toggle,
			},
			h(
				"span",
				{ class: "azs-switch__track" },
				h("span", { class: "azs-switch__knob" }),
			),
			icon(isOn ? "sound-on" : "sound-off", 24),
			t(`settings.${kind}`),
		),
		h("p", { class: "body azs-dim" }, t(`settings.${kind}.about`)),
		h(
			"div",
			{ class: isOn ? "az-slider" : "az-slider az-slider--disabled" },
			h("label", { class: "az-slider__label label", for: id }, name),
			h(
				"output",
				{ class: "az-slider__value value", for: id },
				t("settings.volumeShort", { amount: volume }),
			),
			h(
				"span",
				{ class: "az-slider__rail", style: `--az-pos: ${volume}` },
				h(
					"span",
					{ class: "az-river", "aria-hidden": "true" },
					h("span", { class: "az-river__current" }),
				),
				h("input", {
					class: "az-slider__input",
					id,
					type: "range",
					min: 0,
					max: 100,
					step: 5,
					value: String(volume),
					disabled: !isOn,
					"aria-label": name,
					"aria-valuetext": t("settings.volumeValue", { amount: volume }),
					onInput: ({ target }) =>
						setVolume(Number((target as HTMLInputElement).value)),
				}),
			),
		),
	);
}

/** Board: `DeskSettingsGraphics`. */
function graphicsFields(graphics: GraphicsSettings): VNode[] {
	const idOf = (quality: string) => `set-graphics-${quality}`;
	return [
		h("h2", { class: "title-sm", id: "set-graphics" }, t("settings.graphics")),
		h(
			"div",
			{
				class: "azs-match-levels",
				role: "radiogroup",
				"aria-labelledby": "set-graphics",
				onKeydown: (event) =>
					walk(
						event,
						{
							back: ["ArrowLeft", "ArrowUp"],
							on: ["ArrowRight", "ArrowDown"],
						},
						GRAPHICS_CHOICES,
						graphics.quality,
						(quality) => graphics.choose(quality),
						idOf,
					),
			},
			GRAPHICS_CHOICES.map((quality) => {
				const isChosen = quality === graphics.quality;
				return h(
					"button",
					{
						type: "button",
						class: "az-btn az-btn--secondary",
						role: "radio",
						id: idOf(quality),
						"aria-checked": String(isChosen),
						tabindex: isChosen ? 0 : -1,
						onClick: () => graphics.choose(quality),
					},
					h("span", { class: "azs-match-dot", "aria-hidden": "true" }),
					h(
						"span",
						{ class: "azs-lines" },
						h("span", { class: "label" }, t(`settings.graphics.${quality}`)),
						h(
							"span",
							{ class: "body azs-dim" },
							t(`settings.graphics.${quality}.about`),
						),
					),
				);
			}),
		),
	];
}

function action(settings: KeySettings, id: KeyId, isLowest: boolean): VNode {
	const { keys, listening, trouble } = settings;
	const name = nameOfAction(id);
	const code = keys.codeOf(id);
	const label = code ? settings.labelOf(code) : null;
	const isListening = listening === id;
	const problem = trouble?.id === id ? trouble : null;
	const standard = settings.labelOf(DEFAULT_CODES[id]);
	const isChanged = keys.isChanged(id);
	const hasTip = isListening || problem !== null;
	const sign =
		isListening && problem
			? problem.label
			: isListening
				? t("settings.press")
				: (label ?? t("key.none"));
	return h(
		"li",
		{
			class: hasTip ? "azs-set-row az-tooltip-host az-is-open" : "azs-set-row",
			"data-listening": isListening,
		},
		h(
			"button",
			{
				type: "button",
				class: "azs-set-btn",
				"aria-pressed": isListening ? "true" : null,
				"aria-disabled": keys.off ? "true" : null,
				"aria-label": label
					? t("settings.row", { name, key: label })
					: t("settings.rowNone", { name }),
				onClick: () => settings.listen(id),
			},
			h(
				"span",
				{ class: "azs-lines" },
				h("span", { class: "azs-set-name" }, name),
				isChanged &&
					h(
						"span",
						{ class: "caption azs-dim" },
						t("settings.standard", { key: standard }),
					),
			),
			h(
				"span",
				{
					class: "azs-set-cap label",
					"data-bad": isListening && problem !== null,
				},
				sign,
			),
		),
		hasTip && tip(problem?.text ?? null, name, isLowest),
		isChanged &&
			!keys.off &&
			h(
				"button",
				{
					type: "button",
					class: "az-close",
					"aria-label": t("settings.reset", { name, key: standard }),
					onClick: (event) => {
						// This button goes away, the row stays.
						const { parentElement } = event.currentTarget as HTMLElement;
						parentElement?.querySelector("button")?.focus();
						settings.reset(id);
					},
				},
				icon("menu-reload", 22),
			),
	);
}

function tip(problem: string | null, name: string, isLowest: boolean): VNode {
	const classes = ["az-tooltip", "azs-set-tip"];
	if (!isLowest) classes.push("az-tooltip--below");
	if (problem) classes.push("az-tooltip--error");
	return h(
		"span",
		{
			// A new element, so that a screen reader reads the changed role.
			key: problem ? "problem" : "hint",
			class: classes.join(" "),
			role: problem ? "alert" : "status",
		},
		problem
			? h(
					"span",
					{ class: "az-tooltip__reason body" },
					icon("error"),
					h("span", {}, problem),
				)
			: h("span", { class: "body" }, t("settings.listening", { name })),
	);
}

function statusText({ keys }: KeySettings): string {
	if (keys.off) return t("settings.status.off");
	if (keys.canUndo) return t("settings.status.reset");
	if (keys.changes === 0) return t("settings.status.standard");
	return keys.changes === 1
		? t("settings.status.one")
		: t("settings.status.many", { count: keys.changes });
}

function foot(settings: KeySettings, onClose: () => void): VNode {
	const { keys, tab } = settings;
	const isForKeys = tab === "keys";
	return h(
		"footer",
		{ class: "azs-set-foot" },
		isForKeys
			? h(
					"p",
					{ class: "azs-lines", key: "keys" },
					h("span", { class: "label", role: "status" }, statusText(settings)),
					h("span", { class: "caption azs-dim" }, t("settings.fixedKeys")),
				)
			: h(
					"p",
					{ class: "body azs-dim", key: tab },
					tab === "graphics" && t("settings.graphics.next"),
				),
		h(
			"div",
			{ class: "azs-row" },
			isForKeys &&
				button({
					label: t(keys.canUndo ? "settings.undo" : "settings.resetAll"),
					blocked: keys.off || (keys.changes === 0 && !keys.canUndo),
					onClick: () => settings.resetAll(),
				}),
			button({
				label: t("settings.done"),
				key: escapeSign(),
				kind: "main",
				className: "azs-set-done",
				onClick: onClose,
			}),
		),
	);
}
