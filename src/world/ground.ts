/** Visible shape of the ground: smoothed map heights, river bed and bridge decks. */

import { type GameMap, TERRAINS, type Terrain } from "../sim/protocol";
import { clamp, fractalNoise, mix, smoothstep } from "./noise";

/** Samples of the visible ground per tile edge. */
export const SAMPLES_PER_TILE = 2;
/** Tiles drawn around the map, so that the picture never shows its edge. */
export const MARGIN = 32;
/** Tiles that a wood at the edge of the map goes on beyond it. */
export const WOOD_BEYOND = 5;

const FORD_SHALLOW = 0.17;
const FORD_DEEP = 0.46;
const BED_UNDER_BRIDGE = -1.2;

export interface Bridge {
	/** Tiles, x1 and y1 exclusive. */
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	alongX: boolean;
}

export interface Ground {
	map: GameMap;
	bridges: readonly Bridge[];
	/** Samples per row and column, margin included. */
	side: number;
	rows: number;
	/** Heights in metres, row by row, from tile `-MARGIN` on. */
	samples: Float32Array;
	/** Where figures stand: ground or bridge deck, in metres. */
	heightAt(x: number, y: number): number;
	/** Ground without bridges. */
	bedAt(x: number, y: number): number;
	terrainAt(x: number, y: number): Terrain;
}

const WATER = TERRAINS.indexOf("water");
const FORD = TERRAINS.indexOf("ford");
const BRIDGE = TERRAINS.indexOf("bridge");

export function terrainId(map: GameMap, x: number, y: number): number {
	const column = clamp(Math.floor(x), 0, map.width - 1);
	const row = clamp(Math.floor(y), 0, map.height - 1);
	return map.terrain[row * map.width + column] as number;
}

/** Connected bridge tiles and the direction that leads across the water. */
export function findBridges(map: GameMap): Bridge[] {
	const seen = new Uint8Array(map.terrain.length);
	const bridges: Bridge[] = [];
	for (let start = 0; start < map.terrain.length; start++) {
		if (map.terrain[start] !== BRIDGE || seen[start]) continue;
		const open = [start];
		seen[start] = 1;
		let x0 = map.width;
		let y0 = map.height;
		let x1 = 0;
		let y1 = 0;
		/** Water beside the tiles in x and in y direction. */
		let besideX = 0;
		let besideY = 0;
		for (let tile = open.pop(); tile !== undefined; tile = open.pop()) {
			const x = tile % map.width;
			const y = Math.floor(tile / map.width);
			x0 = Math.min(x0, x);
			y0 = Math.min(y0, y);
			x1 = Math.max(x1, x + 1);
			y1 = Math.max(y1, y + 1);
			for (const [dx, dy] of [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
			] as const) {
				const nx = x + dx;
				const ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
				const next = ny * map.width + nx;
				const kind = map.terrain[next];
				if (kind === WATER) {
					if (dx !== 0) besideX++;
					else besideY++;
				} else if (kind === BRIDGE && !seen[next]) {
					seen[next] = 1;
					open.push(next);
				}
			}
		}
		const alongX = besideX === besideY ? x1 - x0 >= y1 - y0 : besideY > besideX;
		bridges.push({ x0, y0, x1, y1, alongX });
	}
	return bridges;
}

