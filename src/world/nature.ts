/** Where trees, rocks and reeds stand. Decoration only; the simulation knows tiles. */

import {
	METERS_PER_TILE,
	type StandingBuilding,
	TERRAINS,
} from "../sim/protocol";
import { type CropSpot, cropAt, type Field, layOutFields } from "./fields";
import {
	fordShare,
	type Ground,
	MARGIN,
	terrainId,
	WOOD_BEYOND,
} from "./ground";
import { isOnMarket, layOutMarkets } from "./markets";
import { layOutMeadows } from "./meadows";
import { createRandom, fractalNoise, mix } from "./noise";
import { Scatter } from "./scatter";
import { distanceToWays, layOutWays } from "./ways";
import type { SizeOf } from "./wear";

export interface Nature {
	conifers: Scatter;
	broadleaves: Scatter;
	bushes: Scatter;
	rocks: Scatter;
	reeds: Scatter;
	/** Standing corn on the strip fields. */
	crops: Scatter;
	flowers: Scatter;
	haystacks: Scatter;
	sheep: Scatter;
	/** Lengths of a pasture fence. */
	fences: Scatter;
	/** Market crosses, in the order of the markets, and the stalls around them. */
	crosses: Scatter;
	stalls: Scatter;
}

type Color = readonly [number, number, number];
const NEEDLES: readonly [Color, Color] = [
	[0.25, 0.35, 0.23],
	[0.36, 0.46, 0.28],
];
const LEAVES: readonly [Color, Color] = [
	[0.37, 0.46, 0.21],
	[0.6, 0.61, 0.29],
];
export const REED: readonly [Color, Color] = [
	[0.46, 0.57, 0.28],
	[0.7, 0.71, 0.42],
];
const LIMESTONE: readonly [Color, Color] = [
	[0.74, 0.71, 0.64],
	[0.9, 0.87, 0.79],
];
const IRONSTONE: readonly [Color, Color] = [
	[0.55, 0.33, 0.22],
	[0.72, 0.5, 0.36],
];

const WHEAT: readonly [Color, Color] = [
	[0.86, 0.74, 0.44],
	[0.97, 0.86, 0.56],
];
const YOUNG_CORN: readonly [Color, Color] = [
	[0.42, 0.55, 0.25],
	[0.52, 0.64, 0.31],
];

const FOREST = TERRAINS.indexOf("forest");
const STONE = TERRAINS.indexOf("stone");
const IRON = TERRAINS.indexOf("iron");
const GRASS = TERRAINS.indexOf("grass");

/** Beyond this distance bushes and reeds are left out, in metres. */
const SMALL_THINGS = 190;

/** The same for flowers, which are smaller still, and for sheep. */
const FLOWERS_VISIBLE = 130;
const SHEEP_VISIBLE = 320;

const PETALS: readonly (readonly [Color, Color])[] = [
	[
		[0.9, 0.88, 0.8],
		[0.98, 0.95, 0.88],
	],
	[
		[0.85, 0.68, 0.2],
		[0.93, 0.78, 0.32],
	],
	[
		[0.42, 0.42, 0.72],
		[0.56, 0.52, 0.78],
	],
	[
		[0.7, 0.24, 0.16],
		[0.78, 0.34, 0.24],
	],
];
const WOOL: readonly [Color, Color] = [
	[0.74, 0.69, 0.59],
	[0.92, 0.88, 0.78],
];
const HAY: readonly [Color, Color] = [
	[0.88, 0.86, 0.8],
	[1.04, 1, 0.92],
];
/** Bleached and undyed cloth: markets belong to nobody. */
const AWNING: readonly [Color, Color] = [
	[0.86, 0.78, 0.6],
	[1, 0.97, 0.9],
];
const FIELD_STONE: readonly [Color, Color] = [
	[0.6, 0.59, 0.54],
	[0.76, 0.73, 0.66],
];

/** Trees and bushes keep this many tiles away from the middle of a way. */
const WAY_CLEAR = 1.1;
/** The same amid woods, where the trees stand close. */
const WOOD_WAY_CLEAR = 0.75;

/** Trees per tile of forest. */
const DENSITY = 1.2;
/** Tiles around a bridge without trees. */
const BRIDGE_CLEAR = 2.2;
/** Metres between tufts of corn. */
const CROP_STEP = 1.15;

