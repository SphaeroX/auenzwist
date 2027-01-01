/**
 * The castle: walls and towers around an open yard, with keep and hall. From 6 tiles on an
 * irregular ring, measured for the 8 x 8 tiles (32 m) of the rules. On less ground a compact
 * castle with the same masonry in real size, measured for 4 x 4 tiles (16 m).
 */

import { METERS_PER_TILE } from "../sim/protocol";
import * as part from "./building-parts";
import * as own from "./castle-parts";
import type { ModelBuilder, Vec3 } from "./model-builder";

/** Edge length in metres for which the numbers below hold. */
const FULL = 32;
/** From this share on, doors, merlons and people keep their real size. */
const LEAST = 0.75;
/** Edge length in metres of the compact castle. */
const COMPACT = 16;

type Place = readonly [x: number, z: number];

/** Corners of the ring, middles of the towers. The front looks to +z. */
const SOUTH_WEST: Place = [-12.5, 11.7];
const WEST: Place = [-13, 0.4];
const NORTH_WEST: Place = [-11.4, -12];
const NORTH: Place = [0.6, -13.4];
const NORTH_EAST: Place = [12.3, -11.2];
const EAST: Place = [13.3, 1];
const SOUTH_EAST: Place = [11.9, 11.6];
/** The gatehouse stands a little before the wall. */
const GATE_Z = 12.7;
const GATE_WIDTH = 6.6;

/** Middle and measures of the great buildings inside. */
const KEEP = { x: -4.9, z: -5.6, width: 6.4, height: 16, rise: 4.4 } as const;
const PALACE = {
	x: 5.4,
	z: -6.9,
	width: 9.8,
	depth: 5.8,
	wall: 6.5,
	rise: 4.4,
} as const;
const WALK = 5.5;
const GATE_HEIGHT = 8.1;

/** Round and square towers with the height of their platform or, with a roof, of its tip. */
const TOWERS: readonly (readonly [Place, half: number, top: number])[] = [
	[NORTH_WEST, 2.6, 10.8],
	[EAST, 2.3, 10.4],
	[SOUTH_EAST, 3.1, 11],
	[WEST, 2.5, 13.5],
	[NORTH_EAST, 2.9, 16],
	[SOUTH_WEST, 2.6, 10.6],
	[NORTH, 2.3, 10],
];

/** Middle and half width of every tower of the full castle in metres. */
export const TOWER_PLACES: readonly (readonly [
	x: number,
	z: number,
	half: number,
])[] = TOWERS.map(([[x, z], half]) => [x, z, half]);

/** Upright box in metres in the frame of a model, standing on the ground. */
export interface Solid {
	x0: number;
	x1: number;
	z0: number;
	z1: number;
	top: number;
}

/**
 * Boxes that stand for the castle under the pointer: one around all of it would also take
 * whatever shows between its towers. `null` for the compact castle, which fills its plot.
 */
export function castleSolids(size: number): readonly Solid[] | null {
	const s = size * METERS_PER_TILE;
	if (s < FULL * LEAST) return null;
	const k = s / FULL;
	const up = k ** 0.6;
	const around = (
		x: number,
		z: number,
		halfX: number,
		halfZ: number,
		top: number,
	): Solid => ({
		x0: (x - halfX) * k,
		x1: (x + halfX) * k,
		z0: (z - halfZ) * k,
		z1: (z + halfZ) * k,
		top: top * up,
	});
	const { width, depth, wall, rise } = PALACE;
	const keep = KEEP.width / 2 + 0.4;
	return [
		// The whole plot is castle, but only as high as a step.
		around(0, 0, FULL / 2, FULL / 2, 0.3),
		// Nothing behind the ring can be seen below its merlons.
		around(0, -0.3, 13.6, 13.2, WALK + 1.4),
		around(0, GATE_Z, GATE_WIDTH / 2, 2, GATE_HEIGHT + 1.2),
		around(KEEP.x, KEEP.z, keep, keep, KEEP.height + KEEP.rise * 0.7),
		around(PALACE.x, PALACE.z, width / 2, depth / 2, wall + rise * 0.75),
		...TOWERS.map(([[x, z], half, top]) => around(x, z, half, half, top)),
	];
}

