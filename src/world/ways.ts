/**
 * Trodden ways from the castles to bridges and fords, on new lands also to the markets.
 * In a match they come from the simulation, see `adoptTrails`; without one they are laid out here.
 */

import { type GameMap, TERRAINS } from "../sim/protocol";
import { type Ground, MARGIN } from "./ground";
import { fractalNoise, smoothstep } from "./noise";

export interface WayPoint {
	/** Tiles. */
	x: number;
	y: number;
}
export type Way = readonly WayPoint[];

/** Half width of the bare strip in tiles. */
const HALF_WIDTH = 0.34;
/** What a step costs: around woods and rocks rather than through them. */
const COSTS: Partial<Record<(typeof TERRAINS)[number], number>> = {
	forest: 4,
	stone: 9,
	iron: 9,
	water: Number.POSITIVE_INFINITY,
};
/** A way that is there already is walked again. */
const TRODDEN = 0.45;
/** On new lands the ways lead to so many of the nearest crossings, not over the whole land. */
const NEAREST_CROSSINGS = 3;

/** Connected tiles of bridges and fords, each as a list of tile numbers. */
function findCrossings({ width, height, terrain }: GameMap): number[][] {
	const kinds = ["bridge", "ford"].map((kind) =>
		TERRAINS.indexOf(kind as "bridge" | "ford"),
	);
	const seen = new Uint8Array(terrain.length);
	const crossings: number[][] = [];
	for (let start = 0; start < terrain.length; start++) {
		const kind = terrain[start] as number;
		if (seen[start] || !kinds.includes(kind)) continue;
		const tiles = [start];
		seen[start] = 1;
		for (const tile of tiles) {
			const x = tile % width;
			const y = Math.floor(tile / width);
			for (const [nx, ny] of [
				[x - 1, y],
				[x + 1, y],
				[x, y - 1],
				[x, y + 1],
			] as const) {
				if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
				const next = ny * width + nx;
				if (seen[next] || terrain[next] !== kind) continue;
				seen[next] = 1;
				tiles.push(next);
			}
		}
		crossings.push(tiles);
	}
	return crossings;
}

type Heads = Map<number, readonly WayPoint[]>;

/**
 * Tiles where a way to a crossing may end, each with the points that follow it. A ford is
 * reached anywhere, a bridge in the middle of its head and not over its railing.
 */
function headsOf(
	{ map, bridges, terrainAt }: Ground,
	tiles: readonly number[],
): Heads {
	const [first = 0] = tiles;
	const [column, row] = [first % map.width, Math.floor(first / map.width)];
	const heads: Heads = new Map();
	const bridge = bridges.find(
		({ x0, y0, x1, y1 }) =>
			column >= x0 && column < x1 && row >= y0 && row < y1,
	);
	if (bridge) {
		const { x0, y0, x1, y1, alongX } = bridge;
		const [middleX, middleY] = [(x0 + x1) / 2, (y0 + y1) / 2];
		for (const side of [-1, 1]) {
			/** Point on the axis of the bridge, `out` tiles before its head. */
			const before = (out: number): WayPoint =>
				alongX
					? { x: (side < 0 ? x0 : x1) + side * out, y: middleY }
					: { x: middleX, y: (side < 0 ? y0 : y1) + side * out };
			const { x, y } = before(1.5);
			if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
			if (terrainAt(x, y) === "water") continue;
			heads.set(Math.floor(y) * map.width + Math.floor(x), [
				before(0.6),
				before(-0.3),
			]);
		}
	}
	if (heads.size === 0) for (const tile of tiles) heads.set(tile, []);
	return heads;
}

/** Cheapest way from the gate to the first tile of `goal`, as tile numbers. */
function findWay(
	{ width, height }: GameMap,
	costs: Float32Array,
	from: number,
	goal: ReadonlySet<number>,
): number[] {
	const spent = new Float32Array(costs.length).fill(Number.POSITIVE_INFINITY);
	const before = new Int32Array(costs.length).fill(-1);
	spent[from] = 0;
	// Tiles by their rounded costs: enough order for a small map.
	const open: number[][] = [[from]];
	for (let level = 0; level < open.length; level++) {
		for (const tile of open[level] ?? []) {
			if (Math.floor((spent[tile] as number) * 2) < level) continue;
			if (goal.has(tile)) {
				const way = [tile];
				for (let at = before[tile] as number; at >= 0; ) {
					way.push(at);
					at = before[at] as number;
				}
				return way.reverse();
			}
			const x = tile % width;
			const y = Math.floor(tile / width);
			for (let dy = -1; dy <= 1; dy++) {
				for (let dx = -1; dx <= 1; dx++) {
					const [nx, ny] = [x + dx, y + dy];
					if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
					const next = ny * width + nx;
					const sum =
						(spent[tile] as number) +
						(costs[next] as number) * Math.hypot(dx, dy);
					if (sum >= (spent[next] as number)) continue;
					spent[next] = sum;
					before[next] = tile;
					const slot = Math.floor(sum * 2);
					open[slot] ??= [];
					open[slot]?.push(next);
				}
			}
		}
	}
	return [];
}

