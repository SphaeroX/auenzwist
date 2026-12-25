/** Which tiles of a building site are in the way, and why. The simulation only says yes or no. */
import {
	type BuildingKind,
	type BuildingState,
	type GameMap,
	MAX_SLOPE_PER_TILE_METERS,
	TERRAINS,
	type Terrain,
} from "../sim/protocol";

type Trouble = "occupied" | "tooNear" | "forest" | "rock" | "water";

export interface SiteTrouble {
	reason: Trouble;
	/** Row by row, `true` is in the way. */
	tiles: boolean[];
}

/** The first one that applies is told. */
const ORDER: readonly Trouble[] = [
	"water",
	"occupied",
	"forest",
	"rock",
	"tooNear",
];
const OBSTACLES: Partial<Record<Terrain, Trouble>> = {
	water: "water",
	ford: "water",
	bridge: "water",
	forest: "forest",
	stone: "rock",
	iron: "rock",
};
/** Free tiles between two buildings. */
const LANE = 1;

function terrainAt(map: GameMap, x: number, y: number): Terrain {
	return TERRAINS[map.terrain[y * map.width + x] ?? 0] ?? "grass";
}

export function siteTrouble(
	map: GameMap,
	buildings: readonly BuildingState[],
	sizeOf: (kind: BuildingKind) => number,
	site: { kind: BuildingKind; x: number; y: number },
): SiteTrouble | null {
	const isNear = (x: number, y: number, gap: number) =>
		buildings.some((building) => {
			const size = sizeOf(building.kind);
			return (
				x >= building.x - gap &&
				x < building.x + size + gap &&
				y >= building.y - gap &&
				y < building.y + size + gap
			);
		});
	const troubleAt = (x: number, y: number): Trouble | undefined => {
		if (isNear(x, y, 0)) return "occupied";
		const obstacle = OBSTACLES[terrainAt(map, x, y)];
		return obstacle ?? (isNear(x, y, LANE) ? "tooNear" : undefined);
	};
	const size = sizeOf(site.kind);
	const troubles = Array.from({ length: size * size }, (_, i) =>
		troubleAt(site.x + (i % size), site.y + Math.floor(i / size)),
	);
	const reason = ORDER.find((trouble) => troubles.includes(trouble));
	if (!reason) return null;
	return { reason, tiles: troubles.map((trouble) => trouble !== undefined) };
}

/** Tiles around the site for which the page tells whether they are too steep. */
const LOOK_AROUND = 7;

/**
 * Tiles of a plot that rise or fall off too much, row by row, `null` if the plot is level
 * enough. Same rule as `slope` in `crates/sim/src/construction.rs`.
 */
export function steepTiles(
	map: GameMap,
	size: number,
	x: number,
	y: number,
): boolean[] | null {
	const heightAt = (tx: number, ty: number) =>
		map.heights[ty * (map.width + 1) + tx] ?? 0;
	let lowest = Number.POSITIVE_INFINITY;
	let highest = Number.NEGATIVE_INFINITY;
	for (let ty = y; ty <= y + size; ty++) {
		for (let tx = x; tx <= x + size; tx++) {
			lowest = Math.min(lowest, heightAt(tx, ty));
			highest = Math.max(highest, heightAt(tx, ty));
		}
	}
	const most = MAX_SLOPE_PER_TILE_METERS * size;
	// Heights are whole centimetres.
	if (highest - lowest <= most + 0.001) return null;

	const heights: number[] = [];
	for (let ty = y; ty <= y + size; ty++) {
		for (let tx = x; tx <= x + size; tx++) heights.push(heightAt(tx, ty));
	}
	const mean = heights.reduce((sum, height) => sum + height) / heights.length;
	const isOff = (tx: number, ty: number) =>
		Math.abs(heightAt(tx, ty) - mean) > most / 2;
	return Array.from({ length: size * size }, (_, i) => {
		const tx = x + (i % size);
		const ty = y + Math.floor(i / size);
		return [0, 1].some((dx) => isOff(tx + dx, ty) || isOff(tx + dx, ty + 1));
	});
}

/** Tiles near the site over which the middle of the building must not come: too steep. The river is left out. */
export function steepGround(
	map: GameMap,
	size: number,
	x: number,
	y: number,
): { x: number; y: number }[] {
	const tiles: { x: number; y: number }[] = [];
	const middle = Math.floor(size / 2);
	for (let ty = y - LOOK_AROUND; ty <= y + LOOK_AROUND; ty++) {
		for (let tx = x - LOOK_AROUND; tx <= x + LOOK_AROUND; tx++) {
			const isInside =
				tx >= 0 && ty >= 0 && tx + size <= map.width && ty + size <= map.height;
			if (!isInside || !steepTiles(map, size, tx, ty)) continue;
			const tile = { x: tx + middle, y: ty + middle };
			if (OBSTACLES[terrainAt(map, tile.x, tile.y)] === "water") continue;
			tiles.push(tile);
		}
	}
	return tiles;
}