/** Height of a cubic curve through b and c. */
function catmullRom(
	a: number,
	b: number,
	c: number,
	d: number,
	t: number,
): number {
	return (
		b +
		0.5 *
			t *
			(c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
	);
}

function smoothHeight(map: GameMap, x: number, y: number): number {
	const stride = map.width + 1;
	const column = Math.floor(x);
	const row = Math.floor(y);
	const at = (dx: number, dy: number): number =>
		map.heights[
			clamp(row + dy, 0, map.height) * stride + clamp(column + dx, 0, map.width)
		] as number;
	const line = (dy: number): number =>
		catmullRom(at(-1, dy), at(0, dy), at(1, dy), at(2, dy), x - column);
	return catmullRom(line(-1), line(0), line(1), line(2), y - row);
}

/** How far a point lies inside tiles of a kind, from 0 outside to 1. */
function inside(map: GameMap, kind: number, x: number, y: number): number {
	let sum = 0;
	for (const [dx, dy] of [
		[-0.5, -0.5],
		[0.49, -0.5],
		[-0.5, 0.49],
		[0.49, 0.49],
	] as const) {
		if (terrainId(map, x + dx, y + dy) === kind) sum++;
	}
	return sum / 4;
}

/** Tiles that the gravel of a ford reaches up and down the river at most. */
const FORD_REACH = 4;
const fordSurroundings = new WeakMap<Uint8Array, Uint8Array>();

/** 1 for every tile that the gravel of a ford can reach. */
function nearFords({ width, height, terrain }: GameMap): Uint8Array {
	const known = fordSurroundings.get(terrain);
	if (known) return known;
	const near = new Uint8Array(terrain.length);
	for (let tile = 0; tile < terrain.length; tile++) {
		if (terrain[tile] !== FORD) continue;
		const x = tile % width;
		const y = Math.floor(tile / width);
		const right = Math.min(width - 1, x + FORD_REACH);
		const bottom = Math.min(height - 1, y + FORD_REACH);
		for (let row = Math.max(0, y - FORD_REACH); row <= bottom; row++) {
			const left = Math.max(0, x - FORD_REACH);
			near.fill(1, row * width + left, row * width + right + 1);
		}
	}
	fordSurroundings.set(terrain, near);
	return near;
}

/**
 * How much of the shallow gravel bank of a ford lies at a point, from 0 to 1. The tiles of
 * the ford are covered whole; beyond them the bank runs out in tongues of different length.
 */
export function fordShare(map: GameMap, x: number, y: number): number {
	const column = clamp(Math.floor(x), 0, map.width - 1);
	const row = clamp(Math.floor(y), 0, map.height - 1);
	if (nearFords(map)[row * map.width + column] === 0) return 0;
	let nearest = FORD_REACH;
	for (let dy = -FORD_REACH; dy <= FORD_REACH; dy++) {
		for (let dx = -FORD_REACH; dx <= FORD_REACH; dx++) {
			const [tx, ty] = [column + dx, row + dy];
			if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
			if (map.terrain[ty * map.width + tx] !== FORD) continue;
			const away = Math.hypot(
				Math.max(tx - x, 0, x - tx - 1),
				Math.max(ty - y, 0, y - ty - 1),
			);
			nearest = Math.min(nearest, away);
		}
	}
	const tongue = smoothstep(
		0.28,
		0.56,
		fractalNoise(x * 0.95 + 11, y * 0.3 + 5, 2),
	);
	return smoothstep(2 + (FORD_REACH - 2) * tongue, 0, nearest);
}

/** Metres of water over the gravel: bars and runnels in the direction of the river. */
function fordDepth(x: number, y: number): number {
	const share = smoothstep(
		0.25,
		0.75,
		fractalNoise(x * 0.8 + 31, y * 0.45 + 17, 2),
	);
	return mix(FORD_SHALLOW, FORD_DEEP, share);
}

/** Height of the deck, `share` from 0 to 1 along the bridge. */
export function deckHeight(
	from: number,
	to: number,
	length: number,
	share: number,
): number {
	const rise = 0.9 + length * 0.05;
	return mix(from, to, share) + rise * 4 * share * (1 - share);
}

/** Tiles around a castle over which its level ground runs out into the land. */
const TERRACE = 3;

const known = new WeakMap<GameMap, Map<number, Ground>>();

/** Calculated once per map: the world and the drawn map need the same ground. */
export function groundOf(map: GameMap, castleSize: number): Ground {
	const sizes = known.get(map) ?? new Map<number, Ground>();
	known.set(map, sizes);
	const ground = sizes.get(castleSize) ?? createGround(map, castleSize);
	sizes.set(castleSize, ground);
	return ground;
}

/** `castleSize` in tiles levels the ground under the castles, so that no hill grows in a yard. */
export function createGround(map: GameMap, castleSize = 0): Ground {
	const side = (map.width + 2 * MARGIN) * SAMPLES_PER_TILE + 1;
	const rows = (map.height + 2 * MARGIN) * SAMPLES_PER_TILE + 1;
	const samples = new Float32Array(side * rows);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < side; column++) {
			const x = clamp(column / SAMPLES_PER_TILE - MARGIN, 0, map.width);
			const y = clamp(row / SAMPLES_PER_TILE - MARGIN, 0, map.height);
			let height = smoothHeight(map, x, y);
			const ford = fordShare(map, x, y);
			if (ford > 0) {
				// The banks stay as they are.
				const wet = smoothstep(0, -0.25, height);
				height = mix(height, -fordDepth(x, y), ford * wet);
			}
			const bridge = inside(map, BRIDGE, x, y);
			if (bridge > 0.9) height = Math.min(height, BED_UNDER_BRIDGE);
			samples[row * side + column] = height;
		}
	}
	if (castleSize > 0) {
		for (const castle of map.castles) {
			levelPlot(map, samples, side, castle, castleSize);
		}
	}

	const bedAt = (x: number, y: number): number => {
		const column = clamp((x + MARGIN) * SAMPLES_PER_TILE, 0, side - 1.001);
		const row = clamp((y + MARGIN) * SAMPLES_PER_TILE, 0, rows - 1.001);
		const c = Math.floor(column);
		const r = Math.floor(row);
		const u = column - c;
		const v = row - r;
		const i = r * side + c;
		const a = samples[i] as number;
		const b = samples[i + 1] as number;
		const d = samples[i + side] as number;
		const e = samples[i + side + 1] as number;
		return (a + (b - a) * u) * (1 - v) + (d + (e - d) * u) * v;
	};

	const bridges = findBridges(map);
	const decks = bridges.map((bridge) => bridgeEnds(bridge, bedAt));

	const heightAt = (x: number, y: number): number => {
		const bed = bedAt(x, y);
		for (let i = 0; i < bridges.length; i++) {
			const { x0, y0, x1, y1, alongX } = bridges[i] as Bridge;
			if (x < x0 || x > x1 || y < y0 || y > y1) continue;
			const { from, to, length } = decks[i] as BridgeEnds;
			const share = alongX ? (x - x0) / (x1 - x0) : (y - y0) / (y1 - y0);
			return Math.max(bed, deckHeight(from, to, length, share));
		}
		return bed;
	};

	return {
		map,
		bridges,
		side,
		rows,
		samples,
		heightAt,
		bedAt,
		terrainAt: (x, y) => TERRAINS[terrainId(map, x, y)] as Terrain,
	};
}