export interface CastleExtras {
	flags: Vec3[];
	/** Painted shields. */
	crests: own.Crest[];
	smoke: Vec3[];
	/** Roofs that catch fire when the castle is damaged. */
	fires: Vec3[];
	/** Watchfires on the keep while men hold it. */
	lights?: Vec3[];
}

export function buildCastle(
	b: ModelBuilder,
	s: number,
	extras: CastleExtras,
): void {
	if (s < FULL * LEAST) {
		compactCastle(b, s / COMPACT, extras);
		return;
	}
	const k = s / FULL;
	/** Scale of details. */
	const f = 1;
	/** Heights shrink less than the plan, or the towers would look stunted. */
	const up = k ** 0.6;
	const walk = WALK * up;

	ring(b, k, walk, f);
	towers(b, k, up, f, extras);
	const gate = gatehouse(
		b,
		{
			z: GATE_Z * k,
			width: GATE_WIDTH * k,
			depth: 3.8 * k,
			height: GATE_HEIGHT * up,
			radius: 1.7 * k,
			spring: 2.35 * up,
			grate: 2.3,
		},
		f,
		extras,
	);
	extras.flags.push(
		own.castlePole(
			b,
			[-GATE_WIDTH * 0.36 * k, GATE_HEIGHT * up, GATE_Z * k - 1.2],
			3.8,
		),
	);
	keep(
		b,
		{
			x: KEEP.x * k,
			z: KEEP.z * k,
			width: KEEP.width * k,
			height: KEEP.height * up,
			rise: KEEP.rise * up,
			door: -1.5 * k,
			level: 4.6 * up,
			run: 5 * k,
		},
		f,
		extras,
	);
	const [hall, ridge] = palace(
		b,
		{
			x: PALACE.x * k,
			z: PALACE.z * k,
			width: PALACE.width * k,
			depth: PALACE.depth * k,
			wall: PALACE.wall * up,
			rise: PALACE.rise * up,
		},
		f,
		extras,
	);
	const stable = outbuildings(b, k, up, f, extras);
	// In the order in which they catch fire.
	extras.fires.push(hall, stable, gate, ridge);
	yard(b, k, walk);
}

/**
 * Keep and hall close the north side, two towers and the gatehouse the south side.
 * `k` is 1 on 16 m; details never grow beyond their real size.
 */
