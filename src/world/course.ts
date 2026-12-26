/** Even course of a line through its tiles, for its ground, outline, pegs and ruts. */

import type { Tile } from "../sim/protocol";
import { middleOfTiles, smooth, type WayPoint } from "./ways";

export interface Course {
	/** One point per tile. */
	points: WayPoint[];
	/** Both long sides, half a tile from the middle: one point more than there are tiles. */
	left: WayPoint[];
	right: WayPoint[];
}

export const areNeighbours = (a: Tile, b: Tile): boolean =>
	Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;

/** One course per part without a gap: where a way lay already the line has no tiles. */
export function coursesOf(tiles: readonly Tile[]): Course[] {
	const parts: Tile[][] = [];
	let before: Tile | null = null;
	for (const tile of tiles) {
		if (before && areNeighbours(before, tile)) parts.at(-1)?.push(tile);
		else parts.push([tile]);
		before = tile;
	}
	return parts.map(courseOf);
}

/** Farthest that a tile of a straight line lies beside it. */
const BESIDE = 0.8;

/** Straight lines run straight although their tiles step; only a detour is rounded off. */
function evenly(points: WayPoint[]): WayPoint[] {
	const first = points[0] as WayPoint;
	const last = points.at(-1) as WayPoint;
	const straight = points.map((_, i) => {
		const share = points.length === 1 ? 0 : i / (points.length - 1);
		return {
			x: first.x + (last.x - first.x) * share,
			y: first.y + (last.y - first.y) * share,
		};
	});
	const isStraight = straight.every(({ x, y }, i) => {
		const point = points[i] as WayPoint;
		return Math.hypot(point.x - x, point.y - y) <= BESIDE;
	});
	return isStraight ? straight : smooth(points);
}

function courseOf(tiles: readonly Tile[]): Course {
	const points = evenly(middleOfTiles(tiles));
	const count = points.length;
	const at = (i: number) =>
		points[Math.min(count - 1, Math.max(0, i))] as WayPoint;
	const left: WayPoint[] = [];
	const right: WayPoint[] = [];
	// Between two tiles, and half a tile beyond both ends.
	for (let i = 0; i <= count; i++) {
		const [a, b] = [at(i - 1), at(i)];
		const [from, to] = [at(i - 2), at(i + 1)];
		const length = Math.hypot(to.x - from.x, to.y - from.y);
		const [dx, dy] =
			length === 0
				? [1, 0]
				: [(to.x - from.x) / length, (to.y - from.y) / length];
		const out = i === 0 ? -0.5 : i === count ? 0.5 : 0;
		const x = (a.x + b.x) / 2 + dx * out;
		const y = (a.y + b.y) / 2 + dy * out;
		left.push({ x: x + dy / 2, y: y - dx / 2 });
		right.push({ x: x - dy / 2, y: y + dx / 2 });
	}
	return { points, left, right };
}
