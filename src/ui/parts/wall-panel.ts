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
import { type HoardedLine, hoardingsOn, timesOf } from "../bastions";
import { formatSeconds } from "../format";
import type { Match } from "../match";
import { goodsInWords } from "../rules";
import { masonsText, thrownText } from "../strongholds";
import { h, type VNode } from "../vdom";
import { isGate, isPlain, menOn, rulesOf } from "../walls";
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
	outwall: "outwall",
	outwork: "outwork",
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
	const { bastions } = match.snapshot ?? {};
	const hung =
		bastions && isLine && left === 0
			? hoardingsOn(bastions, walls, chosen)
			: null;
	const portcullis = hasModes && left === 0 ? dropping(match, chosen) : null;
	return h(
		"div",
		{ class: "azs-game-stack" },
		notes(match, chosen, line, hasModes, hung),
		tafel(
			name,
			portcullis,
			nameField({
				label: t("building.explain", { name }),
				picture: `buildings/${WALL_PICTURES[shown]}.jpg`,
				lines: [
					h("span", { class: "title-sm" }, name),
					h("span", { class: "body azs-dim" }, purpose(match, chosen, hung)),
				],
				onExplain: (x, y) => match.explainWall(shown, x, y),
			}),
			left > 0 ? construction(walls, line, left) : strength(walls, line),
			isLine &&
				shown !== "outwork" &&
				fact(
					null,
					[value(line.length * METERS_PER_TILE), ` ${t("line.long")}`],
					line.length === 1
						? t("wall.piecesOne")
						: t("wall.pieces", { count: line.length }),
				),
			hasModes && left === 0 && !portcullis && modes(match, chosen),
			hung && hoarding(match, hung),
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
	...parts: (VNode | false | null)[]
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
	hung: HoardedLine | null,
): VNode | null {
	const { strongholds } = match.snapshot ?? {};
	const thrown = hasModes ? thrownText(match.portcullis) : null;
	const masons = strongholds ? masonsText(strongholds, line) : null;
	const list = [
		thrown && note("game-fallgatter", thrown, "good"),
		hasModes && !thrown && modeNote(chosen),
		masons && note("tools", masons),
		hung?.burns && note("game-hurden", t("hoarding.burns"), "warn"),
		hung &&
			hung.done > 0 &&
			!hung.burns &&
			note("game-hurden", t("hoarding.helps"), "good"),
		match.nameOfPart(chosen) === "outwork" &&
			!chosen.isUp &&
			outworkNote(match, chosen),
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
	const { hp: max } = rulesOf(walls, weakest);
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
	walls: Walls,
	line: readonly WallPiece[],
	left: number,
): VNode {
	const ticks = line.map((piece) =>
		piece.becomes ? walls.parts[piece.becomes] : rulesOf(walls, piece),
	);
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

/** Orders hoardings, or tells how far they are. Boards: `DeskHoard`, `DeskHoardDone`. */
function hoarding(match: Match, hung: HoardedLine): VNode | null {
	const { bastions, research } = match.snapshot ?? {};
	if (!bastions || (!research?.known.has("hoardings") && hung.done === 0)) {
		return null;
	}
	const { all, done, missing, seconds } = hung;
	const { cost, buildTicks } = bastions.hoarding;
	const isBuilding = seconds > 0;
	const block =
		missing > 0 ? match.hoardBlock : t("hoarding.count", { done, all });
	const price = goodsInWords(timesOf(cost, missing));
	const time = (missing * buildTicks) / TICKS_PER_SECOND;
	const name = t(
		missing > 0
			? "hoarding.build"
			: isBuilding
				? "hoarding.rises"
				: "hoarding.stands",
	);
	const text =
		missing === 0 && isBuilding
			? t("building.site", { time: formatSeconds(seconds) })
			: (block ?? t("hoarding.price", { goods: price, seconds: time }));
	return h(
		"div",
		{ class: "azs-research-act" },
		button({
			label: name,
			icon: icon("game-hurden"),
			blocked: block !== null,
			onClick: () => match.hoard(),
			extra: { "aria-label": `${name}, ${text}`, "data-hoard": true },
		}),
		h(
			"span",
			{ class: `caption ${block ? "azs-research-off" : "azs-dim"}` },
			text,
		),
	);
}

/** Only a squad beside it builds. */
function outworkNote(match: Match, { line }: WallPiece): VNode {
	const all = match.snapshot?.bastions?.outworks ?? [];
	const isBusy = all.some((one) => one.line === line && one.hasBuilders);
	return isBusy
		? note("game-vorwerk", t("outwork.bySquad"))
		: note("game-vorwerk", t("outwork.rests"), "warn");
}

/** What a piece is good for, in few words: beside the hoardings there is little room. */
function purpose(
	match: Match,
	piece: WallPiece,
	hung: HoardedLine | null,
): string {
	const { walls } = match;
	const shown = match.nameOfPart(piece);
	if (!walls) return "";
	if (shown === "outwork") {
		return t("wall.outwork.does", { men: 4 * walls.rules.menPerPiece });
	}
	if (hung && hung.done > 0) return t("hoarding.carries");
	const isOffered =
		match.snapshot?.research?.known.has("hoardings") && shown === "wall";
	if (hung && isOffered) return t("hoarding.bare");
	const height = rulesOf(walls, piece).heightMeters.toLocaleString("de");
	return t(`wall.${shown}.does`, { height });
}
