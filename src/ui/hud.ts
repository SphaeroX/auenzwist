import { t } from "../i18n";
import type { GameMap, Houses, Ware } from "../sim/protocol";
import type { Steps } from "../world/steps";
import type { WorldView } from "../world/view";
import { paintSteps } from "./land-paint";
import { PICTURE_SIDE, planSteps } from "./land-picture";
import type { LineWork } from "./line-work";
import type { Explanation, Match, Overlay } from "./match";
import { drawMap, type MapMarks } from "./minimap";
import { buildBand, markTurners } from "./parts/build-bar";
import { buildingPanel } from "./parts/building-panel";
import { IMAGES } from "./parts/common";
import { dialog } from "./parts/dialogs";
import { type EndActions, endPanel } from "./parts/end-panel";
import { goodsPanel } from "./parts/goods-panel";
import { guidePanel } from "./parts/guide-panel";
import { header } from "./parts/header";
import { type MapMarker, mapPanel } from "./parts/map-panel";
import { marketPanel } from "./parts/market-panel";
import { moodPanel } from "./parts/mood-panel";
import { messageBar, newsBar } from "./parts/news";
import { presetPanel } from "./parts/preset-panel";
import { researchWindow } from "./parts/research-window";
import { restBar, viewBar } from "./parts/rest-bar";
import { gearPanel } from "./parts/siege-panel";
import { squadPanel } from "./parts/squad-panel";
import { stretchPanel } from "./parts/stretch-panel";
import { townPlanPanel } from "./parts/town-plan-panel";
import { wallPanel } from "./parts/wall-panel";
import type { KeySettings } from "./settings";
import { h, patch, type VNode } from "./vdom";

const REDRAW_MS = 50;
/** Pixels that an explanation needs above its point and to the left and right. */
const EXPLAIN_ROOM = 190;
const EXPLAIN_EDGE = 140;

export interface DrawnLand
	extends Required<Pick<MapMarks, "riverName" | "crests" | "houses">> {
	picture: HTMLCanvasElement;
}

/** Draws the picture of the map while loading: at the first opening the match would halt. */
export function* landSteps(map: GameMap, houses: Houses): Steps<DrawnLand> {
	const plan = yield* planSteps(map);
	const scale = map.width / PICTURE_SIDE;
	const { riverName } = plan;
	// A canvas does not call for the font by itself.
	void document.fonts.load("italic 500 18px Alegreya");
	return {
		picture: yield* paintSteps(map, map.castles, plan, houses),
		riverName: riverName && {
			x: riverName.x * scale,
			y: riverName.y * scale,
		},
		houses,
		crests: [houses.own, houses.foe].map((name) => {
			const crest = new Image();
			crest.src = `${IMAGES}/icons/crest-${name}.svg`;
			return crest;
		}),
	};
}

function lineHint({ line, pieces }: LineWork): string {
	if (pieces > 0) return t(`line.${line}.begun`, { done: t("line.done") });
	return line === "moat"
		? `${t("line.hint")} ${t("line.moat.dry")}`
		: t("line.hint");
}

/** Middle of the squads of every noted group. */
function groupSpots(match: Match): MapMarks["groups"] {
	return match.groups.flatMap((ids, i) => {
		const squads = ids.flatMap((id) => match.squad(id) ?? []);
		if (squads.length === 0) return [];
		const mean = (axis: "x" | "y") =>
			squads.reduce((sum, squad) => sum + squad[axis], 0) / squads.length;
		return [{ number: i + 1, x: mean("x"), y: mean("y") }];
	});
}

/**
 * The browser is content with a tile below a button that turns the row; this moves it aside.
 * Not for the mouse: the tile would slip away between press and click.
 */
function showFocusedTile({ target }: Event): void {
	const tile = target as Element;
	if (tile.matches(".az-build-tile:focus-visible")) {
		tile.scrollIntoView({ block: "nearest", inline: "nearest" });
	}
}

/** The map has two buttons: the tab of the market rights is not there while it is open. */
function openerOf(overlay: Overlay, button: Element): string {
	const tab = ".azs-match-tab";
	return `[data-opens="${overlay}"]${button.matches(tab) ? tab : `:not(${tab})`}`;
}

