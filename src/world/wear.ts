/**
 * Trodden ground around buildings and before the castles. No paths from house to house: every
 * way that can be seen has to help, and those would not. See `ways.ts` and `built-ways.ts`.
 */

import {
	type GameMap,
	METERS_PER_TILE,
	type StandingBuilding,
	type StandingKind,
} from "../sim/protocol";
import { MARGIN } from "./ground";
import { fractalNoise, smoothstep } from "./noise";

/** Pixels per side of the picture, which covers the map and its margin. */
export const WEAR_SIZE = 512;

/** The same for a land of this size: larger lands need more pixels for equal sharpness. */
export function wearSizeFor({
	width,
	height,
}: {
	width: number;
	height: number;
}): number {
	return Math.max(width, height) <= 96 ? WEAR_SIZE : 2 * WEAR_SIZE;
}

/** Steps of the noise per tile that makes the edges uneven. */
const GRAIN = 0.704;

/** Width of the bare strip around a plot, in tiles. */
const HALO = 0.85;
/** Tiles that the trodden place reaches out from the gate of a castle. */
const FORECOURT = 2;
/** Radius of the dance around the pole of a green, in tiles. */
const DANCE = 1.1;

interface Plot {
	x: number;
	y: number;
	size: number;
	kind: StandingKind;
}

/** Edge length of a building in tiles. */
export type SizeOf = { of(building: StandingBuilding): number }["of"];

/** Writes the red channel of a square picture: 255 is bare earth. */
export function paintWear(
	pixels: Uint8Array,
	map: GameMap,
	buildings: readonly StandingBuilding[],
	sizeOf: SizeOf = () => 2,
): void {
	pixels.fill(0);
	const pixelSide = Math.sqrt(pixels.length / 4);
	const scaleX = pixelSide / (map.width + 2 * MARGIN);
	const scaleY = pixelSide / (map.height + 2 * MARGIN);
	const [grainX, grainY] = [GRAIN / scaleX, GRAIN / scaleY];
	const paint = (
		x0: number,
		y0: number,
		x1: number,
		y1: number,
		strength: (x: number, y: number) => number,
	): void => {
		const first = Math.max(0, Math.floor((x0 + MARGIN) * scaleX));
		const last = Math.min(pixelSide - 1, Math.ceil((x1 + MARGIN) * scaleX));
		const top = Math.max(0, Math.floor((y0 + MARGIN) * scaleY));
		const bottom = Math.min(pixelSide - 1, Math.ceil((y1 + MARGIN) * scaleY));
		for (let row = top; row <= bottom; row++) {
			for (let column = first; column <= last; column++) {
				const value = strength(
					(column + 0.5) / scaleX - MARGIN,
					(row + 0.5) / scaleY - MARGIN,
				);
				const at = (row * pixelSide + column) * 4;
				if (value <= 0) continue;
				// Uneven edges: nobody treads straight.
				const uneven =
					0.5 + 0.86 * fractalNoise(column * grainX, row * grainY, 2);
				const wear = Math.min(1, value * uneven) * 255;
				pixels[at] = Math.max(pixels[at] as number, wear);
			}
		}
	};

	const plots = buildings.map((building): Plot => {
		const size = sizeOf(building);
		const { x, y, kind } = building;
		return { x, y, size, kind };
	});
	for (const { x, y, size, kind } of plots) {
		// Meadow up to the fence; the soil belongs to the model.
		if (kind === "grainField" || kind === "flaxField") continue;
		if (kind === "green") {
			// A meadow: only the round where people dance is trodden.
			const [middleX, middleY] = [x + size / 2, y + size / 2];
			paint(
				middleX - DANCE,
				middleY - DANCE,
				middleX + DANCE,
				middleY + DANCE,
				(px, py) =>
					0.7 * smoothstep(DANCE, 0.4, Math.hypot(px - middleX, py - middleY)),
			);
			continue;
		}
		const reach = HALO + 0.6;
		paint(
			x - reach,
			y - reach,
			x + size + reach,
			y + size + reach,
			(px, py) => {
				const dx = Math.max(x - px, 0, px - x - size);
				const dy = Math.max(y - py, 0, py - y - size);
				const away = Math.hypot(dx, dy);
				// Under the building and in its yard no grass is left, whatever the noise says.
				return away === 0 ? 2 : smoothstep(HALO, 0.05, away);
			},
		);
	}

	// Before the gate people and carts come together.
	for (const { x, y, size, kind } of plots) {
		if (kind !== "castle") continue;
		const wide = size * 0.42 + 0.9;
		const middleX = x + size / 2;
		const middleY = y + size + 0.6;
		paint(
			middleX - wide,
			middleY - FORECOURT,
			middleX + wide,
			middleY + FORECOURT,
			(px, py) =>
				smoothstep(
					1,
					0.45,
					Math.hypot((px - middleX) / wide, (py - middleY) / FORECOURT),
				),
		);
	}
}

/** Origin and scale from world metres to the picture. */
export function wearArea(map: GameMap): [number, number, number, number] {
	return [
		-MARGIN * METERS_PER_TILE,
		-MARGIN * METERS_PER_TILE,
		1 / ((map.width + 2 * MARGIN) * METERS_PER_TILE),
		1 / ((map.height + 2 * MARGIN) * METERS_PER_TILE),
	];
}
