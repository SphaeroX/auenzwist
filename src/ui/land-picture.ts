/**
 * What the drawn map shows and where. Everything comes from the land itself, so the same
 * picture serves the map of a match and the choice of a land before it. `land-paint.ts` draws it.
 */
import {
	FLOW,
	type GameMap,
	MARKETS,
	TERRAINS,
	type Terrain,
} from "../sim/protocol";
import { type Field, layOutFields } from "../world/fields";
import { groundOf, terrainId } from "../world/ground";
import { fractalNoise } from "../world/noise";
import { createRiver } from "../world/river";
import { finish, type Steps } from "../world/steps";
import { layOutWays } from "../world/ways";

/** Edge length of the picture in its own pixels: sharp up to 448 CSS pixels at ratio 2. */
export const PICTURE_SIDE = 896;
/** Edge length of a castle in tiles, by which ways and fields are laid out. */
const CASTLE = 8;

export interface Point {
	x: number;
	y: number;
}

export interface Glyph extends Point {
	/** 1 is the usual size. */
	scale: number;
}

export type Tree = Glyph & { isConifer: boolean };

export interface LandPlan {
	/** Closed lines around all water, crossings included. */
	shores: Point[][];
	/** Short strokes along the current. */
	waves: Point[][];
	ways: Point[][];
	fields: (Field & { scale: number })[];
	/** From the back to the front. */
	trees: Tree[];
	/** Trees for woods that a drawn castle hides, moved to its edge. */
	groves: Tree[];
	hills: Glyph[];
	/** Outcrops of stone and iron. */
	rocks: (Glyph & { isIron: boolean })[];
	bridges: (Point & { angle: number; half: number })[];
	/** Stepping stones, one list per ford. */
	fords: Point[][];
	markets: (Point & { name: (typeof MARKETS)[number] })[];
	/** Where the name of the river fits beside it. */
	riverName: Point | null;
}

const kindId = (kind: Terrain) => TERRAINS.indexOf(kind);
const WET = new Set((["water", "ford", "bridge"] as const).map(kindId));

/** `castles` are the north-west tiles of the castles that stand there. */
export const planPicture = (
	map: GameMap,
	castles: readonly Point[] = map.castles,
): LandPlan => finish(planSteps(map, castles));

/** The same with pauses, for the time while a match is set up. */
export function* planSteps(
	map: GameMap,
	castles: readonly Point[] = map.castles,
): Steps<LandPlan> {
	const ground = groundOf(map, CASTLE);
	/** Pixels per tile. */
	const scale = PICTURE_SIDE / Math.max(map.width, map.height);
	const toPicture = ({ x, y }: Point): Point => ({
		x: x * scale,
		y: y * scale,
	});
	const ways = layOutWays(ground, CASTLE).map((way) => way.map(toPicture));
	yield;
	const markets = (map.markets ?? []).map(({ x, y }, i) => ({
		...toPicture({ x: x + 0.5, y: y + 0.5 }),
		name: MARKETS[i] as (typeof MARKETS)[number],
	}));
	/** Places where nothing may stand in front of castles and markets. */
	const kept: Kept[] = [
		...castles.map((castle) => ({
			...toPicture({ x: castle.x + CASTLE / 2, y: castle.y + CASTLE / 2 }),
			room: CASTLE_ROOM,
		})),
		...markets.map(({ x, y }) => ({ x, y, room: MARKET_ROOM })),
	];
	/** Crests cover trees and fields without harm, but no sign. */
	const covered: Kept[] = [
		...kept,
		...castles.map((castle) => {
			const x = (castle.x + CASTLE / 2) * scale + CREST_AT.x;
			const y = (castle.y + CASTLE / 2) * scale + CREST_AT.y;
			return { x, y, room: CREST_ROOM };
		}),
	];
	const isFree = (spot: Point, gap = 0) =>
		!kept.some((other) => isInside(other, spot, gap));
	const fields = layOutFields(ground, CASTLE)
		.map((field) => ({ ...field, ...toPicture(field), scale }))
		.filter((field) => isFree(field, (field.halfLength * scale) / 2));
	yield;
	const hills = findHills(map, scale, (spot) => isFree(spot, 30));
	yield;
	const rocks = moveAside(findRocks(map, scale), covered, map, scale);
	const trees = standTrees(map, scale, ways, isFree);
	yield;
	const shores = yield* traceShores(map, scale);
	yield;
	const waves = drawWaves(map, scale);
	yield;
	const groves = plantGroves(map, scale, covered, trees, rocks);
	const riverName = nameRiver(map, scale, kept);
	yield;
	return {
		shores,
		waves,
		ways,
		fields,
		trees,
		groves,
		hills,
		rocks,
		bridges: ground.bridges.map(({ x0, y0, x1, y1, alongX }) => ({
			...toPicture({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }),
			angle: alongX ? 0 : Math.PI / 2,
			half: Math.max(17, (((alongX ? x1 - x0 : y1 - y0) + 1) * scale) / 2),
		})),
		fords: findFords(map).map((tiles) => layStones(tiles, scale)),
		markets,
		riverName,
	};
}