function compactCastle(b: ModelBuilder, k: number, extras: CastleExtras): void {
	const f = Math.min(1, k);
	const walk = 4.8 * f;
	const wall = (x: number, z: number, yaw: number, length: number): void => {
		b.at(x * k, 0, z * k, yaw, () =>
			own.curtainWall(b, {
				length: length * k,
				height: walk,
				thickness: 1.2 * f,
				scale: f,
				slits: evenly(length * k),
			}),
		);
	};
	wall(-6.75, 1.75, -Math.PI / 2, 7.9);
	wall(6.75, 1.5, Math.PI / 2, 8.2);
	wall(-4.15, 6.7, 0, 3.3);
	wall(4.15, 6.7, 0, 3.3);
	wall(-1.7, -6.6, Math.PI, 1.6);

	part.roundTower(b, -5.75 * k, 5.75 * k, 1.9 * k, 8.3 * f, 16, [
		[-0.2, 0.62],
		[-0.8, 0.42],
		[-1.35, 0.6],
		[2.36, 0.6],
	]);
	extras.flags.push(own.castlePole(b, [-5.75 * k, 8.3 * f, 5.75 * k], 3.6 * f));
	own.roofedTower(b, 5.7 * k, 5.7 * k, 1.75 * k, 9.2 * f, 4.4 * f, f, [
		[0.25, 0.46],
		[0.8, 0.34],
		[1.3, 0.46],
		[-2.36, 0.42],
	]);

	const gate = gatehouse(
		b,
		{
			z: 5.35 * k,
			width: 5 * k,
			depth: 4.4 * k,
			height: 6.9 * f,
			radius: 1.45 * k,
			spring: 2 * f,
			grate: 2.6 * f,
		},
		f,
		extras,
	);
	keep(
		b,
		{
			x: -4.75 * k,
			z: -4.75 * k,
			width: 5.4 * k,
			height: 14.2 * f,
			rise: 3.9 * f,
			door: -1.1 * k,
			level: 4.4 * f,
			run: 3.8 * k,
		},
		f,
		extras,
	);
	const [hall, ridge] = palace(
		b,
		{
			x: 3.15 * k,
			z: -4.9 * k,
			width: 8.3 * k,
			depth: 4.6 * k,
			wall: 5.9 * f,
			rise: 3.7 * f,
		},
		f,
		extras,
	);
	// Stable at the west wall.
	b.at(-4.75 * k, 0, 1.9 * k, Math.PI / 2, () => {
		const width = 4.2 * k;
		const depth = 2.5 * k;
		part.hall(b, {
			width,
			depth,
			plinth: 0.35 * f,
			wall: 2.5 * f,
			rise: 1.7 * f,
			roof: part.SHINGLE,
			walls: part.PLASTER,
			framed: true,
			overhang: 0.25 * f,
			thickness: 0.14 * f,
		});
		b.box(
			[-width * 0.18, 1.1 * f, depth / 2 + 0.05],
			[1.6 * f, 1.8 * f, 0.14],
			part.DARK,
		);
	});
	extras.fires.push(hall, [-4.75 * k, 4.2 * f, 1.9 * k], gate, ridge);
	if (k < 1) return;
	own.well(b, 3.7 * k, 0.9 * k);
	part.barrel(b, 5.5 * k, 2.6 * k);
	part.barrel(b, 5.3 * k, 3.4 * k);
	part.crate(b, 5.4 * k, -0.9 * k, 0.8, 0.3);
	part.sack(b, 4.6 * k, -1.3 * k);
	own.haystack(b, -2.3 * k, 1.9 * k, 0.6);
	const [red, , brown] = own.WOOLS as [Wool, Wool, Wool];
	own.person(b, { x: 1.1 * k, z: 0.2 * k, yaw: 1, wool: red, gown: true });
	own.person(b, { x: 2 * k, z: 0.9 * k, yaw: -1.9, wool: brown });
	const above = walk + 0.1;
	for (const [x, z, yaw] of [
		[-3.4, 6.75, 0],
		[3.5, 6.75, 0.2],
		[6.7, 1.2, 1.5],
	] as const) {
		own.person(b, { x: x * k, z: z * k, yaw, y: above, wool: null });
	}
}

/** Slits of a wall whose whole length can be seen. */
function evenly(length: number): number[] {
	const count = Math.round(length / 4.6);
	return Array.from(
		{ length: count },
		(_, i) => -length / 2 + (length * (i + 0.5)) / count,
	);
}

type Wool = (typeof own.WOOLS)[number];

const GATE_SIDE = GATE_WIDTH / 2 - 0.4;
/**
 * Walls between the towers for the full castle, counter-clockwise from above, so that +z of
 * every piece looks outwards.
 */
export const WALLS: readonly (readonly [Place, Place])[] = [
	[WEST, SOUTH_WEST],
	[SOUTH_WEST, [-GATE_SIDE, GATE_Z]],
	[[GATE_SIDE, GATE_Z], SOUTH_EAST],
	[SOUTH_EAST, EAST],
	[EAST, NORTH_EAST],
	[NORTH_EAST, NORTH],
	[NORTH, NORTH_WEST],
	[NORTH_WEST, WEST],
];
/** Metres between a slit and the masonry beside the wall. */
const SLIT_GAP = 0.9;
const WALL_THICKNESS = 1.5;

/** Where the slits of a wall sit, in metres from its middle: only on its visible part. */
function slitsAlong([from, to]: readonly [Place, Place]): number[] {
	const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const covered = (end: Place): number =>
		TOWERS.find(([place]) => place === end)?.[1] ?? 0.4;
	const first = covered(from) + SLIT_GAP;
	const free = length - first - covered(to) - SLIT_GAP;
	if (free < 0) return [];
	const count = Math.max(1, Math.round(free / 4.6));
	return Array.from(
		{ length: count },
		(_, i) => first + (free * (i + 0.5)) / count - length / 2,
	);
}