/** Draws the interface of a running match over the world. */
export class Hud {
	private readonly keyboard: MapMarker = { marker: null };
	private last = Number.NEGATIVE_INFINITY;
	private focusedWindow: unknown = null;
	private shownOverlay: Overlay | null = null;
	private shownPreset: Ware | null = null;
	/** The open overlay was called with this focused button, which gets the focus back. */
	private opener: string | null = null;
	/** The same for the window of the research, `undefined` while it is closed. */
	private researchOpener: string | null | undefined;
	/** What is being placed, `null` for nothing. */
	private placing: string | null = null;
	private shownZone = "rest";
	private lastTile = "";
	/** The next Tab in the world leads to the panel that just opened. */
	private leadsToPanel = false;
	private hadSiege = false;

	constructor(
		private readonly root: HTMLElement,
		private readonly canvas: HTMLElement,
		private readonly match: Match,
		private readonly world: WorldView,
		private readonly land: DrawnLand,
		private readonly settings: KeySettings,
		private readonly actions: EndActions,
	) {
		canvas.addEventListener("keydown", (event) => this.tabToPanel(event));
		root.addEventListener("focusin", showFocusedTile);
		// Else the page would show the line or the choice before for up to 50 ms, and a match that
		// halts a state that is not its last one.
		match.onLineMoved =
			match.onChosen =
			match.onHalted =
				() => this.draw(performance.now());
	}

	render(now: number): void {
		if (now - this.last >= REDRAW_MS) this.draw(now);
	}

	private draw(now: number): void {
		this.last = now;
		const { match } = this;
		const research = match.research?.isOpen === true;
		const fixed = match.outcome
			? endPanel(match, match.outcome, this.actions)
			: dialog(match, this.settings);
		const focused = document.activeElement;
		// Asked now: the new image may make something else of the same element.
		const opens = focused?.getAttribute("data-opens") ?? null;
		patch(this.root, [
			h(
				"div",
				{ class: "ui-play", inert: fixed !== null },
				header(match),
				...(research ? this.studying(now) : this.playing(now)),
			),
			fixed ?? "",
		]);
		// The world lies behind the window like everything else.
		this.canvas.inert = fixed !== null || research;
		const isPlaced = this.followResearch(focused, opens);
		this.followFocus(fixed);
		this.followZone();
		if (this.shownZone !== "rest") markTurners(this.root);
		if (!fixed && !research && !isPlaced) {
			this.followOverlay(focused);
			this.followPreset();
		}
		this.drawMap();
	}

	private playing(now: number): (VNode | null | false)[] {
		const { match, world } = this;
		return [
			!match.outcome && newsBar(match, world, now),
			match.overlay === "map"
				? mapPanel(match, world, this.keyboard)
				: !match.outcome && this.side(),
			!match.outcome && presetPanel(match),
			...this.lower(),
			this.marquee(),
			!match.outcome && townPlanPanel(match),
			!match.dialog &&
				!match.outcome &&
				match.explanation &&
				this.explanation(match.explanation),
		];
	}

	/** The window covers the world, but not what happens there. */
	private studying(now: number): (VNode | null)[] {
		const { match } = this;
		return [
			messageBar(match, now),
			match.research && researchWindow(match, match.research),
		];
	}

	/** The window at the right edge, and the introduction while none is open. */
	private side(): VNode | null {
		const { match } = this;
		switch (match.overlay) {
			case "mood":
				return moodPanel(match);
			case "goods":
				return goodsPanel(match);
			case "market":
				return marketPanel(match);
			default:
				return guidePanel(match) || null;
		}
	}

	private lower(): (VNode | null)[] {
		const { match } = this;
		const { zone, selectedBuilding: building } = match;
		if (["build", "preview", "line", "wallPart"].includes(zone.type)) {
			const isAdvised = match.walls !== null && match.category === "defence";
			return [
				h(
					"div",
					{ class: "azs-game-dock" },
					h(
						"div",
						{ class: "azs-game-over" },
						h(
							"p",
							{
								class: "azs-game-hint label",
								hidden:
									(zone.type === "build" && !isAdvised) ||
									match.overlay !== null,
							},
							this.buildHint(),
						),
						viewBar(match, true),
					),
					buildBand(match),
				),
			];
		}
		if (building) return [buildingPanel(match, building), viewBar(match)];
		const { selectedStretch: stretch } = match;
		if (stretch) return [stretchPanel(match, stretch), viewBar(match)];
		const { selectedWall: wall } = match;
		if (wall) return [wallPanel(match, wall), viewBar(match)];
		const { selectedGear: gear, siege } = match;
		if (siege && gear) {
			const panel = gearPanel(match, siege, gear);
			return [h("div", { class: "azs-game-stack" }, panel), viewBar(match)];
		}
		if (zone.type === "squads") {
			return [squadPanel(match, match.selectedSquads), viewBar(match)];
		}
		return [restBar(match)];
	}