/** Pixels from the middle of a drawn castle or market to its edges. */
interface Room {
	left: number;
	right: number;
	top: number;
	bottom: number;
}
type Kept = Point & { room: Room };
const CASTLE_ROOM: Room = { left: 54, right: 60, top: 58, bottom: 34 };
/** The crest that `minimap.ts` draws at the upper left of a castle. */
const CREST_AT: Point = { x: -58, y: -34 };
const CREST_ROOM: Room = { left: 22, right: 22, top: 26, bottom: 26 };
const MARKET_ROOM: Room = { left: 27, right: 27, top: 27, bottom: 27 };

function isInside({ x, y, room }: Kept, spot: Point, gap = 0): boolean {
	return (
		spot.x > x - room.left - gap &&
		spot.x < x + room.right + gap &&
		spot.y > y - room.top - gap &&
		spot.y < y + room.bottom + gap
	);
}

/** Pixels between two signs, from a sign to the edge of the picture and to a castle. */
const SIGNS_APART = 24;
/** The same between a grove and the signs placed before it, which it must not cover. */
const GROVE_APART = 36;
const SIGN_EDGE = 16;
const SIGN_GAP = 8;

/**
 * Signs that a castle or market would hide move to the nearest free place at its edge. On a
 * large land a drawn castle covers far more ground than the real one, and what lies there is
 * needed first.
 */
