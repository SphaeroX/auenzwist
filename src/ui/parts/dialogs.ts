import { t } from "../../i18n";
import type { KeyBindings } from "../../input/bindings";
import { escapeSign } from "../../input/key-names";
import type { KeyId } from "../../input/keys";
import { GOODS, type Goods } from "../../sim/protocol";
import type { Match } from "../match";
import { goodsInWords, refundOf } from "../rules";
import { KeySettings } from "../settings";
import { withShares } from "../trade-rights";
import { h, type VNode } from "../vdom";
import { isPlain, wallRefund } from "../walls";
import { askWindow } from "./ask-window";
import { button } from "./common";
import { settingsWindow } from "./settings-window";
import { nameOf } from "./squad-panel";

/** Fixed window of the match. Its `key` lets the focus follow a change. */
export function dialog(
	match: Match,
	settings = new KeySettings(match.keys),
): VNode | null {
	switch (match.dialog?.type) {
		case "menu":
			return menu(match);
		case "keys":
			return keysWindow(match.keys, () => match.act("cancel"));
		case "settings":
			return settingsWindow(settings, () => match.act("cancel"));
		case "surrender":
			return question({
				title: t("surrender.title"),
				text: t("surrender.text", { house: match.foeName }),
				confirm: t("surrender.confirm"),
				keep: t("surrender.keep"),
				onConfirm: () => match.surrender(),
				onKeep: () => match.act("cancel"),
			});
		case "leave":
			return leaving(match, match.dialog.isUnsaved === true);
		case "demolish":
			return demolition(match, match.dialog.id);
		case "dismiss": {
			const squads = match.dialog.ids
				.map((id) => match.squad(id))
				.filter((squad) => squad !== undefined);
			return question({
				title: t("dismiss.title", { name: nameOf(squads) }),
				text: t("dismiss.text"),
				confirm: t("dismiss.confirm"),
				keep: t("dismiss.keep"),
				onConfirm: () => match.dismiss(),
				onKeep: () => match.act("cancel"),
			});
		}
		default:
			return null;
	}
}

/** Names what will be missing and what comes back. Board: `DeskWayDemolish`. */
function demolition(match: Match, id: number): VNode | null {
	const building = match.building(id);
	const stretch = match.stretch(id);
	const piece = match.wallPiece(id);
	let name: string;
	let text: string;
	let back: Goods;
	let paidWith: number[];
	if (building && building.kind !== "castle") {
		const { kind, progress } = building;
		const { cost, housing, storage } = match.definition(kind);
		const isFinished = progress >= 1;
		name = t(`building.${kind}.name`);
		text = isFinished
			? t(`demolish.${kind}`, { housing, storage })
			: t("demolish.unfinished");
		back = refundOf(cost, isFinished);
		paidWith = [id];
	} else if (stretch) {
		const isFinished = match.secondsLeft(stretch) === 0;
		const price = match.linePrice(stretch.line);
		if (!price) return null;
		const cost = { ...price };
		for (const good of GOODS) cost[good] *= stretch.tiles.length;
		name = t(`line.${stretch.line}.name`);
		text = isFinished
			? t(`line.${stretch.line}.gone`)
			: t("demolish.unfinished");
		back = refundOf(cost, isFinished);
		paidWith = [id];
	} else if (piece && match.walls) {
		const line = match.wallLine(piece);
		const isFinished = line.some(({ isUp }) => isUp);
		const what = isPlain(piece.part) ? "wall.gone" : "wall.gap";
		const { bastions } = match.snapshot ?? {};
		const shown = match.nameOfPart(piece);
		name = t(`wall.${shown === "postern" ? piece.part : shown}.name`);
		text = t(isFinished ? what : "demolish.unfinished");
		back = wallRefund(match.walls, line, bastions);
		paidWith = line.map((one) => one.id);
	} else return null;
	const rights = match.snapshot?.tradeRights;
	const goods = goodsInWords(withShares(back, paidWith, rights));
	return question({
		title: t("demolish.title", { name }),
		text: goods ? `${text} ${t("demolish.back", { goods })}` : text,
		confirm: t("demolish.confirm", { name }),
		keep: t("demolish.keep", { name }),
		className:
			stretch?.line === "moat"
				? "azs-line-ask azs-line-ask--wide"
				: "azs-line-ask",
		onConfirm: () => match.demolish(),
		onKeep: () => match.act("cancel"),
	});
}

function frame(
	key: string,
	title: string,
	text: VNode | string | null,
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
				typeof text === "string" ? h("p", { class: "body" }, text) : text,
			),
			...content,
		),
	);
}

function menuText({ saving }: Match): string {
	if (saving?.hasFailed) return t("saves.noStore");
	return t(saving?.isSaved ? "menu.saved" : "menu.paused");
}