/** Rounds the corners of the tiles off. */
export function smooth(points: readonly WayPoint[]): WayPoint[] {
	return points.map((point, i) => {
		const near = points.slice(Math.max(0, i - 2), i + 3);
		if (i === 0 || i === points.length - 1) return point;
		const sum = near.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }));
		return { x: sum.x / near.length, y: sum.y / near.length };
	});
}

const known = new WeakMap<Ground, Map<number, readonly Way[]>>();

/** Laid out once per ground: picture, fields, plants and carts ask for the same ways. */
export function layOutWays(ground: Ground, castleSize = 4): readonly Way[] {
	const sizes = known.get(ground) ?? new Map<number, readonly Way[]>();
	known.set(ground, sizes);
	const ways = sizes.get(castleSize) ?? findWays(ground, castleSize);
	sizes.set(castleSize, ways);
	return ways;
}

/**
 * The simulation knows which trodden ways help; from then on picture, fields, plants, carts and
 * the drawn map show exactly those. Call it before anything asks for the ways of this ground.
 */
export function adoptTrails(
	ground: Ground,
	castleSize: number,
	trails: readonly (readonly WayPoint[])[],
): void {
	const sizes = known.get(ground) ?? new Map<number, readonly Way[]>();
	known.set(ground, sizes);
	sizes.set(castleSize, trails.map(middleOfTiles).map(smooth));
}

/** Tiles as points in their middle. */
export const middleOfTiles = (tiles: readonly WayPoint[]): WayPoint[] =>
	tiles.map(({ x, y }) => ({ x: x + 0.5, y: y + 0.5 }));