/** Places of all slits in the walls between the towers, in metres. */
export function wallSlits(size: number): Place[] {
	const k = (size * METERS_PER_TILE) / FULL;
	return WALLS.flatMap((wall) => {
		const [[x0, z0], [x1, z1]] = wall;
		const length = Math.hypot(x1 - x0, z1 - z0);
		const [dx, dz] = [(x1 - x0) / length, (z1 - z0) / length];
		const out = WALL_THICKNESS / 2;
		return slitsAlong(wall).map((at): Place => {
			const x = (x0 + x1) / 2 + dx * at - dz * out;
			const z = (z0 + z1) / 2 + dz * at + dx * out;
			return [x * k, z * k];
		});
	});
}

function ring(b: ModelBuilder, k: number, walk: number, f: number): void {
	for (const wall of WALLS) {
		const [[x0, z0], [x1, z1]] = wall;
		const length = Math.hypot(x1 - x0, z1 - z0) * k;
		b.at(
			((x0 + x1) / 2) * k,
			0,
			((z0 + z1) / 2) * k,
			Math.atan2(z0 - z1, x1 - x0),
			() =>
				own.curtainWall(b, {
					length,
					height: walk,
					thickness: WALL_THICKNESS * f,
					scale: f,
					slits: slitsAlong(wall).map((at) => at * k),
				}),
		);
	}
}

function towers(
	b: ModelBuilder,
	k: number,
	up: number,
	f: number,
	extras: CastleExtras,
): void {
	const open = ([x, z]: Place, radius: number, height: number): void =>
		part.roundTower(b, x * k, z * k, radius * k, height * up, 16);
	open(NORTH_WEST, 2.4, 9.6);
	open(EAST, 2.1, 9.2);
	open(SOUTH_EAST, 2.9, 9.8);
	const [wx, wz] = WEST;
	own.roofedTower(b, wx * k, wz * k, 2.3 * k, 10.6 * up, 5 * up, f);
	const [nx, nz] = NORTH_EAST;
	own.roofedTower(b, nx * k, nz * k, 2.7 * k, 12.6 * up, 5.8 * up, f);
	squareTower(b, SOUTH_WEST, 4.5, 9.4 * up, k, f);
	squareTower(b, NORTH, 4, 8.8 * up, k, f);
	for (const [[x, z], height] of [
		[SOUTH_EAST, 9.8],
		[EAST, 9.2],
	] as const) {
		extras.flags.push(own.castlePole(b, [x * k, height * up, z * k], 4.4 * f));
	}
}

function squareTower(
	b: ModelBuilder,
	[x, z]: Place,
	width: number,
	height: number,
	k: number,
	f: number,
): void {
	const w = width * k;
	b.at(x * k, 0, z * k, 0, () => {
		const foot = 1.8 * f;
		b.box(
			[0, (foot - part.FOUNDATION) / 2, 0],
			[w + 0.8 * f, foot + part.FOUNDATION, w + 0.8 * f],
			part.RUBBLE,
			{ open: true, taper: 0.87 },
		);
		b.box([0, height / 2, 0], [w, height, w], part.RUBBLE, { open: true });
		b.box(
			[0, height - 0.15, 0],
			[w + 0.4 * f, 0.4 * f, w + 0.4 * f],
			part.RUBBLE_DARK,
		);
		b.box([0, height + 0.08, 0], [w - 0.4 * f, 0.1, w - 0.4 * f], part.PLANKS, {
			open: true,
		});
		part.eachWall(b, w + 0.4 * f, w + 0.4 * f, (length) =>
			own.parapet(b, length, height, 0, f),
		);
		part.eachWall(b, w, w, () => {
			own.slit(b, -w * 0.12, height * 0.36, f);
			own.slit(b, w * 0.16, height * 0.72, f);
		});
	});
}

interface Gatehouse extends own.GateShape {
	/** Middle in metres. */
	z: number;
}