function moveAside<Sign extends Point>(
	signs: readonly Sign[],
	kept: readonly Kept[],
	map: GameMap,
	scale: number,
	others: readonly Point[] = [],
): Sign[] {
	const isHidden = (spot: Point) =>
		kept.some((other) => isInside(other, spot, SIGN_GAP - 1));
	const placed: Sign[] = signs.filter((sign) => !isHidden(sign));
	for (const sign of signs) {
		const hidden = kept.find((other) => isInside(other, sign, SIGN_GAP - 1));
		if (!hidden) continue;
		let best: Point = sign;
		let least = Number.POSITIVE_INFINITY;
		for (const spot of around(hidden)) {
			const isOnPicture = [spot.x, spot.y].every(
				(side) => side > SIGN_EDGE && side < PICTURE_SIDE - SIGN_EDGE,
			);
			const isCrowded =
				placed.some((other) => apart(other, spot) < SIGNS_APART) ||
				others.some((other) => apart(other, spot) < GROVE_APART);
			if (!isOnPicture || isCrowded || isHidden(spot)) continue;
			const isWet = WET.has(terrainId(map, spot.x / scale, spot.y / scale));
			// Rather a little farther away than in the river.
			const cost = apart(sign, spot) + (isWet ? 60 : 0);
			if (cost < least) [best, least] = [spot, cost];
		}
		placed.push({ ...sign, x: best.x, y: best.y });
	}
	return placed.sort((a, b) => a.y - b.y);
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Places along the edge of a castle or market. */
function around({ x, y, room }: Kept): Point[] {
	const step = 6;
	const [left, right] = [x - room.left - SIGN_GAP, x + room.right + SIGN_GAP];
	const [top, bottom] = [y - room.top - SIGN_GAP, y + room.bottom + SIGN_GAP];
	const spots: Point[] = [];
	for (let at = left; at <= right; at += step) {
		spots.push({ x: at, y: top }, { x: at, y: bottom });
	}
	for (let at = top; at <= bottom; at += step) {
		spots.push({ x: left, y: at }, { x: right, y: at });
	}
	return spots;
}

/** Trees of a grove around its middle, in pixels. */
const GROVE = [
	[-8, -3],
	[7, -1],
	[-1, 6],
] as const;

/** A small grove at the edge of a castle for every wood of which nothing else would show. */
function plantGroves(
	map: GameMap,
	scale: number,
	kept: readonly Kept[],
	trees: readonly Tree[],
	rocks: readonly Point[],
): Tree[] {
	const hidden: Point[] = [];
	for (const tiles of groupsOf(map, kindId("forest"))) {
		const middle = middleOf(tiles, scale);
		if (!kept.some((other) => isInside(other, middle, SIGN_GAP - 1))) continue;
		const own = new Set(tiles.map(({ x, y }) => y * map.width + x));
		const shown = trees.filter(({ x, y }) =>
			own.has(Math.floor(y / scale) * map.width + Math.floor(x / scale)),
		);
		if (shown.length < GROVE.length) hidden.push(middle);
	}
	return moveAside(hidden, kept, map, scale, rocks)
		.flatMap(({ x, y }, i) =>
			GROVE.map(([dx, dy], k) => ({
				x: x + dx,
				y: y + dy,
				scale: 1 + 0.1 * jitter(i, k, 9),
				isConifer: jitter(i, k, 10) > 0,
			})),
		)
		.sort((a, b) => a.y - b.y);
}

/** Tiles by which the water runs on beyond the land, so that no shore lies on its edge. */
const BEYOND = 3;

/** Rows of a large land between two pauses. */
const ROWS_AT_ONCE = 64;

/** Lines where the land meets the water, smoothed. */
function* traceShores(map: GameMap, scale: number): Steps<Point[][]> {
	const side = map.width + 2 * BEYOND + 2;
	const rows = map.height + 2 * BEYOND + 2;
	/** Middle of the first tile in tiles of the land. */
	const first = -BEYOND - 1 + 0.5;
	const isWet = (column: number, row: number): number => {
		// Dry all around, or the lines would stay open.
		if (column < 1 || row < 1 || column > side - 2 || row > rows - 2) return 0;
		const kind = terrainId(map, column - BEYOND - 1, row - BEYOND - 1);
		return WET.has(kind) ? 1 : 0;
	};
	const level = new Float32Array(side * rows);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < side; column++) {
			let sum = 4 * isWet(column, row);
			for (const [dx, dy, weight] of BLUR) {
				sum += weight * isWet(column + dx, row + dy);
			}
			level[row * side + column] = sum / 16 - 0.47;
		}
		if (row % ROWS_AT_ONCE === ROWS_AT_ONCE - 1) yield;
	}
	// Marching squares; every crossing of an edge has one number.
	const next = new Map<number, number>();
	const points = new Map<number, Point>();
	const crossing = (column: number, row: number, isDown: boolean): number => {
		const at = row * side + column;
		const key = at * 2 + (isDown ? 1 : 0);
		if (!points.has(key)) {
			const a = level[at] as number;
			const b = level[isDown ? at + side : at + 1] as number;
			const share = a / (a - b);
			points.set(key, {
				x: (first + column + (isDown ? 0 : share)) * scale,
				y: (first + row + (isDown ? share : 0)) * scale,
			});
		}
		return key;
	};
	for (let row = 0; row < rows - 1; row++) {
		for (let column = 0; column < side - 1; column++) {
			const at = row * side + column;
			const isIn = [at, at + 1, at + side + 1, at + side].map(
				(corner) => (level[corner] as number) > 0,
			);
			const edges = [
				() => crossing(column, row, false),
				() => crossing(column + 1, row, true),
				() => crossing(column, row + 1, false),
				() => crossing(column, row, true),
			];
			// Around the square: every way in is joined to the way out before it.
			const into: number[] = [];
			const out: number[] = [];
			for (let i = 0; i < 4; i++) {
				const [a, b] = [isIn[i], isIn[(i + 1) % 4]];
				if (!a && b) into.push(i);
				if (a && !b) out.push(i);
			}
			for (const [k, start] of into.entries()) {
				// With two corners across each other the water between them stays joined.
				const end = out[(k + (out.length > 1 ? 1 : 0)) % out.length] as number;
				const from = (edges[start] as () => number)();
				next.set(from, (edges[end] as () => number)());
			}
		}
		if (row % ROWS_AT_ONCE === ROWS_AT_ONCE - 1) yield;
	}
	const lines: Point[][] = [];
	for (const start of [...next.keys()]) {
		const line: Point[] = [];
		for (let at: number | undefined = start; at !== undefined; ) {
			const following = next.get(at);
			if (following === undefined) break;
			next.delete(at);
			line.push(points.get(at) as Point);
			at = following;
		}
		if (line.length > 4) lines.push(smoothRing(smoothRing(line)));
	}
	return lines;
}

