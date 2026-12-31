/** Full pages around the match: start, loading and errors. */
import { t } from "../i18n";
import { KeyBindings } from "../input/bindings";
import type { SaveList } from "../saves/list";
import type { SavedMatch } from "../saves/store";
import {
	DIFFICULTIES,
	type Difficulty,
	HOUSES,
	type House,
	LAND_SIZES,
	type Land,
	STANDARD_HOUSES,
} from "../sim/protocol";
import { type FoeChoice, houseName, settled } from "./houses";
import { button, crest, icon, picture } from "./parts/common";
import { keysWindow } from "./parts/dialogs";
import { provingWindow, savesWindow, whoOf } from "./parts/saves-window";
import { settingsWindow } from "./parts/settings-window";
import { KeySettings } from "./settings";
import { h, type VNode } from "./vdom";

export const MAX_SEED = 999_999;

/** What a match is played on if nobody asks for more. */
export const SMALL_LAND: Land = { size: 128, seats: 2 };

export interface StartState {
	difficulty: Difficulty;
	seed: number;
	guide: boolean;
	/** Default `STANDARD_HOUSES`. */
	house?: House;
	foe?: FoeChoice;
	/** Default `SMALL_LAND`. */
	land?: Land;
	showsKeys: boolean;
	showsSettings?: boolean;
}

export interface StartActions {
	change(part: Partial<StartState>): void;
	play(): void;
	/** Without it the page knows nothing of saves. */
	saves?: StartSaves;
}

export interface StartSaves {
	list: SaveList;
	open(): void;
	close(): void;
	load(save: SavedMatch): void;
	loadFile(): void;
	toFile(save: SavedMatch): void;
	/** `null` keeps it. */
	ask(save: SavedMatch | null): void;
	remove(): void;
}

export function randomSeed(): number {
	return 1 + Math.floor(Math.random() * MAX_SEED);
}

/** Keeps a typed number inside the allowed range. */
export function cleanSeed(text: string): number {
	const digits = Number(text.replace(/\D/g, ""));
	return Math.min(MAX_SEED, Math.max(1, digits));
}

function backdrop(): VNode {
	return h("div", { class: "azs-stage" }, picture("scenes/start.jpg"));
}

function wordmark(): VNode {
	return h("img", {
		class: "azs-menu-mark",
		src: `${import.meta.env.BASE_URL}images/icons/wordmark.svg`,
		alt: t("app.name"),
		width: 922,
		height: 226,
	});
}

function page(...content: (VNode | null)[]): VNode[] {
	return [
		h("div", { class: "azs-desk azs-menu ui-page", key: "page" }, ...content),
	];
}

/** One field of the page: what it asks, the answers and a line about the chosen one. */
function field(
	id: string,
	label: string,
	answers: VNode[],
	hint: string | null,
	className: string,
): VNode {
	return h(
		"div",
		{ class: "ui-field" },
		h("span", { class: "label", id }, label),
		h(
			"div",
			{ class: className, role: "group", "aria-labelledby": id },
			answers,
		),
		hint !== null &&
			h("span", { class: "caption azs-dim azs-house-hint" }, hint),
	);
}

function answer(
	label: string,
	isChosen: boolean,
	onClick: () => void,
	sign: VNode | null = null,
): VNode {
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary label",
			"aria-pressed": String(isChosen),
			onClick,
		},
		sign,
		label,
	);
}

/** Both houses with their shields, and the map. Board: `DeskStartLand`. */
function sideFields(
	house: House,
	foe: FoeChoice,
	{ size }: Land,
	change: StartActions["change"],
): VNode {
	const others = HOUSES.filter((name) => name !== house);
	return h(
		"div",
		{ class: "azs-house-side" },
		field(
			"house",
			t("start.house"),
			HOUSES.map((name) =>
				answer(
					houseName(name),
					name === house,
					() => change(settled(name, foe)),
					crest(name),
				),
			),
			t("start.houseHint", { kind: t(`house.${house}.kind`) }),
			"azs-house-pick",
		),
		field(
			"foe",
			t("start.foe"),
			[...others, "drawn" as const].map((name) =>
				answer(
					t(`house.${name}`),
					name === foe,
					() => change({ foe: name }),
					crest(name),
				),
			),
			foe === "drawn"
				? t("start.foeDrawn")
				: `${t(`house.${foe}.kind`)} ${t(`house.${foe}.style`)}`,
			"azs-house-pick",
		),
		field(
			"land",
			t("start.land"),
			LAND_SIZES.map((one) =>
				answer(t(`start.land.${one}`), one === size, () =>
					change({ land: { size: one, seats: SMALL_LAND.seats } }),
				),
			),
			null,
			"azs-join",
		),
	);
}