function levelPlot(
	map: GameMap,
	samples: Float32Array,
	side: number,
	castle: { x: number; y: number },
	size: number,
): void {
	const column = (castle.x + MARGIN) * SAMPLES_PER_TILE;
	const row = (castle.y + MARGIN) * SAMPLES_PER_TILE;
	const edge = size * SAMPLES_PER_TILE;
	let sum = 0;
	for (let r = 0; r <= edge; r++) {
		for (let c = 0; c <= edge; c++) {
			sum += samples[(row + r) * side + column + c] as number;
		}
	}
	const level = Math.max(0.5, sum / (edge + 1) ** 2);
	const reach = TERRACE * SAMPLES_PER_TILE;
	for (let r = -reach; r <= edge + reach; r++) {
		for (let c = -reach; c <= edge + reach; c++) {
			const x = castle.x + c / SAMPLES_PER_TILE;
			const y = castle.y + r / SAMPLES_PER_TILE;
			const at = (row + r) * side + column + c;
			const away =
				Math.hypot(Math.max(-c, 0, c - edge), Math.max(-r, 0, r - edge)) /
				SAMPLES_PER_TILE;
			const height = samples[at] as number;
			// Banks and river bed stay as they are.
			if (away > 0.5 && (height < 0.3 || nearWater(map, x, y))) continue;
			samples[at] = mix(level, height, smoothstep(0.5, TERRACE, away));
		}
	}
}

function nearWater(map: GameMap, x: number, y: number): boolean {
	for (const dx of [-1, 1]) {
		for (const dy of [-1, 1]) {
			const kind = terrainId(map, x + dx, y + dy);
			if (kind === WATER || kind === FORD || kind === BRIDGE) return true;
		}
	}
	return false;
}

export interface BridgeEnds {
	from: number;
	to: number;
	/** Metres. */
	length: number;
}

export function bridgeEnds(
	{ x0, y0, x1, y1, alongX }: Bridge,
	bedAt: (x: number, y: number) => number,
): BridgeEnds {
	const middleX = (x0 + x1) / 2;
	const middleY = (y0 + y1) / 2;
	const [from, to] = alongX
		? [bedAt(x0, middleY), bedAt(x1, middleY)]
		: [bedAt(middleX, y0), bedAt(middleX, y1)];
	return {
		from: Math.max(0.6, from),
		to: Math.max(0.6, to),
		length: (alongX ? x1 - x0 : y1 - y0) * 4,
	};
}

/** Share of water nearby, for reeds and banks: 0 on land, 1 amid the river. */
export function wetness(ground: Ground, x: number, y: number): number {
	return smoothstep(0.7, -0.4, ground.bedAt(x, y));
}