const BLUR = [
	[-1, -1, 1],
	[0, -1, 2],
	[1, -1, 1],
	[-1, 0, 2],
	[1, 0, 2],
	[-1, 1, 1],
	[0, 1, 2],
	[1, 1, 1],
] as const;

function smoothRing(ring: readonly Point[]): Point[] {
	return ring.map((point, i) => {
		const before = ring[(i + ring.length - 1) % ring.length] as Point;
		const after = ring[(i + 1) % ring.length] as Point;
		return {
			x: (before.x + 2 * point.x + after.x) / 4,
			y: (before.y + 2 * point.y + after.y) / 4,
		};
	});
}

/** Strokes that follow the current for a few tiles. */
function drawWaves(map: GameMap, scale: number): Point[][] {
	const river = createRiver(groundOf(map, CASTLE));
	const waves: Point[][] = [];
	/** Pixels between two strokes, whatever the size of the land. */
	const step = Math.max(1, Math.round(15 / scale));
	for (let row = 0; row < map.height; row += step) {
		for (let column = 0; column < map.width; column += step) {
			let x = column + 0.5 + jitter(column, row, 1) * step * 0.4;
			let y = row + 0.5 + jitter(column, row, 2) * step * 0.4;
			if (!isOpenWater(map, x, y) || jitter(column, row, 3) < -0.1) continue;
			const wave: Point[] = [];
			const length = (22 + 12 * jitter(column, row, 4)) / scale;
			for (let gone = 0; gone < length; gone += 0.5) {
				if (!isOpenWater(map, x, y)) break;
				wave.push({ x: x * scale, y: y * scale });
				const dx = river.along(x + 0.5, y) - river.along(x - 0.5, y);
				const dy = river.along(x, y + 0.5) - river.along(x, y - 0.5);
				const steep = Math.hypot(dx, dy) || 1;
				x += (0.5 * dx) / steep;
				y += (0.5 * dy) / steep;
			}
			if (wave.length > 2) waves.push(wave);
		}
	}
	return waves;
}

function isOpenWater(map: GameMap, x: number, y: number): boolean {
	if (x < 0 || y < 0 || x > map.width || y > map.height) return false;
	return [
		[-0.8, 0],
		[0.8, 0],
		[0, -0.8],
		[0, 0.8],
	].every(
		([dx = 0, dy = 0]) => terrainId(map, x + dx, y + dy) === kindId("water"),
	);
}

/** From -1 to 1, always the same for a place. */
function jitter(x: number, y: number, kind: number): number {
	const wild = Math.sin(x * 127.1 + y * 311.7 + kind * 74.7) * 43_758.5453;
	return (wild - Math.floor(wild)) * 2 - 1;
}

/** Pixels between two trees, across and down. */
const TREE_STEP = [15, 11] as const;