/** Returns where it burns: on its platform. */
function gatehouse(
	b: ModelBuilder,
	shape: Gatehouse,
	f: number,
	extras: CastleExtras,
): Vec3 {
	const { z, width, depth, height, radius } = shape;
	b.at(0, 0, z, 0, () => {
		own.gateBlock(b, shape);
		part.eachWall(b, width, depth, (length) =>
			own.parapet(b, length, height, 0.12 * f, f),
		);
		b.box(
			[0, height - 0.12 * f, 0],
			[width + 0.3 * f, 0.3 * f, depth + 0.3 * f],
			part.RUBBLE_DARK,
		);
		b.at(0, 0, depth / 2, 0, () => {
			const crest = own.shieldStone(b, 0, height - 0.9 * f, 1.35 * f);
			extras.crests.push({ ...crest, z: crest.z + z + depth / 2 });
			// Beside the dressed stones of the arch, if there is wall left.
			const jamb = radius + 0.62;
			const free = width / 2 - jamb;
			for (const side of [-1, 1]) {
				if (free > 0.6 * f) {
					own.slit(b, side * (jamb + free / 2), height * 0.36, f);
				}
				own.slit(b, side * width * 0.33, height * 0.72, f);
			}
		});
		b.box([0, -0.42, 0.2], [2 * radius, 1, depth + 1 * f], part.COBBLE, {
			open: true,
		});
	});
	return [0, height + 0.05, z];
}

interface Keep {
	x: number;
	z: number;
	width: number;
	height: number;
	/** Of the roof. */
	rise: number;
	/** Door from the middle of the front, its height, and length of its stair. */
	door: number;
	level: number;
	run: number;
}

function keep(
	b: ModelBuilder,
	{ x: middle, z, width: w, height: h, rise, door, level, run }: Keep,
	f: number,
	extras: CastleExtras,
): void {
	b.at(middle, 0, z, 0, () => {
		const foot = 1.6 * f;
		b.box(
			[0, (foot - part.FOUNDATION) / 2, 0],
			[w + 1 * f, foot + part.FOUNDATION, w + 1 * f],
			part.RUBBLE,
			{ open: true, taper: 0.88 },
		);
		b.box([0, h / 2, 0], [w, h, w], part.RUBBLE, { open: true });
		const crown = w + 0.7 * f;
		b.box([0, h - 0.1, 0], [crown, 0.5 * f, crown], part.RUBBLE_DARK);
		part.eachWall(b, crown, crown, (length) => {
			own.parapet(b, length, h, 0, f);
			// Corbels carry the crown.
			if (f < 1) return;
			const count = Math.round(length / (0.85 * f));
			for (let i = 0; i < count; i++) {
				b.box(
					[-length / 2 + (length * (i + 0.5)) / count, h - 0.55 * f, -0.18 * f],
					[0.3 * f, 0.5 * f, 0.36 * f],
					part.RUBBLE_DARK,
				);
			}
		});
		part.eachWall(b, w, w, (_, side) => {
			own.twinWindow(b, side === 0 ? w * 0.14 : 0, h * 0.77, 1.05 * f);
			own.slit(b, -w * 0.18, h * 0.55, f);
			own.slit(b, w * 0.2, h * (side === 0 ? 0.5 : 0.28), f);
		});
		part.pyramidRoof(
			b,
			w - 0.7 * f,
			w - 0.7 * f,
			h + 0.5 * f,
			rise,
			part.SHINGLE,
		);
		// Poles answer in the frame of the keep, flags hang in that of the plot.
		const [, top] = own.castlePole(b, [0, h + 0.3 * f + rise, 0], 3.4 * f);
		extras.flags.push([middle, top, z]);
		// On the merlons of both front corners, where they can be seen from afar.
		const last = own.lastMerlon(crown, f);
		extras.lights = [-1, 1].map((side) => [
			middle + side * last,
			h + own.MERLON_TOP * f,
			z + crown / 2 - 0.21 * f,
		]);
		// The only door lies high above the yard; its stair is made of wood.
		b.at(0, 0, w / 2, 0, () => {
			const deck = 1.5 * f;
			own.archedDoor(b, door, level, 1.15 * f, 2.2 * f);
			b.box([door, level - 0.06, deck / 2], [2.3 * f, 0.14, deck], part.PLANKS);
			for (const x of [-1, 1]) {
				b.box(
					[door + x * 1.02 * f, level / 2 - 0.4, deck - 0.12],
					[0.18, level + 0.6, 0.18],
					part.OAK_DARK,
					{ open: true },
				);
			}
			for (const x of [-1.08, 0, 1.08]) {
				b.box(
					[door + x * f, level + 0.5 * f, deck - 0.08],
					[0.1, 1.05 * f, 0.1],
					part.OAK_DARK,
				);
			}
			b.box(
				[door, level + 1 * f, deck - 0.08],
				[2.25 * f, 0.1, 0.1],
				part.OAK_DARK,
			);
			// Goes up towards the door, against the direction of x.
			b.at(door + 1.1 * f + run, 0, deck / 2 + 0.05, Math.PI, () =>
				own.woodenStair(b, run, level, 1.15 * f),
			);
		});
	});
}

