import { t } from "../../i18n";
import { escapeSign } from "../../input/key-names";
import { DEFAULT_CODES, KEY_IDS, type KeyId } from "../../input/keys";
import type { SoundSettings } from "../../sound/sound-settings";
import { type KeySettings, nameOfAction } from "../settings";
import { h, type VNode } from "../vdom";
import { button, icon } from "./common";

const until = (first: KeyId, after?: KeyId) =>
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
/** The words of the lowest rows open upwards, or the end of the list would cut them. */
const LOWEST = 2;

/** Fixed window "Einstellungen", the same in the match and on the start page. */
export function settingsWindow(
	settings: KeySettings,
	onClose: () => void,
): VNode {
	const { keys } = settings;
	return h(
		"div",
		{ class: "azs-veil", key: "settings" },
		h(
			"section",
			{
				class: "azs-menuw azs-set",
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
				soundFields(settings.sound),
			),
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
									ids.map((id, row) =>
										action(
											settings,
											id,
											i === groups.length - 1 && row >= ids.length - LOWEST,
										),
									),
								),
							),
						),
					),
				),
			),
			foot(settings, onClose),
		),
	);
}

/** Switch and volume of the sounds of battle. Board: `DeskSettingsSound`. */
function soundFields(sound: SoundSettings): VNode {
	const { isOn, volume } = sound;
	const amount = t("settings.volumeValue", { amount: volume });
	return h(
		"div",
		{ class: "azs-set-sound" },
		h(
			"button",
			{
				type: "button",
				class: "azs-set-switch label",
				"aria-pressed": String(isOn),
				onClick: () => sound.toggle(),
			},
			h(
				"span",
				{ class: "azs-switch__track" },
				h("span", { class: "azs-switch__knob" }),
			),
			icon(isOn ? "sound-on" : "sound-off", 24),
			t("settings.sound"),
		),
		h("input", {
			type: "range",
			min: 0,
			max: 100,
			step: 5,
			value: String(volume),
			disabled: !isOn,
			"aria-label": t("settings.volume"),
			"aria-valuetext": amount,
			onInput: ({ target }) =>
				sound.setVolume(Number((target as HTMLInputElement).value)),
		}),
	);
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
	const { keys } = settings;
	return h(
		"footer",
		{ class: "azs-set-foot" },
		h(
			"p",
			{ class: "azs-lines" },
			h("span", { class: "label", role: "status" }, statusText(settings)),
			h("span", { class: "caption azs-dim" }, t("settings.fixedKeys")),
		),
		h(
			"div",
			{ class: "azs-row" },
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