export function plantNature(ground: Ground, castleSize = 4): Nature {
	const { map } = ground;
	const random = createRandom(map.width * 7 + map.height + (map.seed ?? 0));
	const nature: Nature = {
		conifers: new Scatter(5.2),
		broadleaves: new Scatter(4.4),
		bushes: new Scatter(1.1, SMALL_THINGS),
		rocks: new Scatter(1.2),
		reeds: new Scatter(1.3, SMALL_THINGS),
		crops: new Scatter(1, SMALL_THINGS),
		flowers: new Scatter(0.6, FLOWERS_VISIBLE),
		haystacks: new Scatter(2.2),
		sheep: new Scatter(0.9, SHEEP_VISIBLE),
		fences: new Scatter(1.6, SHEEP_VISIBLE),
		crosses: new Scatter(2.2),
		stalls: new Scatter(1.9),
	};
	const ways = layOutWays(ground, castleSize);
	const isOnWay = (x: number, y: number): boolean => {
		const isWood = terrainId(map, x, y) === FOREST;
		const clear = isWood ? WOOD_WAY_CLEAR : WAY_CLEAR;
		return distanceToWays(ways, x, y, clear) < clear;
	};
	const fields = layOutFields(ground, castleSize);
	const isField = (x: number, y: number): boolean =>
		fields.some((field) => cropAt(field, x, y) !== null);
	const markets = layOutMarkets(ground);
	const put = (
		scatter: Scatter,
		x: number,
		y: number,
		scale: number,
		[from, to]: readonly [Color, Color],
		sink = 0,
	): void => {
		const share = random();
		scatter.add(
			x * METERS_PER_TILE,
			ground.bedAt(x, y) - sink,
			y * METERS_PER_TILE,
			random() * 2 * Math.PI,
			scale,
			[
				mix(from[0], to[0], share),
				mix(from[1], to[1], share),
				mix(from[2], to[2], share),
			],
		);
	};
	const bush = (x: number, y: number, scale: number): void => {
		if (!isBesideBridge(ground, x, y, 1) && !isOnWay(x, y)) {
			put(nature.bushes, x, y, scale, LEAVES);
		}
	};
	const tree = (x: number, y: number): void => {
		if (isBesideBridge(ground, x, y, BRIDGE_CLEAR) || isOnWay(x, y)) return;
		const dark = fractalNoise(x * 0.12 + 20, y * 0.12 + 60, 2);
		// Stands of spruce and of oak and beech, mixed where they meet and at the edges.
		const mixed = isEdge(map, x, y) ? 0.42 : 0.2;
		if (dark + (random() - 0.5) * mixed > (mixed > 0.3 ? 0.54 : 0.5)) {
			put(nature.conifers, x, y, 0.72 + 0.6 * random(), NEEDLES);
		} else {
			put(nature.broadleaves, x, y, 0.72 + 0.5 * random(), LEAVES);
		}
	};

	for (let row = -MARGIN; row < map.height + MARGIN; row++) {
		for (let column = -MARGIN; column < map.width + MARGIN; column++) {
			const kind = terrainId(map, column, row);
			const outside = Math.max(
				-column,
				-row,
				column - map.width + 1,
				row - map.height + 1,
			);
			const bed = ground.bedAt(column + 0.5, row + 0.5);
			const wood = fractalNoise(column * 0.07 + 9, row * 0.07 + 5, 3);
			const x = column + random();
			const y = row + random();
			const isWood = kind === FOREST && outside <= WOOD_BEYOND;
			if (outside > 0 && !isWood) {
				// Woods around the map hide its edge.
				if (bed > 0.7 && wood + outside * 0.02 > 0.56 && random() < 0.75) {
					tree(x, y);
				}
			} else if (isWood) {
				for (let count = DENSITY + random(); count >= 1; count--) {
					const px = column + random();
					const py = row + random();
					if (ground.bedAt(px, py) > 0.25) tree(px, py);
				}
				if (random() < (isEdge(map, column, row) ? 0.45 : 0.12))
					bush(x, y, 0.8 + random() * 0.6);
			} else if (kind === STONE || kind === IRON) {
				const colors = kind === STONE ? LIMESTONE : IRONSTONE;
				put(nature.rocks, x, y, 0.8 + 0.9 * random(), colors, 0.15);
				for (let i = 0; i < 3; i++) {
					const scale = 0.2 + 0.45 * random() ** 2;
					put(
						nature.rocks,
						column + random(),
						row + random(),
						scale,
						colors,
						0.05,
					);
				}
			} else if (kind === GRASS) {
				if (isField(x, y) || isOnMarket(ground, x, y)) continue;
				if (random() < 0.012 && bed > 0.8) tree(x, y);
				else if (random() < 0.018) {
					bush(x, y, 0.6 + random() * 0.7);
				} else if (random() < 0.05 && !isOnWay(x, y)) {
					put(nature.rocks, x, y, 0.12 + 0.3 * random() ** 2, LIMESTONE, 0.02);
				}
			}

			// Reeds in clusters where the water is shallow.
			if (bed < 1.2 && bed > -1.6 && kind !== TERRAINS.indexOf("ford")) {
				const cluster = fractalNoise(column * 0.35 + 3, row * 0.35 + 70, 2);
				for (let i = 0; i < 7; i++) {
					const px = column + random();
					const py = row + random();
					const height = ground.bedAt(px, py);
					if (height > 0.3 || height < -0.5) continue;
					if (isBesideBridge(ground, px, py, 1)) continue;
					if (cluster > 0.52) {
						put(nature.reeds, px, py, 0.65 + 0.6 * random(), REED);
					} else if (random() < 0.13) {
						put(nature.rocks, px, py, 0.15 + 0.3 * random(), LIMESTONE, 0.03);
					}
				}
			}
		}
	}
	for (const field of fields) sow(nature.crops, ground, field, random);

	const meadows = layOutMeadows(ground, castleSize, fields, ways);
	const place = (
		scatter: Scatter,
		{ x, y, yaw, scale }: (typeof meadows.sheep)[number],
		[from, to]: readonly [Color, Color],
		sink = 0,
	): void => {
		const share = random();
		scatter.add(
			x * METERS_PER_TILE,
			ground.bedAt(x, y) - sink,
			y * METERS_PER_TILE,
			yaw,
			scale,
			[
				mix(from[0], to[0], share),
				mix(from[1], to[1], share),
				mix(from[2], to[2], share),
			],
		);
	};
	for (const spot of meadows.sheep) place(nature.sheep, spot, WOOL);
	for (const spot of meadows.haystacks) place(nature.haystacks, spot, HAY);
	for (const spot of meadows.fences) place(nature.fences, spot, HAY);
	for (const spot of markets.crosses) place(nature.crosses, spot, HAY);
	for (const spot of markets.stalls) place(nature.stalls, spot, AWNING);
	for (const spot of meadows.bushes) place(nature.bushes, spot, LEAVES);
	for (const spot of meadows.rocks) {
		place(nature.rocks, spot, FIELD_STONE, spot.scale * 0.3);
	}
	for (const spot of meadows.flowers) {
		const petals = PETALS[spot.kind % PETALS.length] as (typeof PETALS)[number];
		place(nature.flowers, spot, petals);
	}
	layFordStones(ground, random, (x, y, scale) =>
		put(nature.rocks, x, y, scale, FIELD_STONE, scale * 0.35),
	);
	return nature;
}

