import { t } from "../../i18n";
import {
	ALL_TROOPS,
	GATE_MODES,
	type GateMode,
	METERS_PER_TILE,
	TICKS_PER_SECOND,
	WALL_STAGES,
	type WallPiece,
	type Walls,
} from "../../sim/protocol";
import { formatSeconds } from "../format";
import type { Match } from "../match";
import { masonsText, thrownText } from "../strongholds";
import { h, type VNode } from "../vdom";
import { isGate, isPlain, menOn } from "../walls";
import { bar } from "./bar";
import { demolishButton } from "./building-panel";
import {
	button,
	closeButton,
	fact,
	icon,
	keySign,
	nameField,
	prioritySwitch,
	tool,
	value,
} from "./common";

/** File of the picture on tile and panel. `tower.jpg` is the watchtower. */
export const WALL_PICTURES = {
	palisade: "palisade",
	wall: "wall",
	palisadeGate: "palisadeGate",
	gate: "gate",
	tower: "wallTower",
	postern: "postern",
} as const;

const MODE_ICONS = {
	automatic: "wall-gate-auto",
	open: "wall-gate-open",
	shut: "wall-gate-shut",
} as const;

/** A chosen wall, gate or tower. Boards: `DeskWallSelected`, `DeskGate`, `DeskTower`. */
export function wallPanel(match: Match, chosen: WallPiece): VNode | null {
	const { walls } = match;
	if (!walls) return null;
	const { part } = chosen;
	const line = match.wallLine(chosen);
	const shown = match.nameOfPart(chosen);
	const hasModes = isGate(part) && shown !== "postern";
	const name = t(`wall.${shown}.name`);
	const left = match.wallSecondsLeft(line);
	const isLine = isPlain(part);
	const { heightMeters: height } = walls.parts[part];
	const portcullis = hasModes && left === 0 ? dropping(match, chosen) : null;
	return h(
		"div",
		{ class: "azs-game-stack" },
		notes(match, chosen, line, hasModes),
		tafel(
			name,
			portcullis,
			nameField({
				label: t("building.explain", { name }),
				picture: `buildings/${WALL_PICTURES[shown]}.jpg`,
				lines: [
					h("span", { class: "title-sm" }, name),
					h(
						"span",
						{ class: "body azs-dim" },
						t(`wall.${shown}.does`, { height }),
					),
				],
				onExplain: (x, y) => match.explainWall(shown, x, y),
			}),
			left > 0 ? construction(walls, line, left) : strength(walls, line),
			isLine &&
				fact(
					null,
					[value(line.length * METERS_PER_TILE), ` ${t("line.long")}`],
					line.length === 1
						? t("wall.piecesOne")
						: t("wall.pieces", { count: line.length }),
				),
			hasModes && left === 0 && !portcullis && modes(match, chosen),
			...(part === "tower" && left === 0 ? crew(match, walls, chosen) : []),
			h(
				"div",
				{ class: "azs-row azs-end" },
				isLine &&
					prioritySwitch({
						isOn: false,
						isBlocked: true,
						key: match.keys.sign("togglePriority"),
						onClick: () => match.act("togglePriority"),
					}),
				demolishButton(match),
				closeButton(t("deselect"), () => match.act("cancel")),
			),
		),
	);
}

/** With a portcullis the gate has a second row. Board: `DeskPortcullis`. */
function tafel(
	name: string,
	below: VNode | null,
	...parts: (VNode | false)[]
): VNode {
	return h(
		"section",
		{
			class: below ? "azs-game-tafel ui-work" : "azs-game-tafel",
			"aria-label": name,
		},
		...(below ? [h("div", { class: "ui-work-line" }, ...parts), below] : parts),
	);
}

function dropping(match: Match, gate: WallPiece): VNode | null {
	const { portcullis } = match;
	if (!portcullis) return null;
	const { block } = portcullis;
	const name = t("wall.drop");
	const text = block ?? t("wall.drop.ready");
	return h(
		"div",
		{ class: "ui-work-line" },
		modes(match, gate),
		h(
			"div",
			{ class: "azs-research-act" },
			button({
				label: name,
				icon: icon("game-fallgatter"),
				blocked: block !== null,
				onClick: () => match.dropGate(),
				extra: { "aria-label": `${name}, ${text}` },
			}),
			h(
				"span",
				{ class: `caption ${block ? "azs-research-off" : "azs-dim"}` },
				text,
			),
		),
	);
}