export function startScreen(
	state: StartState,
	actions: StartActions,
	settings = new KeySettings(new KeyBindings()),
): VNode[] {
	const { change, saves } = actions;
	// The picture alone, as on the boards: two sheets one above the other only confuse.
	if (saves?.list.isOpen) return page(backdrop(), savesWindow(saves));
	const land = state.land ?? SMALL_LAND;
	const { house, foe } = settled(
		state.house ?? STANDARD_HOUSES.own,
		state.foe ?? STANDARD_HOUSES.foe,
	);
	const kindOfMatch = {
		difficulty: t(`start.difficulty.${state.difficulty}`),
		land: t(`start.land.${land.size}`),
	};
	return page(
		backdrop(),
		h(
			"main",
			{
				class: "azs-menu-start azs-menu-paper azs-house-start",
				inert: state.showsKeys || state.showsSettings === true,
			},
			h(
				"div",
				{ class: "azs-house-cols" },
				h(
					"div",
					{},
					h("h1", {}, wordmark()),
					h("p", { class: "azs-menu-claim body" }, t("start.claim")),
					h(
						"div",
						{ class: "azs-menu-gos" },
						h(
							"button",
							{
								type: "button",
								class: "az-btn azs-menu-go",
								"data-autofocus": true,
								onClick: actions.play,
							},
							crest(foe),
							h(
								"span",
								{ class: "azs-menu-go__text" },
								h("span", { class: "azs-menu-go__word" }, t("start.play")),
								h(
									"span",
									{ class: "caption" },
									foe === "drawn"
										? t("start.againstDrawn", kindOfMatch)
										: t("start.against", {
												...kindOfMatch,
												house: houseName(foe),
											}),
								),
							),
						),
						saves && resume(saves),
					),
					field(
						"difficulty",
						t("start.difficulty"),
						DIFFICULTIES.map((difficulty) =>
							answer(
								t(`start.difficulty.${difficulty}`),
								state.difficulty === difficulty,
								() => change({ difficulty }),
							),
						),
						`${t(`start.difficulty.${state.difficulty}.hint`)} ${t("start.fair")}`,
						"azs-join",
					),
					h(
						"div",
						{ class: "ui-field" },
						h("label", { class: "label", for: "seed" }, t("start.seed")),
						h(
							"div",
							{ class: "azs-row" },
							h("input", {
								id: "seed",
								class: "ui-input label",
								inputmode: "numeric",
								maxlength: 6,
								autocomplete: "off",
								value: String(state.seed),
								onChange: (event) =>
									change({
										seed: cleanSeed((event.target as HTMLInputElement).value),
									}),
							}),
							button({
								label: t("start.otherMap"),
								onClick: () => change({ seed: randomSeed() }),
							}),
						),
					),
				),
				sideFields(house, foe, land, change),
			),
			h(
				"div",
				{ class: "azs-menu-smalls" },
				h(
					"button",
					{
						type: "button",
						class: "azs-menu-small label",
						"aria-pressed": String(state.guide),
						onClick: () => change({ guide: !state.guide }),
					},
					h(
						"span",
						{ class: "azs-switch__track" },
						h("span", { class: "azs-switch__knob" }),
					),
					t("start.guide"),
				),
				saves &&
					h(
						"button",
						{
							type: "button",
							class: "azs-menu-small label",
							"data-opens": "saves",
							onClick: saves.open,
						},
						icon("menu-load", 20),
						t("start.load"),
					),
				h(
					"button",
					{
						type: "button",
						class: "azs-menu-small label",
						"data-opens": "keys",
						onClick: () => change({ showsKeys: true }),
					},
					icon("menu-learn", 20),
					t("start.keys"),
				),
				h(
					"button",
					{
						type: "button",
						class: "azs-menu-small label",
						"data-opens": "settings",
						onClick: () => change({ showsSettings: true }),
					},
					icon("settings"),
					t("settings.title"),
				),
			),
			h(
				"footer",
				{ class: "azs-menu-foot caption" },
				h("span", {}, t("start.free")),
			),
		),
		state.showsKeys
			? keysWindow(settings.keys, () => change({ showsKeys: false }))
			: null,
		state.showsSettings
			? settingsWindow(settings, () => change({ showsSettings: false }))
			: null,
	);
}

/** Board: `DeskStartResume`. */
function resume({ list, load }: StartSaves): VNode | null {
	const save = list.resumable;
	if (!save) return null;
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary azs-menu-go azs-match-resume",
			onClick: () => load(save),
		},
		crest(save.houses.own),
		h(
			"span",
			{ class: "azs-menu-go__text" },
			h("span", { class: "azs-menu-go__word" }, t("start.resume")),
			h("span", { class: "caption" }, whoOf(save)),
		),
	);
}

/** While a match is played again. Board: `DeskSavesProve`. */
export function provingScreen(onCancel: () => void): VNode[] {
	return page(backdrop(), provingWindow(onCancel));
}

export function loadingScreen(onCancel: () => void): VNode[] {
	return page(
		backdrop(),
		card(
			t("loading.title"),
			[],
			[
				h("div", { class: "ui-loading az-river", "aria-hidden": "true" }),
				h(
					"div",
					{ class: "ui-loading-foot" },
					h("p", { class: "body" }, t("loading.text")),
					button({ label: t("loading.cancel"), onClick: onCancel }),
				),
			],
		),
	);
}

export function unsupportedScreen(onRetry: () => void): VNode[] {
	return page(
		backdrop(),
		card(
			t("unsupported.title"),
			[t("unsupported.text")],
			[
				button({
					label: t("unsupported.retry"),
					kind: "main",
					onClick: onRetry,
				}),
			],
			icon("error", 40),
		),
	);
}

export function failedScreen(
	text: string,
	details: string,
	onBack: () => void,
): VNode[] {
	return page(
		backdrop(),
		card(
			t("failed.title"),
			[text],
			[
				h(
					"details",
					{ class: "caption" },
					h("summary", {}, t("failed.details")),
					details,
				),
				button({ label: t("failed.back"), kind: "main", onClick: onBack }),
			],
		),
	);
}

function card(
	title: string,
	lines: string[],
	content: VNode[],
	sign: VNode | null = null,
): VNode {
	return h(
		"main",
		{ class: "azs-menu-start azs-menu-paper", role: "status" },
		wordmark(),
		h(
			"div",
			{ class: "ui-card-head" },
			sign,
			h("h1", { class: "title-md ui-card-title" }, title),
		),
		lines.map((text) => h("p", { class: "body ui-card-text" }, text)),
		content,
	);
}