/** Tiles from a point to the nearest way, or `Infinity` beyond `reach`. */
export function distanceToWays(
	ways: readonly Way[],
	x: number,
	y: number,
	reach: number,
): number {
	const squares = squaresOf(ways);
	let nearest = reach;
	const right = Math.floor((x + reach) / SQUARE);
	const bottom = Math.floor((y + reach) / SQUARE);
	for (let row = Math.floor((y - reach) / SQUARE); row <= bottom; row++) {
		for (let column = Math.floor((x - reach) / SQUARE); column <= right; ) {
			for (const [a, b] of squares.get(keyOf(column, row)) ?? []) {
				const [dx, dy] = [b.x - a.x, b.y - a.y];
				const along =
					((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1);
				const share = Math.min(1, Math.max(0, along));
				nearest = Math.min(
					nearest,
					Math.hypot(x - a.x - dx * share, y - a.y - dy * share),
				);
			}
			column++;
		}
	}
	return nearest < reach ? nearest : Number.POSITIVE_INFINITY;
}

/** Tiles per edge of the squares in which pieces of the ways are looked up. */
const SQUARE = 4;
type Piece = readonly [WayPoint, WayPoint];
const looked = new WeakMap<readonly Way[], Map<number, Piece[]>>();
const keyOf = (column: number, row: number) => (row + 512) * 4096 + column;

/** The pieces of all ways by the squares they touch. */
function squaresOf(ways: readonly Way[]): Map<number, Piece[]> {
	const known = looked.get(ways);
	if (known) return known;
	const squares = new Map<number, Piece[]>();
	looked.set(ways, squares);
	for (const way of ways) {
		for (let i = 1; i < way.length; i++) {
			const [a, b] = [way[i - 1] as WayPoint, way[i] as WayPoint];
			const right = Math.floor(Math.max(a.x, b.x) / SQUARE);
			const bottom = Math.floor(Math.max(a.y, b.y) / SQUARE);
			const top = Math.floor(Math.min(a.y, b.y) / SQUARE);
			const left = Math.floor(Math.min(a.x, b.x) / SQUARE);
			for (let row = top; row <= bottom; row++) {
				for (let column = left; column <= right; column++) {
					const key = keyOf(column, row);
					const pieces = squares.get(key) ?? [];
					squares.set(key, pieces);
					pieces.push([a, b]);
				}
			}
		}
	}
	return squares;
}

function findWays(ground: Ground, castleSize: number): Way[] {
	const { map } = ground;
	const costs = Float32Array.from(
		map.terrain,
		(kind) => COSTS[TERRAINS[kind] as (typeof TERRAINS)[number]] ?? 1,
	);
	const castles = map.castles.map(({ x, y }) => ({ x, y }));
	for (const { x, y } of castles) {
		for (let row = 0; row < castleSize; row++) {
			for (let column = 0; column < castleSize; column++) {
				costs[(y + row) * map.width + x + column] = Number.POSITIVE_INFINITY;
			}
		}
	}
	const ways: Way[] = [];
	const crossings = findCrossings(map).map((tiles) => ({
		tile: tiles[0] ?? 0,
		heads: headsOf(ground, tiles),
	}));
	const markets = map.markets?.map(({ x, y }) => ({
		heads: new Map([[y * map.width + x, []]]),
	}));
	for (const { x, y } of castles) {
		// Before the gate in the southern wall.
		const row = Math.min(map.height - 1, y + castleSize);
		const gate = row * map.width + x + Math.floor(castleSize / 2);
		const awayFrom = ({ tile }: { tile: number }) =>
			Math.hypot((tile % map.width) - x, Math.floor(tile / map.width) - y);
		const goals = markets
			? [
					...markets,
					...crossings
						.toSorted((a, b) => awayFrom(a) - awayFrom(b))
						.slice(0, NEAREST_CROSSINGS),
				]
			: crossings;
		for (const { heads } of goals as { heads: Heads }[]) {
			const way = findWay(map, costs, gate, new Set(heads.keys()));
			if (way.length < 2) continue;
			for (const tile of way) {
				costs[tile] = Math.min(costs[tile] as number, TRODDEN);
			}
			const points = smooth(
				way.map((tile) => ({
					x: (tile % map.width) + 0.5,
					y: Math.floor(tile / map.width) + 0.5,
				})),
			);
			const isDry = ({ x: px, y: py }: WayPoint) =>
				ground.terrainAt(px, py) !== "water";
			const last = way[way.length - 1] as number;
			const head = heads.get(last) ?? [];
			ways.push([...points, ...head].filter(isDry));
			// The other castle comes from the other side.
			if (head.length > 0 && heads.size > 1) heads.delete(last);
		}
	}
	return ways;
}

/** Adds the ways to the picture of `paintWear`. */
export function paintWays(
	pixels: Uint8Array,
	{ map, bedAt }: Ground,
	ways: readonly Way[],
): void {
	const side = Math.sqrt(pixels.length / 4);
	const scaleX = side / (map.width + 2 * MARGIN);
	const scaleY = side / (map.height + 2 * MARGIN);
	const reach = HALF_WIDTH + 0.5;
	const column = (x: number) => Math.floor((x + MARGIN) * scaleX);
	const row = (y: number) => Math.floor((y + MARGIN) * scaleY);
	for (const way of ways) {
		for (let i = 1; i < way.length; i++) {
			const a = way[i - 1] as WayPoint;
			const b = way[i] as WayPoint;
			const [dx, dy] = [b.x - a.x, b.y - a.y];
			const squared = dx * dx + dy * dy || 1;
			const bottom = row(Math.max(a.y, b.y) + reach);
			const right = column(Math.max(a.x, b.x) + reach);
			for (let r = row(Math.min(a.y, b.y) - reach); r <= bottom; r++) {
				for (let c = column(Math.min(a.x, b.x) - reach); c <= right; c++) {
					if (r < 0 || c < 0 || r >= side || c >= side) continue;
					const x = (c + 0.5) / scaleX - MARGIN;
					const y = (r + 0.5) / scaleY - MARGIN;
					const along = ((x - a.x) * dx + (y - a.y) * dy) / squared;
					const share = Math.min(1, Math.max(0, along));
					const away = Math.hypot(x - a.x - dx * share, y - a.y - dy * share);
					// Grass grows back in places where few people pass.
					const used = 0.42 + 0.62 * fractalNoise(x * 0.5 + 7, y * 0.5 + 3, 2);
					// Runs out on the sand; the river washes every trace away.
					const dry = smoothstep(0, 0.6, bedAt(x, y));
					const value =
						used * dry * smoothstep(reach, HALF_WIDTH * 0.4, away) * 255;
					const at = (r * side + c) * 4;
					pixels[at] = Math.max(pixels[at] as number, value);
				}
			}
		}
	}
}