interface Palace {
	x: number;
	z: number;
	width: number;
	depth: number;
	/** Height of the walls and rise of the roof. */
	wall: number;
	rise: number;
}

/** Returns two places on the ridge where it burns. */
function palace(
	b: ModelBuilder,
	{ x, z, width: w, depth: d, wall, rise }: Palace,
	f: number,
	extras: CastleExtras,
): [Vec3, Vec3] {
	b.at(x, 0, z, 0, () => {
		part.hall(b, {
			width: w,
			depth: d,
			plinth: 0.9 * f,
			wall,
			rise,
			roof: part.TILE,
			walls: part.RUBBLE,
			framed: false,
			thickness: 0.18 * f,
			overhang: 0.3 * f,
		});
		for (const side of [0, 1]) {
			b.at(0, 0, 0, side * Math.PI, () =>
				b.at(0, 0, d / 2, 0, () => {
					for (const at of [-0.38, -0.19, 0, 0.19, 0.38]) {
						own.twinWindow(b, at * w, wall * 0.6, 1.05 * f);
					}
					for (const at of [-0.485, -0.285, 0.285, 0.485]) {
						b.box(
							[at * w, wall * 0.33, 0.28 * f],
							[0.6 * f, wall * 0.72, 1.1 * f],
							part.RUBBLE,
							{ open: true, taper: 0.62 },
						);
					}
				}),
			);
		}
		for (const side of [-1, 1]) {
			b.at((side * w) / 2, 0, 0, (side * Math.PI) / 2, () => {
				own.twinWindow(b, 0, wall + 0.5 * f, 0.9 * f);
				own.slit(b, 0, wall * 0.5, f);
			});
		}
		// Stone stair along the front up to the hall.
		b.at(0, 0, d / 2, 0, () => {
			const level = 2 * f;
			own.archedDoor(b, 0, level, 1.3 * f, 2 * f);
			b.box(
				[0, level / 2 - 0.5, 0.8 * f],
				[2 * f, level + 1, 1.6 * f],
				part.RUBBLE,
				{ open: true },
			);
			const steps = 6;
			for (let i = 0; i < steps; i++) {
				const top = (level * (i + 1)) / (steps + 1);
				b.box(
					[(-3 + ((i + 0.5) * 2) / steps) * f, top / 2 - 0.5, 0.8 * f],
					[(2 / steps) * f, top + 1, 1.5 * f],
					part.RUBBLE,
					{ open: true },
				);
			}
		});
		const top = wall + rise + 0.9 * f;
		part.chimney(b, w * 0.3, -d * 0.2, top, Math.max(0.5, 0.9 * f));
		extras.smoke.push([x + w * 0.3, top + 0.3, z - d * 0.2]);
	});
	const burning = (side: number): Vec3 => [x + w * side, wall + rise, z];
	return [burning(0.05), burning(-0.32)];
}

