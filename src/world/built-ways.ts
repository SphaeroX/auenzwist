/** Ground of the ways that players build: bare earth in the wear picture of the land. */

import type { GameMap, Stretch } from "../sim/protocol";
import { coursesOf } from "./course";
import { MARGIN } from "./ground";
import { fractalNoise, smoothstep } from "./noise";
import { middleOfTiles, smooth, type WayPoint } from "./ways";

export interface LaidWay extends Stretch {
	/** So many of its tiles have earth on them. */
	laid: number;
	/** It helps. */
	isReady: boolean;
}

/** Half width of the full strip, and width of its soft edge, in tiles. */
const HALF_WIDTH = 0.3;
const EDGE = 0.34;
/** Earth that is still being laid. */
const FRESH = 0.55;
/** Farthest reach of a changed tile: its own strip and the joints to its neighbours. */
const REACH = 2;

/** Tiles of a stretch with earth: one after the other, the last one when it is finished. */
export function laidTiles(
	{ begunTick, buildTicks, tiles }: Stretch,
	tick: number,
): number {
	const share = (tick - begunTick) / Math.max(1, buildTicks);
	return Math.floor(Math.min(1, Math.max(0, share)) * tiles.length);
}

export const keyOf = (x: number, y: number): number => y * 4096 + x;

interface Knot extends WayPoint {
	/** Tile. */
	column: number;
	row: number;
	/** 0 for a trodden way, which the land shows already. */
	strength: number;
	/** Stretch and place in it. */
	way: number;
	index: number;
}

/** Points of all ways by tile. Where two meet they use the same point, so no joint has an edge. */
export function knotsOf(
	ways: readonly LaidWay[],
	trails: readonly (readonly { x: number; y: number }[])[],
): Map<number, Knot> {
	const knots = new Map<number, Knot>();
	for (const trail of trails) {
		const points = smooth(middleOfTiles(trail));
		for (const [index, { x, y }] of trail.entries()) {
			const point = points[index] as WayPoint;
			const knot = { ...point, column: x, row: y, strength: 0, way: -1, index };
			knots.set(keyOf(x, y), knot);
		}
	}
	for (const [way, { tiles, laid, isReady }] of ways.entries()) {
		const points = coursesOf(tiles).flatMap((course) => course.points);
		for (let index = 0; index < laid; index++) {
			const { x, y } = tiles[index] as WayPoint;
			knots.set(keyOf(x, y), {
				...(points[index] as WayPoint),
				column: x,
				row: y,
				strength: isReady ? 1 : FRESH,
				way,
				index,
			});
		}
	}
	return knots;
}

export interface EarthPiece {
	a: WayPoint;
	b: WayPoint;
	strength: number;
}

/** Strips from tile to tile, along every stretch and over to all ways beside it. */
export function piecesOf(
	ways: readonly LaidWay[],
	knots: ReadonlyMap<number, Knot>,
	/** Bridges and fords carry a way on. */
	isCrossing: (x: number, y: number) => boolean,
): EarthPiece[] {
	const pieces: EarthPiece[] = [];
	for (const { tiles, laid } of ways) {
		for (const { x, y } of tiles.slice(0, laid)) {
			const knot = knots.get(keyOf(x, y));
			if (!knot) continue;
			const { strength } = knot;
			pieces.push({ a: knot, b: knot, strength });
			for (let dy = -1; dy <= 1; dy++) {
				for (let dx = -1; dx <= 1; dx++) {
					if (dx === 0 && dy === 0) continue;
					const isStraight = dx === 0 || dy === 0;
					const other = knots.get(keyOf(x + dx, y + dy));
					if (!other) {
						if (isStraight && isCrossing(x + dx, y + dy)) {
							const b = { x: x + dx + 0.5, y: y + dy + 0.5 };
							pieces.push({ a: knot, b, strength });
						}
						continue;
					}
					const isNext =
						other.way === knot.way && Math.abs(other.index - knot.index) === 1;
					const isCorner =
						knots.has(keyOf(x + dx, y)) || knots.has(keyOf(x, y + dy));
					if (!isNext && !isStraight && isCorner) continue;
					// Both ends of a pair would lay the same strip.
					const isTwice =
						other.strength > 0 && keyOf(x, y) > keyOf(x + dx, y + dy);
					if (isTwice) continue;
					const least = Math.min(strength, other.strength || strength);
					pieces.push({ a: knot, b: other, strength: least });
				}
			}
		}
	}
	return pieces;
}

