import type { Tile } from "../sim/protocol";

/** First and last tile of a line. */
export type LineEnds = readonly [Tile, Tile];

/** Where a grip lies, in tiles: at the outer edge of the last tile, away from the other end. */
export function gripPlace(
	ends: LineEnds,
	end: 0 | 1,
): { x: number; y: number } {
	const here = ends[end];
	const other = ends[end === 0 ? 1 : 0];
	const [dx, dy] = [here.x - other.x, here.y - other.y];
	const length = Math.hypot(dx, dy);
	const [ux, uy] =
		length === 0 ? [end === 0 ? -1 : 1, 0] : [dx / length, dy / length];
	return { x: here.x + 0.5 + ux / 2, y: here.y + 0.5 + uy / 2 };
}