function standTrees(
	map: GameMap,
	scale: number,
	ways: readonly Point[][],
	isFree: (spot: Point, gap?: number) => boolean,
): LandPlan["trees"] {
	const trees: LandPlan["trees"] = [];
	const [stepX, stepY] = TREE_STEP;
	const trodden = new Set<string>();
	const square = ({ x, y }: Point) =>
		`${Math.floor(x / 9)},${Math.floor(y / 9)}`;
	for (const point of ways.flat()) trodden.add(square(point));
	for (let row = 0; row * stepY < PICTURE_SIDE; row++) {
		for (let column = 0; column * stepX < PICTURE_SIDE; column++) {
			const spot = {
				x: (column + (row % 2) / 2 + 0.3 * jitter(column, row, 5)) * stepX,
				y: (row + 0.3 * jitter(column, row, 6)) * stepY,
			};
			if (spot.x < 0 || spot.y < 0) continue;
			const [x, y] = [spot.x / scale, spot.y / scale];
			if (x >= map.width || y >= map.height) continue;
			if (terrainId(map, x, y) !== kindId("forest")) continue;
			// The trunk stands here, the crown rises over what lies behind.
			if (!isFree(spot) || trodden.has(square(spot))) continue;
			const dark = fractalNoise(x * 0.12 + 20, y * 0.12 + 60, 2);
			trees.push({
				...spot,
				scale: 1 + 0.14 * jitter(column, row, 7),
				isConifer: dark + 0.12 * jitter(column, row, 8) > 0.5,
			});
		}
	}
	return trees.sort((a, b) => a.y - b.y);
}

const MOST_HILLS = 14;
/** Pixels between two hills. */
const HILLS_APART = 105;

/** The highest places of the open land, some way apart. */
function findHills(
	map: GameMap,
	scale: number,
	isFree: (spot: Point) => boolean,
): Glyph[] {
	const stride = map.width + 1;
	let sum = 0;
	let highest = 0;
	for (const height of map.heights) {
		sum += height;
		highest = Math.max(highest, height);
	}
	const mean = sum / map.heights.length;
	const least = mean + (highest - mean) * 0.45;
	const spots: (Point & { height: number })[] = [];
	const edge = Math.ceil(40 / scale);
	for (let y = edge; y < map.height - edge / 2; y++) {
		for (let x = edge; x < map.width - edge; x++) {
			const height = map.heights[y * stride + x] as number;
			if (height < least) continue;
			const isOpen = [-4, 0, 4].every(
				(dx) => terrainId(map, x + dx, y) === kindId("grass"),
			);
			if (isOpen) spots.push({ x: x * scale, y: y * scale, height });
		}
	}
	spots.sort((a, b) => b.height - a.height);
	const hills: Glyph[] = [];
	for (const { x, y, height } of spots) {
		if (hills.length === MOST_HILLS) break;
		if (!isFree({ x, y })) continue;
		if (
			hills.some((other) => Math.hypot(other.x - x, other.y - y) < HILLS_APART)
		)
			continue;
		const share = (height - least) / (highest - least || 1);
		hills.push({ x, y, scale: 0.75 + 0.45 * share });
	}
	return hills.sort((a, b) => a.y - b.y);
}

function findRocks(map: GameMap, scale: number): LandPlan["rocks"] {
	const rocks: LandPlan["rocks"] = [];
	for (const [kind, isIron] of [
		["stone", false],
		["iron", true],
	] as const) {
		for (const tiles of groupsOf(map, kindId(kind))) {
			rocks.push({ ...middleOf(tiles, scale), scale: 1, isIron });
		}
	}
	return rocks.sort((a, b) => a.y - b.y);
}

const findFords = (map: GameMap) => groupsOf(map, kindId("ford"));

/** Connected tiles of a kind. */
function groupsOf(map: GameMap, kind: number): Point[][] {
	const { width, height, terrain } = map;
	const seen = new Uint8Array(terrain.length);
	const groups: Point[][] = [];
	for (let row = 0; row < height; row++) {
		for (let column = 0; column < width; column++) {
			if (terrain[row * width + column] !== kind) continue;
			if (seen[row * width + column]) continue;
			seen[row * width + column] = 1;
			const group: Point[] = [{ x: column, y: row }];
			for (const { x, y } of group) {
				for (let dy = -1; dy <= 1; dy++) {
					for (let dx = -1; dx <= 1; dx++) {
						const [nx, ny] = [x + dx, y + dy];
						if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
						const next = ny * width + nx;
						if (seen[next] || terrain[next] !== kind) continue;
						seen[next] = 1;
						group.push({ x: nx, y: ny });
					}
				}
			}
			groups.push(group);
		}
	}
	return groups;
}

