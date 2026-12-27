/**
 * The way that rafts take from a landing. Same rule as `mooring` in `crates/sim/src/trade.rs`,
 * so that the page can tell it before anything is built.
 */
import { FLOW, type GameMap } from "../sim/protocol";

const FARTHEST = 32;
/** Tiles of flowing water that carry a raft well. */
export const GOOD_CURRENT = 8;

interface Tile {
	x: number;
	y: number;
}

const flowAt = ({ flow, width, height }: GameMap, { x, y }: Tile): number =>
	x >= 0 && y >= 0 && x < width && y < height
		? (flow?.[y * width + x] ?? FLOW.dry)
		: FLOW.dry;

function runFrom(map: GameMap, start: Tile): Tile[] {
	const tiles = [start];
	let at = start;
	while (tiles.length <= FARTHEST) {
		const course = FLOW.courses[flowAt(map, at) - 1];
		if (!course) break;
		at = { x: at.x + course[0], y: at.y + course[1] };
		tiles.push(at);
	}
	return tiles;
}

/**
 * Tiles from where a raft casts off to where it leaves the sight, `null` without water that
 * leads anywhere. A single tile is a lake: there the raft is sold at once.
 */
export function raftCourse(
	map: GameMap,
	{ x, y }: Tile,
	size: number,
): Tile[] | null {
	let best: Tile[] | null = null;
	for (let ty = y - 1; ty <= y + size; ty++) {
		for (let tx = x - 1; tx <= x + size; tx++) {
			const isPlot = tx >= x && tx < x + size && ty >= y && ty < y + size;
			const tile = { x: tx, y: ty };
			if (isPlot || flowAt(map, tile) === FLOW.dry) continue;
			const run = runFrom(map, tile);
			if (!best || run.length > best.length) best = run;
		}
	}
	return best;
}