/** Stones where the gravel of a ford runs out into deep water; the ford itself stays open. */
function layFordStones(
	ground: Ground,
	random: () => number,
	lay: (x: number, y: number, scale: number) => void,
): void {
	const { map } = ground;
	for (let row = 0; row < map.height; row++) {
		for (let column = 0; column < map.width; column++) {
			if (ground.terrainAt(column, row) !== "water") continue;
			for (let i = 0; i < 2; i++) {
				const x = column + random();
				const y = row + random();
				const scale = 0.22 + 0.42 * random() ** 2;
				const share = fordShare(map, x, y);
				if (share < 0.45 || share > 0.97 || ground.bedAt(x, y) < -0.6) continue;
				lay(x, y, scale);
			}
		}
	}
}

/** The ways onto a bridge stay open: squads gather and fight there. */
function isBesideBridge(
	{ bridges }: Ground,
	x: number,
	y: number,
	reach: number,
): boolean {
	return bridges.some(
		({ x0, y0, x1, y1 }) =>
			Math.max(x0 - x, x - x1, 0) + Math.max(y0 - y, y - y1, 0) < reach,
	);
}

/** Forest tiles with open land beside them. */
function isEdge(map: Ground["map"], x: number, y: number): boolean {
	return (
		terrainId(map, x - 1, y) !== FOREST ||
		terrainId(map, x + 1, y) !== FOREST ||
		terrainId(map, x, y - 1) !== FOREST ||
		terrainId(map, x, y + 1) !== FOREST
	);
}