/** Lines above the panel: whom the portcullis met, how the gate stands, what the masons do. */
function notes(
	match: Match,
	chosen: WallPiece,
	line: readonly WallPiece[],
	hasModes: boolean,
): VNode | null {
	const { strongholds } = match.snapshot ?? {};
	const thrown = hasModes ? thrownText(match.portcullis) : null;
	const masons = strongholds ? masonsText(strongholds, line) : null;
	const list = [
		thrown && note("game-fallgatter", thrown, "good"),
		hasModes && !thrown && modeNote(chosen),
		masons && note("tools", masons),
	].filter((one) => !!one);
	return list.length > 0 ? h("div", { class: "azs-war-notes" }, ...list) : null;
}

function note(sign: string, text: string, tone?: string): VNode {
	return h(
		"p",
		{
			class: "azs-game-hint azs-war-note label",
			role: "status",
			"data-tone": tone,
		},
		icon(sign, 26),
		h("span", {}, text),
	);
}

/** The weakest piece counts: there the wall breaks first. */
function strength(walls: Walls, line: readonly WallPiece[]): VNode {
	const weakest = line.reduce((a, b) => (b.hp < a.hp ? b : a));
	const { hp } = weakest;
	const { hp: max } = walls.parts[weakest.part];
	const text = t(line.length > 1 ? "wall.weakest" : "wall.hp", { hp, max });
	return h(
		"div",
		{ class: "azs-game-fact azs-wall-hp" },
		h(
			"span",
			{ class: "azs-lines" },
			h(
				"span",
				{ class: "label", "data-stage": WALL_STAGES.indexOf(weakest.stage) },
				t(`wall.stage.${weakest.stage}`),
			),
			bar(hp / max, text),
			h("span", { class: "caption azs-dim" }, text),
		),
	);
}

function construction(
	{ parts }: Walls,
	line: readonly WallPiece[],
	left: number,
): VNode {
	const ticks = line.map(({ part, becomes }) => parts[becomes ?? part]);
	const all = ticks.reduce((sum, { buildTicks }) => sum + buildTicks, 0);
	const text = t("building.site", { time: formatSeconds(left) });
	return h(
		"div",
		{ class: "azs-game-fact" },
		icon("tools", 32),
		h(
			"span",
			{ class: "azs-lines" },
			h("span", { class: "label" }, text),
			bar(Math.max(0, 1 - (left * TICKS_PER_SECOND) / all), text),
		),
	);
}

/** What the position means, and that a gate waits for people below it. */
function modeNote({ mode, state }: WallPiece): VNode {
	const waits = mode !== state && mode !== "open";
	return note(
		MODE_ICONS[mode],
		t(waits ? "wall.mode.waits" : `wall.mode.${mode}.does`),
	);
}

function modes(match: Match, { mode }: WallPiece): VNode {
	const sign = match.keys.sign("rotatePreview");
	const button = (one: GateMode) =>
		tool({
			label: t(`wall.mode.${one}`),
			icon: icon(MODE_ICONS[one], 30),
			pressed: one === mode,
			onClick: () => match.setGate(one),
		});
	return h(
		"div",
		{
			class: "azs-wall-mode",
			role: "group",
			"aria-label": sign
				? t("wall.mode.byKey", { key: sign.label })
				: t("wall.mode"),
		},
		h("div", { class: "azs-join ui-join" }, GATE_MODES.map(button)),
		sign && keySign(sign.label),
	);
}

/** Who stands on the platform, and how far archers reach from there. */
function crew(match: Match, walls: Walls, tower: WallPiece): VNode[] {
	const { snapshot } = match;
	const { menPerPiece: max, reachMeters } = walls.rules;
	const { count, troop } = snapshot
		? menOn(walls, tower, snapshot)
		: { count: 0, troop: null };
	const kind = troop === null ? undefined : ALL_TROOPS[troop];
	const reach = match.bowMeters;
	return [
		fact(
			icon("bow", 36),
			[value(count), ` ${t("wall.crew", { max })}`],
			kind ? t(`troop.${kind}.name`) : t("wall.crew.none"),
		),
		fact(
			null,
			[value(reach + reachMeters), ` ${t("wall.range")}`],
			t("wall.range.more", { amount: reachMeters }),
		),
	];
}