	private buildHint(): string {
		const { zone, line, previewBlock } = this.match;
		if (line) return lineHint(line);
		if (zone.type === "build") return t("wall.advice");
		if (zone.type === "wallPart") return t(`wall.set.${zone.part}`);
		const isDesk = zone.type === "preview" && zone.building === "scriptorium";
		return (
			previewBlock ?? t(isDesk ? "building.scriptorium.pays" : "build.hint")
		);
	}

	private marquee(): VNode | null {
		const frame = this.match.marquee;
		return (
			frame &&
			h("div", {
				class: "ui-marquee",
				style: `left:${frame.x0}px;top:${frame.y0}px;width:${frame.x1 - frame.x0}px;height:${frame.y1 - frame.y0}px`,
			})
		);
	}

	/** A window takes the focus when it opens and gives it back to the world. */
	private followFocus(fixed: VNode | null): void {
		const key = fixed?.attributes.key ?? null;
		const before = this.focusedWindow;
		if (key === before) return;
		this.focusedWindow = key;
		if (before === "settings") this.settings.close();
		const opener =
			key === "menu" &&
			this.root.querySelector<HTMLElement>(`[data-opens="${before}"]`);
		if (key === null && this.match.research?.isOpen) this.focusStep();
		else if (key === null) this.canvas.focus();
		else if (opener) opener.focus();
		else this.root.querySelector<HTMLElement>("[data-autofocus]")?.focus();
	}

	private focusStep(): void {
		this.root
			.querySelector<HTMLElement>('.azs-game-step[aria-pressed="true"]')
			?.focus();
	}

	/**
	 * The step that is due gets the focus; afterwards the button that opened the window.
	 * Returns whether it placed the focus.
	 */
	private followResearch(
		focused: Element | null,
		opens: string | null,
	): boolean {
		const isOpen = this.match.research?.isOpen === true;
		const { researchOpener: opener } = this;
		const wasOpen = opener !== undefined;
		if (isOpen && !wasOpen) {
			const button = '[data-opens="research"]';
			this.researchOpener = opens === "research" ? button : null;
			this.focusStep();
		} else if (!isOpen && wasOpen) {
			this.researchOpener = undefined;
			if (this.match.overlay) return false;
			const button = opener && this.root.querySelector<HTMLElement>(opener);
			(button || this.canvas).focus();
		} else if (isOpen && focused && !focused.isConnected) {
			// The button of the preview goes away as soon as the work begins.
			this.focusStep();
		} else return false;
		return true;
	}

	private followZone(): void {
		const { zone } = this.match;
		if (zone.type === "preview") this.lastTile = zone.building;
		if (zone.type === "line") this.lastTile = zone.line;
		if (zone.type === "wallPart") {
			this.lastTile = zone.part === "tower" ? "wallTower" : zone.part;
		}
		const { siege } = this.match;
		const hasSiege = !!siege?.isOpen && !siege.aim;
		if (hasSiege && !this.hadSiege) this.leadsToPanel = true;
		this.hadSiege = hasSiege;
		if (zone.type === this.shownZone) return;
		this.shownZone = zone.type;
		this.leadsToPanel = zone.type !== "rest";
		// The placing panel makes the row shorter; the chosen tile stays in sight.
		// At first the one the introduction asks for.
		const tile =
			this.root.querySelector('.az-build-tile[aria-pressed="true"]') ??
			this.root.querySelector(".az-build-tile[data-wanted]");
		tile?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}

	/** Else header, news and map would lie between the world and every new building. */
	private tabToPanel(event: KeyboardEvent): void {
		const { code, shiftKey, ctrlKey, altKey, metaKey } = event;
		if (code !== "Tab" || ctrlKey || altKey || metaKey) return;
		const leads = this.leadsToPanel && !shiftKey;
		this.leadsToPanel = false;
		const tiles = "li:not([hidden]) > .az-build-tile";
		// One after the other: a list with commas would give the first in the page.
		// The first building comes before the ways, which stand one step back.
		const wanted = [
			`${tiles}[data-kind="${this.lastTile}"]`,
			`${tiles}:not([data-kind="way"])`,
			tiles,
			".azs-siege-tafel .azs-war-troop",
			".azs-game-stack > .azs-game-tafel:not(.ui-strength) button",
		];
		let target: HTMLElement | null = null;
		for (const selector of leads ? wanted : []) {
			target ??= this.root.querySelector<HTMLElement>(selector);
		}
		if (!target) return;
		event.preventDefault();
		target.focus();
	}