/** Board: `DeskMenuSave`. */
function menu(match: Match): VNode {
	const { saving } = match;
	const surrender = button({
		label: t("menu.surrender"),
		onClick: () => match.setDialog({ type: "surrender" }),
	});
	return frame(
		"menu",
		t("menu.title"),
		h("p", { class: "body", role: "status" }, menuText(match)),
		"",
		button({
			label: t("menu.resume"),
			key: escapeSign(),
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
		saving &&
			button({ label: t("menu.save"), onClick: () => void saving.save() }),
		saving?.hasFailed
			? button({
					label: t("saves.toFile"),
					onClick: () => void saving.toFile(),
				})
			: null,
		h(
			"div",
			{ class: "azs-menuw__row" },
			button({
				label: t("menu.keys"),
				onClick: () => match.setDialog({ type: "keys" }),
				extra: { "data-opens": "keys" },
			}),
			button({
				label: t("settings.title"),
				onClick: () => match.setDialog({ type: "settings" }),
				extra: { "data-opens": "settings" },
			}),
		),
		match.guide?.current
			? null
			: button({
					label: t("menu.guide"),
					onClick: () => {
						match.restartGuide();
						match.act("cancel");
					},
				}),
		saving
			? h(
					"div",
					{ class: "azs-match-leave" },
					h(
						"div",
						{ class: "azs-menuw__row" },
						button({
							label: t("menu.leave"),
							onClick: () => match.setDialog({ type: "leave" }),
							extra: { "data-opens": "leave" },
						}),
						surrender,
					),
				)
			: surrender,
	);
}

/** Boards: `DeskLeave`, `DeskLeaveUnsaved`. */
function leaving(match: Match, isUnsaved: boolean): VNode {
	const { saving } = match;
	const stay = button({
		label: t("surrender.keep"),
		key: escapeSign(),
		onClick: () => match.act("cancel"),
	});
	const focused = { "data-autofocus": true };
	return isUnsaved
		? askWindow({
				key: "unsaved",
				title: t("leave.title"),
				text: t("leave.unsaved"),
				isWide: true,
				buttons: [
					button({
						label: t("saves.toFile"),
						kind: "main",
						onClick: () => void saving?.toFile(),
						extra: focused,
					}),
					button({
						label: t("leave.anyway"),
						kind: "danger",
						onClick: () => saving?.quit(),
					}),
					stay,
				],
			})
		: askWindow({
				key: "leave",
				title: t("leave.title"),
				text: t("leave.text"),
				buttons: [
					button({
						label: t("leave.confirm"),
						kind: "main",
						onClick: () => void saving?.leave(),
						extra: focused,
					}),
					stay,
				],
			});
}

function question(options: {
	title: string;
	text: string;
	confirm: string;
	keep: string;
	className?: string;
	onConfirm(): void;
	onKeep(): void;
}): VNode {
	return frame(
		"question",
		options.title,
		options.text,
		options.className ?? "",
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
				key: escapeSign(),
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
/** Rows of the keyboard: fixed keys with a text of their own, all others by their action. */
const KEYBOARD_KEYS: readonly (
	| { name: "arrows" | "escape" }
	| { name: KeyboardRow; ids: readonly KeyId[] }
)[] = [
	{ name: "move", ids: ["panUp", "panLeft", "panDown", "panRight"] },
	{ name: "turn", ids: ["turnLeft", "turnRight"] },
	{ name: "zoom", ids: ["closer", "farther"] },
	{ name: "arrows" },
	{ name: "build", ids: ["openBuild", "rotatePreview"] },
	{ name: "building", ids: ["togglePriority", "askDemolish"] },
	{ name: "squad", ids: ["nextFormation", "toggleHold", "retreat"] },
	{ name: "strength", ids: ["toggleRefill", "merge", "askDismiss"] },
	{ name: "groups", ids: ["group1", "group2", "group3"] },
	{ name: "several", ids: ["toggleSeveral"] },
	{
		name: "views",
		ids: ["showCastle", "toggleMap", "toggleLetter", "explain"],
	},
	{ name: "time", ids: ["togglePause", "slower", "faster"] },
	{ name: "menu", ids: ["openMenu"] },
	{ name: "escape" },
];
type KeyboardRow =
	| "move"
	| "turn"
	| "zoom"
	| "build"
	| "building"
	| "squad"
	| "strength"
	| "groups"
	| "several"
	| "views"
	| "time"
	| "menu";

export function keysWindow(keys: KeyBindings, onClose: () => void): VNode {
	const row = (sign: string, text: string) =>
		h(
			"div",
			{},
			h("dt", { class: "label" }, sign),
			h("dd", { class: "body" }, text),
		);
	const list = (title: string, rows: (VNode | null)[]) =>
		h(
			"div",
			{},
			h("h2", { class: "title-sm" }, title),
			h("dl", { class: "ui-keys" }, rows),
		);
	const ofActions = (name: KeyboardRow, ids: readonly KeyId[]) => {
		const labels = ids.map((id) => keys.sign(id)?.label);
		if (labels.every((label) => label === undefined)) return null;
		const isShort = name === "move" && labels.every((l) => l?.length === 1);
		return row(
			labels.map((l) => l ?? t("key.none")).join(isShort ? " " : ", "),
			t(`keys.${name}.does`),
		);
	};
	return frame(
		"keys",
		t("keys.title"),
		null,
		"ui-keys-window",
		h(
			"div",
			{ class: "ui-keys-lists" },
			list(
				t("keys.mouse"),
				MOUSE_KEYS.map((name) =>
					row(t(`keys.${name}`), t(`keys.${name}.does`)),
				),
			),
			list(
				t("keys.keyboard"),
				KEYBOARD_KEYS.map((entry) =>
					"ids" in entry
						? ofActions(entry.name, entry.ids)
						: row(t(`keys.${entry.name}`), t(`keys.${entry.name}.does`)),
				),
			),
		),
		button({
			label: t("keys.close"),
			key: escapeSign(),
			kind: "main",
			onClick: onClose,
		}),
	);
}
