import { t } from "../../i18n";
import type { WorldView } from "../../world/view";
import type { Match } from "../match";
import { mapToTile } from "../minimap";
import { h, type VNode } from "../vdom";

import { button, closeButton, icon } from "./common";
import { rightsList } from "./rights-tab";
import { groupName } from "./squad-panel";
import { TROOP_ICONS } from "./training-panel";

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
		match.look(x, y);
	};
	const steer = (event: Event) => {
		const { key, shiftKey } = event as KeyboardEvent;
		// With Shift these keys draw frames and choose squads in the world, not here.
		if (shiftKey) return;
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
		if (key === "Enter") match.look(from.x, from.y);
	};
	return h(
		"section",
		{
			class: `azs-game-mapp ui-map${match.zone.type === "rest" ? "" : " ui-map--above"}`,
			"aria-labelledby": "map-title",
			"data-overlay": true,
		},
		h(
			"h2",
			{
				class: "title-md",
				id: "map-title",
				tabindex: -1,
				"data-overlay-focus": true,
			},
			t("map.open"),
		),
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
					key: match.keys.sign("closer"),
					onClick: () => world.zoom(ZOOM_STEP),
				}),
				button({
					label: t("map.farther"),
					icon: icon("game-weiter"),
					key: match.keys.sign("farther"),
					onClick: () => world.zoom(-ZOOM_STEP),
				}),
				button({
					label: t("map.turnLeft"),
					icon: icon("game-links"),
					key: match.keys.sign("turnLeft"),
					onClick: () => world.rotate(-TURN_STEP),
				}),
				button({
					label: t("map.turnRight"),
					icon: icon("game-rechts"),
					key: match.keys.sign("turnRight"),
					onClick: () => world.rotate(TURN_STEP),
				}),
				button({
					label: t("map.castle"),
					icon: icon("castle"),
					key: match.keys.sign("showCastle"),
					onClick: () => match.act("showCastle"),
				}),
				h(
					"div",
					{ class: "azs-game-grps" },
					([1, 2, 3] as const).map((number) => groupKey(match, number)),
				),
			),
		),
		...rightsList(match),
		h(
			"p",
			{ class: "body azs-game-satz" },
			t(match.rights ? "rights.rule" : "map.goal", { house: match.foeName }),
		),
		closeButton(t("map.close"), () => match.act("toggleMap")),
	);
}

function groupKey(match: Match, number: 1 | 2 | 3): VNode {
	const block = match.groupBlock(number - 1);
	const name = groupName(match, number - 1);
	const [id = -1, ...more] = match.groups[number - 1] ?? [];
	const first = match.squad(id);
	return h(
		"button",
		{
			type: "button",
			class: "az-btn az-btn--secondary",
			"aria-keyshortcuts": match.keys.sign(`group${number}`)?.shortcut,
			"aria-disabled": block ? "true" : null,
			"aria-label": block ?? t("group.label", { number, name: name ?? "" }),
			onClick: () => match.recallGroup(number - 1),
		},
		first && icon(more.length > 0 ? "several" : TROOP_ICONS[first.kind]),
		h("span", { class: "value" }, String(number)),
	);
}