/** Rows of tufts along the strips. Ploughed strips stay bare. */
function sow(
	crops: Scatter,
	ground: Ground,
	field: Field,
	random: () => number,
): void {
	const step = CROP_STEP / METERS_PER_TILE;
	const yaw = -Math.atan2(field.sin, field.cos);
	const { halfLength, halfWidth } = field;
	for (let along = -halfLength; along < halfLength; along += step) {
		for (let across = -halfWidth; across < halfWidth; across += step) {
			const a = along + (random() - 0.5) * step * 0.5;
			const x = field.x + field.cos * a - field.sin * across;
			const y = field.y + field.sin * a + field.cos * across;
			const spot: CropSpot | null = cropAt(field, x, y);
			if (!spot || spot.crop === "furrow" || spot.share < 0.35) continue;
			const [from, to] = spot.crop === "wheat" ? WHEAT : YOUNG_CORN;
			const share = random();
			crops.add(
				x * METERS_PER_TILE,
				ground.bedAt(x, y),
				y * METERS_PER_TILE,
				yaw + (random() - 0.5) * 0.2,
				(spot.crop === "wheat" ? 1 : 0.55) * (0.8 + 0.35 * random()),
				[
					mix(from[0], to[0], share),
					mix(from[1], to[1], share),
					mix(from[2], to[2], share),
				],
			);
		}
	}
}

/** Why something is left out; both can be true. */
const ON_PLOT = 1;
const ON_WAY = 2;

/** Leaves out what stands on built ways. Call it again after `clearPlots`. */
export function clearWays(
	nature: Nature,
	{ width, height }: { width: number; height: number },
	tiles: readonly { x: number; y: number }[],
): void {
	const isWay = new Uint8Array(width * height);
	for (const { x, y } of tiles) isWay[y * width + x] = ON_WAY;
	for (const { hidden, x, z, count } of Object.values(nature) as Scatter[]) {
		for (let i = 0; i < count; i++) {
			const column = Math.floor((x[i] as number) / METERS_PER_TILE);
			const row = Math.floor((z[i] as number) / METERS_PER_TILE);
			const isInside =
				column >= 0 && row >= 0 && column < width && row < height;
			const way = isInside ? (isWay[row * width + column] as number) : 0;
			hidden[i] = ((hidden[i] as number) & ON_PLOT) | way;
		}
	}
}

/** Hides what stands on or right beside a plot or on the tile of a wall. */
export function clearPlots(
	nature: Nature,
	buildings: readonly StandingBuilding[],
	sizeOf: SizeOf = () => 2,
	walls: readonly { x: number; y: number }[] = [],
): void {
	const key = (x: number, y: number) => y * 4096 + x;
	const taken = new Set(walls.map(({ x, y }) => key(x, y)));
	const isTaken = (x: number, y: number) =>
		taken.has(key(Math.floor(x), Math.floor(y)));
	for (const scatter of Object.values(nature) as Scatter[]) {
		scatter.hidden.fill(0);
		if (taken.size > 0) {
			const gap = scatter.radius > 3 ? 0.4 : 0;
			for (let i = 0; i < scatter.count; i++) {
				const x = (scatter.x[i] as number) / METERS_PER_TILE;
				const y = (scatter.z[i] as number) / METERS_PER_TILE;
				const isHidden =
					isTaken(x, y) ||
					(gap > 0 &&
						(isTaken(x - gap, y - gap) ||
							isTaken(x + gap, y - gap) ||
							isTaken(x - gap, y + gap) ||
							isTaken(x + gap, y + gap)));
				if (isHidden) scatter.hidden[i] = ON_PLOT;
			}
		}
		for (const building of buildings) {
			const size = sizeOf(building);
			// Crowns must not grow through roofs, and even less through castle walls.
			const crown = building.kind === "castle" ? 0.95 : 0.5;
			const isLarge = [nature.fences, nature.haystacks, nature.stalls].includes(
				scatter,
			);
			const gap = scatter.radius > 3 ? crown : isLarge ? 0.45 : 0.15;
			const low = (at: number) => (at - gap) * METERS_PER_TILE;
			const high = (at: number) => (at + size + gap) * METERS_PER_TILE;
			for (let i = 0; i < scatter.count; i++) {
				const x = scatter.x[i] as number;
				const z = scatter.z[i] as number;
				if (
					x > low(building.x) &&
					x < high(building.x) &&
					z > low(building.y) &&
					z < high(building.y)
				) {
					scatter.hidden[i] = ON_PLOT;
				}
			}
		}
	}
}