/** Part of the picture in pixels, without its last column and row. */
export interface PixelBox {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

/** What has to be painted anew when the earth on these tiles changes. */
export function bareEarthBox(
	tiles: readonly { x: number; y: number }[],
	map: GameMap,
	side: number,
): PixelBox {
	const scaleX = side / (map.width + 2 * MARGIN);
	const scaleY = side / (map.height + 2 * MARGIN);
	const pixel = (at: number, scale: number) =>
		Math.min(side, Math.max(0, Math.floor((at + MARGIN) * scale)));
	const box = { x0: side, y0: side, x1: 0, y1: 0 };
	for (const { x, y } of tiles) {
		box.x0 = Math.min(box.x0, pixel(x - REACH, scaleX));
		box.y0 = Math.min(box.y0, pixel(y - REACH, scaleY));
		box.x1 = Math.max(box.x1, pixel(x + 1 + REACH, scaleX));
		box.y1 = Math.max(box.y1, pixel(y + 1 + REACH, scaleY));
	}
	return box;
}

/** Adds the pieces to a picture as in `paintWear`, inside `box` only. */
export function paintPieces(
	pixels: Uint8Array,
	map: GameMap,
	pieces: readonly EarthPiece[],
	/** 0 where the river washes every trace away, 1 on dry land. */
	drynessAt: (x: number, y: number) => number,
	box: PixelBox | null,
): void {
	const side = Math.sqrt(pixels.length / 4);
	const scaleX = side / (map.width + 2 * MARGIN);
	const scaleY = side / (map.height + 2 * MARGIN);
	const { x0, y0, x1, y1 } = box ?? { x0: 0, y0: 0, x1: side, y1: side };
	const reach = HALF_WIDTH + EDGE;
	for (const { a, b, strength } of pieces) {
		const [dx, dy] = [b.x - a.x, b.y - a.y];
		const squared = dx * dx + dy * dy || 1;
		const first = (from: number, scale: number, least: number) =>
			Math.max(least, Math.floor((from - reach + MARGIN) * scale));
		const last = (to: number, scale: number, limit: number) =>
			Math.min(limit, Math.ceil((to + reach + MARGIN) * scale));
		const right = last(Math.max(a.x, b.x), scaleX, x1);
		const bottom = last(Math.max(a.y, b.y), scaleY, y1);
		for (let r = first(Math.min(a.y, b.y), scaleY, y0); r < bottom; r++) {
			for (let c = first(Math.min(a.x, b.x), scaleX, x0); c < right; c++) {
				const x = (c + 0.5) / scaleX - MARGIN;
				const y = (r + 0.5) / scaleY - MARGIN;
				const along = ((x - a.x) * dx + (y - a.y) * dy) / squared;
				const share = Math.min(1, Math.max(0, along));
				const away = Math.hypot(x - a.x - dx * share, y - a.y - dy * share);
				if (away >= reach) continue;
				// Trodden evenly, with an edge that is not drawn with a ruler.
				const rough = 0.12 * (fractalNoise(x * 1.9 + 11, y * 1.9 + 5, 2) - 0.5);
				const value =
					strength *
					smoothstep(reach, HALF_WIDTH, away + rough) *
					drynessAt(x, y) *
					255;
				const at = (r * side + c) * 4;
				pixels[at] = Math.max(pixels[at] as number, value);
			}
		}
	}
}