/** Returns where the stable burns. */
function outbuildings(
	b: ModelBuilder,
	k: number,
	up: number,
	f: number,
	extras: CastleExtras,
): Vec3 {
	// Stable at the west wall.
	b.at(-9.7 * k, 0, 5 * k, Math.PI / 2, () => {
		const w = 7.2 * k;
		const d = 3.8 * k;
		part.hall(b, {
			width: w,
			depth: d,
			plinth: 0.4 * f,
			wall: 2.9 * up,
			rise: 2.5 * up,
			roof: part.SHINGLE,
			walls: part.PLASTER,
			framed: true,
			overhang: 0.35 * f,
			thickness: 0.14 * f,
		});
		b.at(0, 0, d / 2, 0, () => {
			b.box([-w * 0.2, 1.2 * f, 0.1], [2 * f, 2 * f, 0.14], part.DARK);
			for (const x of [-1, 1]) {
				b.box(
					[-w * 0.2 + x * 1.1 * f, 1.2 * f, 0.14],
					[0.2 * f, 2.2 * f, 0.2],
					part.OAK_DARK,
				);
			}
			if (f === 1) part.windowAt(b, w * 0.28, 1.9 * up);
		});
	});
	// Smithy and stores at the east wall.
	b.at(9.6 * k, 0, 5.3 * k, -Math.PI / 2, () => {
		const w = 5.4 * k;
		const d = 3.2 * k;
		part.hall(b, {
			width: w,
			depth: d,
			plinth: 0.4 * f,
			wall: 2.6 * up,
			rise: 2.1 * up,
			roof: part.SHINGLE,
			walls: part.PLASTER,
			framed: true,
			overhang: 0.35 * f,
			thickness: 0.14 * f,
		});
		b.at(0, 0, d / 2, 0, () => {
			if (f < 1) return;
			part.doorAt(b, -w * 0.18, 0.1, 1.05, 1.95);
			part.windowAt(b, w * 0.26, 1.7 * up);
		});
		const top = 5.4 * up;
		part.chimney(b, -w * 0.3, -d * 0.1, top, Math.max(0.5, 0.75 * f));
	});
	extras.smoke.push([(9.6 + 0.32) * k, 5.4 * up + 0.3, (5.3 - 5.4 * 0.3) * k]);
	return [-9.7 * k, 5.4 * up, 5 * k];
}

/** Everything that people left lying about, and some of them. */
function yard(b: ModelBuilder, k: number, walk: number): void {
	own.well(b, 3.1 * k, 1.5 * k);
	own.cart(b, -3.3 * k, 4.4 * k, 0.5);
	own.haystack(b, -6.1 * k, 0.5 * k, 1.15);
	own.haystack(b, -5.6 * k, 8.8 * k, 0.8);
	for (const [x, z] of [
		[6.9, 9.4],
		[7.7, 9.2],
		[7.1, 1.6],
	] as const) {
		part.barrel(b, x * k, z * k);
	}
	part.crate(b, 6.2 * k, 8.4 * k, 0.8, 0.3);
	part.crate(b, 5.2 * k, 8.9 * k, 0.65, -0.4);
	part.sack(b, -4.4 * k, 6.1 * k);
	part.sack(b, -4.9 * k, 6.4 * k);
	part.logPile(b, -9 * k, -1.6 * k, 2.2, 3);
	const [red, green, brown, pale] = own.WOOLS as [
		(typeof own.WOOLS)[number],
		(typeof own.WOOLS)[number],
		(typeof own.WOOLS)[number],
		(typeof own.WOOLS)[number],
	];
	for (const [x, z, yaw, wool, gown] of [
		[-1.9, 5.6, -2, brown, false],
		[4.4, 2.6, -2.2, red, true],
		[-6.3, 3.6, 1.2, green, false],
		[6.2, 5.2, -1.4, pale, false],
		[1.5, -1.5, 0.4, red, false],
		[2.4, -1.2, -1.2, green, true],
	] as const) {
		own.person(b, { x: x * k, z: z * k, yaw, wool, gown });
	}
	// Guards at the gate and on the walk.
	const above = walk + 0.1;
	for (const [x, z, yaw, y] of [
		[-2.6, 9, 0, 0],
		[2.6, 9, 0, 0],
		[-7.6, 11.6, 0, above],
		[6.6, 11.7, 0.2, above],
		[-12.3, -5.6, -1.4, above],
	] as const) {
		own.person(b, { x: x * k, z: z * k, yaw, y, wool: null });
	}
	for (const [x, z, size, turn] of [
		[-15.3, 7.2, 0.9, 0.4],
		[-15, 5.8, 0.6, 1.3],
		[-8.4, 14, 0.8, 0.8],
		[-7.2, 14.5, 0.5, 2],
		[7.4, 14.1, 0.6, 0.2],
		[15, 6.2, 0.8, 1.1],
		[-15, -7, 0.8, 2.2],
		[7, -14.5, 0.8, 0.5],
	] as const) {
		own.boulder(b, x * k, z * k, size, turn);
	}
}
