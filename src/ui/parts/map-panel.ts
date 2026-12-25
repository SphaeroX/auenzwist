import { t } from "../../i18n";
import type { WorldView } from "../../world/view";
import type { Match } from "../match";
import { mapToTile } from "../minimap";
import { h, type VNode } from "../vdom";
import { button, closeButton, icon } from "./common";

/** Per press of a button. */
const ZOOM_STEP = 0.12;
const TURN_STEP = Math.PI / 8;
const MARKER_STEP = 2;

export interface MapMarker {
	/** Place chosen with the arrow keys, in tiles. */
	marker: { x: number; y: number } | null;
}

export function mapPanel(
	match: Match,
	world: WorldView,
	keyboard: MapMarker,
): VNode {
	const jump = (event: Event) => {
		const { offsetX, offsetY, currentTarget } = event as MouseEvent;
		const size = (currentTarget as HTMLElement).clientWidth;
		const { x, y } = mapToTile(match.map, size, offsetX, offsetY);
		keyboard.marker = null;
		world.lookAt(x, y);
	};
	const steer = (event: Event) => {
		const { key } = event as KeyboardEvent;
		const step = {
			ArrowLeft: [-MARKER_STEP, 0],
			ArrowRight: [MARKER_STEP, 0],
			ArrowUp: [0, -MARKER_STEP],
			ArrowDown: [0, MARKER_STEP],
		}[key];
		const from = keyboard.marker ?? world.camera();
		if (step) {
			event.preventDefault();
			const [dx = 0, dy = 0] = step;
			keyboard.marker = {
				x: Math.min(match.map.width, Math.max(0, from.x + dx)),
				y: Math.min(match.map.height, Math.max(0, from.y + dy)),
			};
		}
		if (key === "Enter") world.lookAt(from.x, from.y);
	};
	return h(
		"section",
		{ class: "azs-game-mapp ui-map", "aria-labelledby": "map-title" },
		h("h2", { class: "title-md", id: "map-title" }, t("map.open")),
		h(
			"div",
			{ class: "azs-game-mapp__mid" },
			h("canvas", {
				class: "ui-map-picture",
				tabindex: 0,
				role: "application",
				"aria-label": t("map.picture"),
				onPointerDown: jump,
				onKeyDown: steer,
			}),
			h(
				"div",
				{ class: "azs-game-mapp__btn" },
				button({
					label: t("map.closer"),
					icon: icon("game-naeher"),
					key: "T",
					onClick: () => world.zoom(ZOOM_STEP),
				}),
				button({
					label: t("map.farther"),
					icon: icon("game-weiter"),
					key: "G",
					onClick: () => world.zoom(-ZOOM_STEP),
				}),
				button({
					label: t("map.turnLeft"),
					icon: icon("game-links"),
					key: "Q",
					onClick: () => world.rotate(-TURN_STEP),
				}),
				button({
					label: t("map.turnRight"),
					icon: icon("game-rechts"),
					key: "E",
					onClick: () => world.rotate(TURN_STEP),
				}),
				button({
					label: t("map.castle"),
					icon: icon("castle"),
					key: "C",
					onClick: () => match.act("showCastle"),
				}),
			),
		),
		h("p", { class: "body azs-game-satz" }, t("map.goal")),
		closeButton(t("map.close"), () => match.act("toggleMap")),
	);
}