function middleOf(tiles: readonly Point[], scale: number): Point {
	const sum = tiles.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }));
	return {
		x: (sum.x / tiles.length + 0.5) * scale,
		y: (sum.y / tiles.length + 0.5) * scale,
	};
}

/** A row of stones across the water, along the longer axis of the ford's tiles. */
function layStones(tiles: readonly Point[], scale: number): Point[] {
	const middle = middleOf(tiles, scale);
	let [xx, xy, yy] = [0, 0, 0];
	for (const { x, y } of tiles) {
		const dx = (x + 0.5) * scale - middle.x;
		const dy = (y + 0.5) * scale - middle.y;
		xx += dx * dx;
		xy += dx * dy;
		yy += dy * dy;
	}
	const angle = Math.atan2(2 * xy, xx - yy) / 2;
	const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
	const along = tiles.map(
		({ x, y }) =>
			((x + 0.5) * scale - middle.x) * cos +
			((y + 0.5) * scale - middle.y) * sin,
	);
	const half = Math.max(8, Math.max(...along));
	const count = Math.max(3, Math.round((2 * half) / 9) + 1);
	return Array.from({ length: count }, (_, i) => {
		const at = -half + (2 * half * i) / (count - 1);
		const off = i % 2 === 0 ? 2 : -2;
		return {
			x: middle.x + cos * at - sin * off,
			y: middle.y + sin * at + cos * off,
		};
	});
}

/** Beside the river, far from castles, markets and the edge. */
function nameRiver(
	map: GameMap,
	scale: number,
	kept: readonly Point[],
): Point | null {
	let best: Point | null = null;
	let widest = 0;
	/** Tiles from the bank to the middle: a brook has fewer, a lake more. */
	const broad = 2.4;
	const river = createRiver(groundOf(map, CASTLE));
	const edge = Math.ceil(80 / scale);
	for (let y = edge; y < map.height - edge; y++) {
		for (let x = edge; x < map.width - edge; x++) {
			if (!isOpenWater(map, x + 0.5, y + 0.5)) continue;
			// Amid the river itself, not on a brook and not on a lake.
			const off = river.offMiddle(x + 0.5, y + 0.5);
			if (off > -broad || off < -5) continue;
			if (map.flow?.[y * map.width + x] === FLOW.end) continue;
			const spot = { x: (x + 0.5) * scale, y: (y + 0.5) * scale };
			const room = Math.min(
				...kept.map((other) => Math.hypot(other.x - spot.x, other.y - spot.y)),
			);
			if (room <= widest) continue;
			const beside = findRoom(map, scale, spot, -off);
			if (!beside) continue;
			widest = room;
			best = beside;
		}
	}
	return best;
}

/** Half width and half height of the name of the river in pixels. */
const NAME = [38, 16] as const;

/** Dry ground beside a point of the river for its name, at best without woods. */
function findRoom(
	map: GameMap,
	scale: number,
	spot: Point,
	tilesToBank: number,
): Point | null {
	let best: Point | null = null;
	let fewest = Number.POSITIVE_INFINITY;
	for (let turn = 0; turn < 8; turn++) {
		const angle = (turn * Math.PI) / 4;
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
		const away =
			tilesToBank * scale + 12 + Math.hypot(cos * NAME[0], sin * NAME[1]);
		const middle = { x: spot.x + cos * away, y: spot.y + sin * away };
		let woods = 0;
		for (const dx of [-1, -0.5, 0, 0.5, 1]) {
			for (const dy of [-1, 0, 1]) {
				const x = (middle.x + dx * NAME[0]) / scale;
				const y = (middle.y + dy * NAME[1]) / scale;
				const kind = terrainId(map, x, y);
				if (WET.has(kind)) woods = Number.POSITIVE_INFINITY;
				else if (kind === kindId("forest")) woods++;
			}
		}
		if (woods >= fewest) continue;
		fewest = woods;
		best = middle;
	}
	return best;
}
