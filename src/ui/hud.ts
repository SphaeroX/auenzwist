import { t } from "../i18n";
import type { WorldView } from "../world/view";
import type { Match } from "./match";
import { drawMap, paintGround } from "./minimap";
import { buildBand } from "./parts/build-bar";
import { buildingPanel } from "./parts/building-panel";
import { dialog } from "./parts/dialogs";
import { type EndActions, endPanel } from "./parts/end-panel";
import { guidePanel } from "./parts/guide-panel";
import { header } from "./parts/header";
import { type MapMarker, mapPanel } from "./parts/map-panel";
import { newsBar } from "./parts/news";
import { restBar, viewBar } from "./parts/rest-bar";
import { squadPanel } from "./parts/squad-panel";
import { h, patch, type VNode } from "./vdom";

const REDRAW_MS = 50;

/** Draws the interface of a running match over the world. */
export class Hud {
	private readonly keyboard: MapMarker = { marker: null };
	private readonly ground: HTMLCanvasElement;
	private last = Number.NEGATIVE_INFINITY;
	private focusedWindow: unknown = null;

	constructor(
		private readonly root: HTMLElement,
		private readonly canvas: HTMLElement,
		private readonly match: Match,
		private readonly world: WorldView,
		private readonly actions: EndActions,
	) {
		this.ground = paintGround(match.map);
	}

	render(now: number): void {
		if (now - this.last < REDRAW_MS) return;
		this.last = now;
		const { match, world } = this;
		const fixed = match.outcome
			? endPanel(match, match.outcome, this.actions)
			: dialog(match);
		patch(this.root, [
			h(
				"div",
				{ class: "ui-play", inert: fixed !== null },
				header(match),
				!match.outcome && newsBar(match, world, now),
				match.overlay === "map"
					? mapPanel(match, world, this.keyboard)
					: !match.outcome && guidePanel(match),
				...this.lower(),
				this.marquee(),
			),
			fixed ?? "",
		]);
		this.followFocus(fixed);
		this.drawMap();
	}

	private lower(): (VNode | null)[] {
		const { match } = this;
		const { zone, selectedBuilding: building } = match;
		if (zone.type === "build" || zone.type === "preview") {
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
								hidden: zone.type !== "preview",
							},
							match.previewBlock ?? t("build.hint"),
						),
						viewBar(match, true),
					),
					buildBand(match),
				),
			];
		}
		if (building) return [buildingPanel(match, building), viewBar(match)];
		if (zone.type === "squads") {
			return [squadPanel(match, match.selectedSquads), viewBar(match)];
		}
		return [restBar(match)];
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
		if (key === this.focusedWindow) return;
		this.focusedWindow = key;
		if (key === null) this.canvas.focus();
		else this.root.querySelector<HTMLElement>("[data-autofocus]")?.focus();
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
		drawMap(picture, this.ground, match.map, {
			snapshot: match.snapshot,
			sizeOf: (kind) => match.definition(kind).size,
			selectedSquads: new Set(match.squads),
			view: view.length === 4 ? view : [],
			marker: document.activeElement === picture ? this.keyboard.marker : null,
		});
	}
}
