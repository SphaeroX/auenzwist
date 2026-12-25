/** Trodden ground around buildings and on the ways between them. */

import {
	type BuildingState,
	type GameMap,
	METERS_PER_TILE,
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

/** Half width and greatest length of a path, and width of the bare strip around a plot, in tiles. */
const PATH_WIDTH = 0.42;
const PATH_REACH = 26;
const HALO = 0.85;
/** Tiles that the trodden place reaches out from the gate of a castle. */
const FORECOURT = 2;

export interface Plot {
	x: number;
	y: number;
	size: number;
	owner: number;
	isCastle: boolean;
}

/** Edge length of a building in tiles. */
export type SizeOf = (building: BuildingState) => number;

/** Writes the red channel of a square picture: 255 is bare earth. */
export function paintWear(
	pixels: Uint8Array,
	map: GameMap,
	buildings: readonly BuildingState[],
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
		const { x, y, owner, kind } = building;
		return { x, y, size, owner, isCastle: kind === "castle" };
	});
	for (const { x, y, size } of plots) {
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
	for (const { x, y, size, isCastle } of plots) {
		if (!isCastle) continue;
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

	// Every building has a way to the nearest one that stands closer to its castle.
	for (const [index, plot] of plots.entries()) {
		const castle = plots.find(
			({ owner, isCastle }, other) =>
				owner === plot.owner && other !== index && isCastle,
		);
		if (!castle || plot.isCastle) continue;
		const own = distance(plot, castle);
		let target = castle;
		for (const other of plots) {
			if (other === plot || other.owner !== plot.owner) continue;
			if (distance(other, castle) >= own) continue;
			if (distance(other, plot) < distance(target, plot)) target = other;
		}
		if (distance(target, plot) > PATH_REACH) continue;
		const [ax, ay] = middle(plot);
		const [bx, by] = middle(target);
		const length = Math.hypot(bx - ax, by - ay) || 1;
		const [ux, uy] = [(bx - ax) / length, (by - ay) / length];
		const bend = Math.min(1.4, length * 0.12) * (index % 2 === 0 ? 1 : -1);
		const reach = 2.4;
		paint(
			Math.min(ax, bx) - reach,
			Math.min(ay, by) - reach,
			Math.max(ax, bx) + reach,
			Math.max(ay, by) + reach,
			(px, py) => {
				const along = (px - ax) * ux + (py - ay) * uy;
				if (along < 0 || along > length) return 0;
				const curve = bend * Math.sin((along / length) * Math.PI);
				const across = Math.abs((py - ay) * ux - (px - ax) * uy - curve);
				return 0.8 * smoothstep(PATH_WIDTH + 0.5, PATH_WIDTH * 0.4, across);
			},
		);
	}
}

const middle = ({ x, y, size }: Plot): [number, number] => [
	x + size / 2,
	y + size / 2,
];

function distance(a: Plot, b: Plot): number {
	const [ax, ay] = middle(a);
	const [bx, by] = middle(b);
	return Math.hypot(ax - bx, ay - by);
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