	/** `focused` had the focus before this image. */
	private followOverlay(focused: Element | null): void {
		const { overlay, zone } = this.match;
		const before = this.shownOverlay;
		this.shownOverlay = overlay;
		const find = (selector: string) =>
			this.root.querySelector<HTMLElement>(selector);
		const { line } = this.match;
		// The next piece and the other end are set in the world as well.
		const placing = line
			? `line ${line.pieces} ${line.active}`
			: zone.type === "preview"
				? "preview"
				: zone.type === "wallPart"
					? "part"
					: this.match.placing
						? "siege"
						: null;
		// A chosen building is set in the world, not on its tile.
		if (placing && placing !== this.placing) this.canvas.focus();
		const wasLaying =
			placing !== "part" &&
			(this.placing === "part" || (this.placing?.startsWith("line") && !line));
		this.placing = placing;
		if (wasLaying && zone.type === "build" && this.match.byKeys) {
			find(`.az-build-tile[data-kind="${this.lastTile}"]`)?.focus();
			return;
		}
		if (
			overlay === "letter" &&
			this.match.hasLetterCome &&
			before !== overlay
		) {
			this.opener = null;
			return;
		}
		if (overlay && overlay !== before) {
			const isOpener = focused?.getAttribute("data-opens") === overlay;
			this.opener = isOpener ? openerOf(overlay, focused) : null;
			find("[data-overlay-focus]")?.focus();
			return;
		}
		// The control with the focus went away with its panel.
		const isLost = focused !== null && !focused.isConnected;
		if (!isLost) return;
		const opener = this.opener === null ? null : find(this.opener);
		(opener ?? this.canvas).focus();
	}

	/** The board beside the market takes the focus and gives it back to its button. */
	private followPreset(): void {
		const { openPreset: ware } = this.match;
		const before = this.shownPreset;
		if (ware === before) return;
		this.shownPreset = ware;
		if (!ware && this.match.overlay !== "market") return;
		const target = ware
			? '.azs-research-preset [aria-pressed="true"]'
			: `[data-preset="${before}"]`;
		this.root.querySelector<HTMLElement>(target)?.focus();
	}

	/** Words beside a point of the world. Below it where there is no room above. */
	private explanation({ title, text, x, y }: Explanation): VNode {
		const isHigh = y < EXPLAIN_ROOM;
		const left = Math.min(
			this.canvas.clientWidth - EXPLAIN_EDGE,
			Math.max(EXPLAIN_EDGE, x),
		);
		return h(
			"div",
			{ class: "ui-explain", style: `left:${left}px;top:${y}px` },
			h(
				"span",
				{
					class: `az-tooltip caption${isHigh ? " az-tooltip--below" : ""}`,
					role: "status",
				},
				h("span", { class: "az-tooltip__title label" }, title),
				text && h("span", { class: "ui-tip-line" }, text),
			),
		);
	}

	private drawMap(): void {
		const { match, world } = this;
		const picture = this.root.querySelector<HTMLCanvasElement>(
			"canvas.ui-map-picture",
		);
		if (!picture || !match.snapshot) return;
		const { clientWidth: width, clientHeight: height } = this.canvas;
		const view = [
			world.groundAt(0, height * 0.12),
			world.groundAt(width, height * 0.12),
			world.groundAt(width, height),
			world.groundAt(0, height),
		].filter((corner) => corner !== null);
		drawMap(picture, this.land.picture, match.map, {
			...this.land,
			groups: groupSpots(match),
			snapshot: match.snapshot,
			sizeOf: (kind) => match.definition(kind).size,
			selectedSquads: new Set(match.squads),
			ways: (match.ways?.stretches ?? []).map((stretch) => ({
				tiles: stretch.tiles,
				isReady: match.secondsLeft(stretch) === 0,
			})),
			walls: match.walls?.pieces ?? [],
			gear: match.siege?.state?.gear ?? [],
			view: view.length === 4 ? view : [],
			marker: document.activeElement === picture ? this.keyboard.marker : null,
		});
	}
}
