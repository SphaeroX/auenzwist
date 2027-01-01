/**
 * Palisade, wall, gates and tower in pieces of one tile. A piece runs along x and looks at the
 * enemy to +z; `wall-view.ts` bends it to the ground and to the course of the wall. The same
 * stone, parapet and slits as the castle.
 */

import { METERS_PER_TILE } from "../sim/protocol";
import {
	DARK,
	OAK_DARK,
	onFacet,
	PLANKS,
	RUBBLE,
	RUBBLE_DARK,
	SHINGLE_WARM,
} from "./building-parts";
import {
	ASHLAR,
	castlePole,
	gateBlock,
	grille,
	plate,
	shieldStone,
	slit,
} from "./castle-parts";
import {
	ModelBuilder,
	type ModelMesh,
	type Surface,
	type Vec3,
} from "./model-builder";
import { createRandom } from "./noise";

export const WALL_MODELS = [
	"wall",
	"wallSlit",
	"wallDamaged",
	"wallBrittle",
	"arm",
	"armRailed",
	"armOpen",
	"armBare",
	"floor",
	"pillar",
	"pillarBroken",
	"breast",
	"breastDamaged",
	"rail",
	"joint",
	"stairs",
	"gateHalf",
	"gateOpen",
	"gateShut",
	"gateBare",
	"grate",
	"gateScars",
	"posternShut",
	"posternOpen",
	"tower",
	"towerDamaged",
	"towerBrittle",
	"stub",
	"heap",
	"palisade",
	"palisadeDamaged",
	"palisadeBrittle",
	"post",
	"palisadeGateHalf",
	"palisadeGateOpen",
	"palisadeGateShut",
	"palisadeGateScars",
	"palisadeGrate",
	"palisadeHeap",
	"scaffold",
	"outwall",
	"outwallDamaged",
	"outwallBrittle",
	"outwallJoint",
	"hoarding",
	"hoardingArm",
	"hoardingCorner",
	"hoardingSide",
	"hoardingGate",
	"hoardingTower",
	"turret",
	"mast",
] as const;
export type WallModelName = (typeof WALL_MODELS)[number];

/** Metres. */
export const WALL = {
	/** Height of the walk. */
	walk: 5,
	thickness: 2.8,
	breast: 0.62,
	merlon: 0.85,
	parapet: 0.35,
	/** Edge length of the pillar in a corner. */
	pillar: 3.04,
	/** Where the arm beside it begins. */
	armFrom: 1.05,
} as const;
const TOWER = { walk: 8, radius: 2.42, room: 2.85 } as const;
/** Of the flag that tells the owner. */
export const TOWER_POLE = 4.6;
export const TOWER_FLAG = TOWER.walk + TOWER_POLE - 0.15;
const GATE = { width: 4, depth: 3.3, radius: 1.12, spring: 1.95 } as const;
/** How far a piece reaches into the ground: slopes leave no gap. */
const DEEP = 1.6;
const HALF = METERS_PER_TILE / 2;
const OUT = WALL.thickness / 2;

const BARK: Surface = { layer: "oak", color: [0.86, 0.84, 0.82] };
const BARK_DARK: Surface = { layer: "oak", color: [0.66, 0.67, 0.68] };
/** Where the axe cut the point. */
const FRESH: Surface = { layer: "plain", color: [0.78, 0.66, 0.46] };
const IRON_BAND: Surface = { layer: "plain", color: [0.16, 0.15, 0.15] };
const STONES: Surface = { layer: "rubble", color: [1.12, 1.1, 1.04] };

/** Single stones: the layer of masonry would show joints on them. */
const LOOSE: readonly Surface[] = [
	{ layer: "plain", color: [0.7, 0.65, 0.54] },
	{ layer: "plain", color: [0.56, 0.51, 0.43] },
	{ layer: "plain", color: [0.8, 0.75, 0.64] },
	{ layer: "plain", color: [0.62, 0.54, 0.42] },
];

type Flat = readonly [number, number];

/** Masonry under a line of points from left to right, open below. */
function masonry(
	b: ModelBuilder,
	points: readonly Flat[],
	thick: number,
	top: Surface,
	from = -DEEP,
): void {
	const z = thick / 2;
	for (let i = 1; i < points.length; i++) {
		const [x0, y0] = points[i - 1] as Flat;
		const [x1, y1] = points[i] as Flat;
		if (x1 - x0 > 0.001) {
			plate(
				b,
				[
					[x0, from],
					[x1, from],
					[x1, y1],
					[x0, y0],
				],
				z,
				RUBBLE,
			);
			b.polygon(
				[
					[x1, from, -z],
					[x0, from, -z],
					[x0, y0, -z],
					[x1, y1, -z],
				],
				RUBBLE,
				[
					[-x1, from],
					[-x0, from],
					[-x0, y0],
					[-x1, y1],
				],
			);
		}
		b.polygon(
			[
				[x0, y0, z],
				[x1, y1, z],
				[x1, y1, -z],
				[x0, y0, -z],
			],
			top,
			// Courses of stone lie level, also in a broken edge.
			Math.abs(y1 - y0) > x1 - x0
				? [
						[0, y0],
						[0, y1],
						[thick, y1],
						[thick, y0],
					]
				: [
						[x0, 0],
						[x1, 0],
						[x1, thick],
						[x0, thick],
					],
		);
	}
	const [x0, y0] = points[0] as Flat;
	const [x1, y1] = points.at(-1) as Flat;
	b.polygon(
		[
			[x0, from, -z],
			[x0, from, z],
			[x0, y0, z],
			[x0, y0, -z],
		],
		RUBBLE,
		[
			[0, from],
			[thick, from],
			[thick, y0],
			[0, y0],
		],
	);
	b.polygon(
		[
			[x1, from, z],
			[x1, from, -z],
			[x1, y1, -z],
			[x1, y1, z],
		],
		RUBBLE,
		[
			[0, from],
			[thick, from],
			[thick, y1],
			[0, y1],
		],
	);
}

/** Sloping foot from `x0` to `x1`, outside only. */
function foot(b: ModelBuilder, x0: number, x1: number, z: number): void {
	const low = z + 0.43;
	b.polygon(
		[
			[x0, -DEEP, low],
			[x1, -DEEP, low],
			[x1, 0.85, z],
			[x0, 0.85, z],
		],
		RUBBLE,
		[
			[x0, -DEEP],
			[x1, -DEEP],
			[x1, 0.85],
			[x0, 0.85],
		],
	);
}

/** Pale course under the parapet from `x0` to `x1`. */
function course(
	b: ModelBuilder,
	x0: number,
	x1: number,
	z: number,
	isFine: boolean,
): void {
	const y = WALL.walk - 0.16;
	if (isFine) {
		const middle: Vec3 = [(x0 + x1) / 2, y, z + 0.03];
		b.box(middle, [x1 - x0, 0.13, 0.14], ASHLAR);
		return;
	}
	const corners: Flat[] = [
		[x0, y - 0.07],
		[x1, y - 0.07],
		[x1, y + 0.07],
		[x0, y + 0.07],
	];
	plate(b, corners, z + 0.04, ASHLAR);
}

function dress(
	b: ModelBuilder,
	length: number,
	z: number,
	isFine: boolean,
): void {
	foot(b, -length / 2, length / 2, z);
	course(b, -length / 2, length / 2, z, isFine);
}

interface Merlon {
	x: number;
	/** Share of its height that still stands. */
	left: number;
}

/** Breastwork whose outside lies at `z`. */
function battlement(
	b: ModelBuilder,
	length: number,
	y: number,
	z: number,
	merlons: readonly Merlon[],
	wide: number,
	isFine: boolean,
): void {
	const thick = WALL.parapet;
	const middle = z - thick / 2;
	b.box(
		[0, y + WALL.breast / 2, middle],
		[length, WALL.breast, thick],
		RUBBLE,
		{ open: true },
	);
	for (const { x, left } of merlons) {
		const high = WALL.merlon * left;
		const top = y + WALL.breast + high;
		b.box([x, top - high / 2, middle], [wide, high, thick], RUBBLE, {
			open: true,
		});
		if (left < 1) continue;
		b.box([x, top + 0.06, middle], [wide + 0.14, 0.13, thick + 0.14], ASHLAR, {
			open: !isFine,
		});
	}
}

/** Railing towards the yard and the beams under the planks. */
function railing(b: ModelBuilder, length: number, z: number): void {
	const y = WALL.walk;
	const count = Math.max(1, Math.round(length / 2));
	for (let i = 0; i < count; i++) {
		const x = -length / 2 + (length * (i + 0.5)) / count;
		b.box([x, y + 0.45, z], [0.11, 1.0, 0.11], OAK_DARK, { open: true });
	}
	b.box([0, y + 0.92, z], [length, 0.1, 0.1], OAK_DARK);
	b.box([0, y + 0.5, z], [length, 0.07, 0.07], OAK_DARK);
}

/** Loose stones on a patch of ground. */
function stones(
	b: ModelBuilder,
	seed: number,
	count: number,
	spot: (random: () => number) => Vec3,
	size = 0.34,
): void {
	const random = createRandom(seed);
	for (let i = 0; i < count; i++) {
		const edge = size * (0.65 + random() * 0.8);
		b.box(
			spot(random),
			[edge * 1.45, edge * 0.8, edge],
			LOOSE[i % LOOSE.length] as Surface,
			{
				turn: [random() * 0.7 - 0.35, random() * 3, random() * 0.7 - 0.35],
				taper: 0.86,
			},
		);
	}
}

/** Hole from a blow: broken core in the dressed face. */
function dent(
	b: ModelBuilder,
	x: number,
	y: number,
	size: number,
	z: number,
): void {
	const edge = (scale: number): Flat[] =>
		Array.from({ length: 9 }, (_, i): Flat => {
			const angle = (Math.PI * 2 * i) / 9 + x;
			// Broken along the stones, never round.
			const far = size * scale * (0.72 + 0.3 * Math.abs(Math.sin(i * 2.4 + y)));
			return [x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.68];
		});
	plate(b, edge(1.2), z + 0.012, {
		layer: "rubble",
		color: [0.8, 0.76, 0.69],
	});
	plate(b, edge(0.82), z + 0.02, {
		layer: "earth",
		color: [0.62, 0.57, 0.5],
	});
}

type Stage = "intact" | "damaged" | "brittle";

const TWO: readonly Merlon[] = [
	{ x: -1, left: 1 },
	{ x: 1, left: 1 },
];
const CHIPPED: readonly Merlon[] = [
	{ x: -1, left: 1 },
	{ x: 1, left: 0.3 },
];

function wall(
	b: ModelBuilder,
	isFine: boolean,
	stage: Stage,
	hasSlit: boolean,
): void {
	const y = WALL.walk;
	if (stage === "brittle") {
		masonry(
			b,
			[
				[-HALF, y],
				[-1.35, y + 0.1],
				[-0.95, 3.9],
				[-0.3, 3.05],
				[0.45, 3.25],
				[0.85, 4.35],
				[1.25, y - 0.1],
				[HALF, y],
			],
			WALL.thickness,
			STONES,
		);
		foot(b, -HALF, HALF, OUT);
		course(b, -HALF, -1.45, OUT, isFine);
		course(b, 1.35, HALF, OUT, isFine);
		dent(b, -1.1, 2.2, 0.5, OUT);
		dent(b, 0.9, 1.6, 0.42, OUT);
		stones(b, 5, isFine ? 16 : 7, (random) => [
			random() * 3 - 1.5,
			0.12,
			OUT + 0.3 + random() * 0.9,
		]);
		stones(
			b,
			6,
			isFine ? 8 : 3,
			(random) => [random() * 1.4 - 0.7, 3.25, random() * 2 - 1],
			0.28,
		);
		return;
	}
	masonry(
		b,
		[
			[-HALF, y],
			[HALF, y],
		],
		WALL.thickness,
		PLANKS,
	);
	dress(b, METERS_PER_TILE, OUT, isFine);
	battlement(
		b,
		METERS_PER_TILE,
		y,
		OUT,
		stage === "damaged" ? CHIPPED : TWO,
		1.16,
		isFine,
	);
	if (hasSlit) {
		if (isFine) b.at(0, 0, OUT, 0, () => slit(b, 0, 2.7, 0.92));
		else {
			const z = OUT + 0.03;
			plate(
				b,
				[
					[-0.21, 2],
					[0.21, 2],
					[0.21, 3.4],
					[-0.21, 3.4],
				],
				z - 0.015,
				ASHLAR,
			);
			plate(
				b,
				[
					[-0.065, 2.12],
					[0.065, 2.12],
					[0.065, 3.28],
					[-0.065, 3.28],
				],
				z,
				DARK,
			);
			plate(
				b,
				[
					[-0.16, 2.8],
					[0.16, 2.8],
					[0.16, 2.93],
					[-0.16, 2.93],
				],
				z + 0.01,
				DARK,
			);
		}
	}
	if (isFine) railing(b, METERS_PER_TILE, -OUT + 0.08);
	if (stage === "damaged") {
		dent(b, -0.95, 3.2, 0.55, OUT);
		dent(b, 0.8, 2.3, 0.48, OUT);
		dent(b, 0.1, 4.1, 0.36, OUT);
		stones(
			b,
			9,
			isFine ? 8 : 4,
			(random) => [random() * 2.6 - 0.4, 0.12, OUT + 0.45 + random() * 0.6],
			0.28,
		);
	}
}

/**
 * Short piece between the pillar of a corner and the edge of the tile, its middle at x = 0.
 * Breastwork and railing are missing where the crown goes on beside it.
 */
function arm(
	b: ModelBuilder,
	isFine: boolean,
	hasBreast = true,
	hasRail = true,
): void {
	const length = HALF - WALL.armFrom;
	masonry(
		b,
		[
			[-length / 2, WALL.walk - 0.02],
			[length / 2, WALL.walk - 0.02],
		],
		WALL.thickness,
		PLANKS,
	);
	if (hasBreast) {
		dress(b, length, OUT, isFine);
		battlement(b, length, WALL.walk, OUT, [], 0, isFine);
	}
	if (isFine && hasRail) railing(b, length, -OUT + 0.08);
}

/** Closes the gap between the crowns of four corners in a square. */
function floor(b: ModelBuilder): void {
	const x = HALF - OUT + 0.03;
	const top = WALL.walk - 0.03;
	masonry(
		b,
		[
			[-x, top],
			[x, top],
		],
		2 * x,
		PLANKS,
	);
}

function pillar(b: ModelBuilder, isBroken: boolean): void {
	const x = WALL.pillar / 2;
	const top: Flat[] = isBroken
		? [
				[-x, 4.6],
				[-0.7, 4.1],
				[0.1, 3.1],
				[0.8, 3.9],
				[x, 4.7],
			]
		: [
				[-x, WALL.walk],
				[x, WALL.walk],
			];
	masonry(b, top, WALL.pillar, isBroken ? STONES : PLANKS);
	if (isBroken) {
		stones(b, 15, 6, (random) => [
			random() * 3 - 1.5,
			0.12,
			OUT + 0.3 + random() * 0.6,
		]);
	}
}

/** Free outer side of a corner. */
function breast(b: ModelBuilder, isFine: boolean, isDamaged: boolean): void {
	const x = WALL.pillar / 2;
	const length = WALL.pillar - 0.03;
	dress(b, length, x, isFine);
	battlement(
		b,
		length,
		WALL.walk,
		x - 0.005,
		[
			{ x: -x + 0.55, left: 1 },
			{ x: x - 0.57, left: isDamaged ? 0.35 : 1 },
		],
		1.02,
		isFine,
	);
	if (isDamaged) dent(b, 0.2, 3, 0.55, x);
}

/** Round core in a bend, with breastwork to +z. */
function joint(b: ModelBuilder): void {
	b.round(
		[0, -DEEP, 0],
		WALL.walk + DEEP - 0.01,
		OUT + 0.02,
		OUT,
		12,
		RUBBLE,
		PLANKS,
	);
	b.box(
		[0, WALL.walk + WALL.breast / 2, OUT - 0.19],
		[1.35, WALL.breast, 0.36],
		RUBBLE,
		{ open: true },
	);
}

/** Flight of steps along the inner side, which is -z. */
function stairs(b: ModelBuilder, isFine: boolean): void {
	const steps = isFine ? 14 : 7;
	const wide = 1.05;
	const z = -OUT - wide / 2;
	const run = METERS_PER_TILE - 0.15;
	for (let i = 0; i < steps; i++) {
		const top = (WALL.walk * (i + 1)) / steps;
		const x = -run / 2 + (run * (i + 0.5)) / steps;
		b.box([x, (top - DEEP) / 2, z], [run / steps, top + DEEP, wide], RUBBLE, {
			open: true,
		});
		if (isFine)
			b.box(
				[x, top + 0.03, z],
				[run / steps + 0.05, 0.08, wide + 0.06],
				ASHLAR,
				{ open: true },
			);
	}
	const rail = z - wide / 2 + 0.06;
	const at = (share: number, up: number): Vec3 => [
		-run / 2 + run * share,
		WALL.walk * share + up,
		rail,
	];
	b.bar(at(0.04, 1.05), at(1, 1), 0.055, 4, OAK_DARK);
	for (const share of isFine ? [0.05, 0.35, 0.66, 0.97] : [0.05, 0.97]) {
		b.bar(at(share, 0.1), at(share, 1.05), 0.06, 4, OAK_DARK);
	}
}

type Leaves = "half" | "open" | "shut";
/** How far the leaves stand open, in radians. */
const OPENING: Record<Leaves, number> = { half: 0.95, open: 1.5, shut: 0 };

/** Two leaves of oak behind an opening, hinged at its sides. They open to -z. */
function leaves(
	b: ModelBuilder,
	state: Leaves,
	half: number,
	heightAt: (share: number) => number,
	z: number,
): void {
	for (const side of [-1, 1]) {
		b.at(side * (half - 0.02), 0, z, side * OPENING[state], () => {
			const boards = 4;
			for (let i = 0; i < boards; i++) {
				const wide = (half - 0.04) / boards;
				const top = heightAt(1 - (i + 0.5) / boards) - 0.06;
				b.box(
					[-side * wide * (i + 0.5), top / 2 + 0.05, 0],
					[wide - 0.02, top - 0.1, 0.11],
					{
						layer: "planks",
						color: i % 2 ? [0.62, 0.52, 0.44] : [0.7, 0.58, 0.48],
					},
					{ open: true },
				);
			}
			for (const y of [0.5, 1.7]) {
				b.box(
					[-side * half * 0.48, y, 0],
					[half * 0.92, 0.11, 0.17],
					IRON_BAND,
					{ open: true },
				);
			}
		});
	}
}

/** Lower edge of the grate, in metres. */
const GRATE: Record<Leaves, number> = { half: 2.35, open: 2.75, shut: 0.3 };
/** So far the grate falls. */
export const GRATE_FALL = GRATE.open - GRATE.shut;

function gate(
	b: ModelBuilder,
	isFine: boolean,
	state: Leaves,
	hasGrate = true,
): void {
	const { width, depth, radius, spring } = GATE;
	const z = depth / 2;
	const y = WALL.walk;
	gateBlock(b, {
		width,
		height: y,
		depth,
		radius,
		spring,
		grate: hasGrate ? GRATE[state] : null,
	});
	leaves(
		b,
		state,
		radius,
		(share) => spring + Math.sqrt(1 - share * share) * radius,
		z - 1.1,
	);
	// Pillars beside the passage, capped with pale stone.
	for (const side of [-1, 1]) {
		const x = side * (width / 2 - 0.4);
		b.box([x, (4.1 - DEEP) / 2, z + 0.16], [0.78, 4.1 + DEEP, 0.42], RUBBLE, {
			open: true,
		});
		b.box([x, 4.16, z + 0.17], [0.9, 0.14, 0.54], ASHLAR);
	}
	b.box([0, y - 0.2, z + 0.03], [width, 0.15, 0.16], ASHLAR);
	b.at(0, 0, z, 0, () => shieldStone(b, 0, 4.62, 0.72));
	// Higher than the wall beside it.
	const breast = 1.12;
	b.box([0, y + breast / 2, z - 0.21], [width, breast, 0.42], RUBBLE, {
		open: true,
	});
	for (const x of [-1.5, 0, 1.5]) {
		b.box([x, y + breast + 0.42, z - 0.21], [0.92, 0.84, 0.42], RUBBLE, {
			open: true,
		});
		b.box([x, y + breast + 0.9, z - 0.21], [1.05, 0.13, 0.56], ASHLAR);
	}
	for (const side of [-1, 1]) {
		b.box(
			[side * (width / 2 - 0.17), y + 0.4, 0.75],
			[0.34, 0.8, 1.2],
			RUBBLE,
			{ open: true },
		);
	}
	if (isFine) railing(b, width, -z + 0.1);
}

/** A small door in the wall, just wide enough for a man; the walk leads on above it. */
const POSTERN = { radius: 0.62, spring: 1.45 } as const;

function postern(b: ModelBuilder, isFine: boolean, isOpen: boolean): void {
	const { radius, spring } = POSTERN;
	const y = WALL.walk;
	gateBlock(b, {
		width: METERS_PER_TILE,
		height: y,
		depth: WALL.thickness,
		radius,
		spring,
		grate: null,
	});
	course(b, -HALF, HALF, OUT, isFine);
	battlement(b, METERS_PER_TILE, y, OUT, TWO, 1.16, isFine);
	const at = -radius + 0.02;
	b.at(at, 0, OUT - 0.42, isOpen ? 1.45 : 0, () => {
		const boards = 4;
		const wide = (2 * radius - 0.04) / boards;
		for (let i = 0; i < boards; i++) {
			const x = wide * (i + 0.5);
			const off = (x - radius) / radius;
			const top = spring + Math.sqrt(1 - off * off) * radius - 0.05;
			b.box([x, top / 2, 0], [wide - 0.015, top, 0.1], {
				layer: "planks",
				color: i % 2 ? [0.62, 0.52, 0.44] : [0.7, 0.58, 0.48],
			});
		}
		for (const height of [0.45, 1.35]) {
			b.box([radius, height, 0], [2 * radius - 0.1, 0.1, 0.16], IRON_BAND);
		}
	});
	if (isFine) railing(b, METERS_PER_TILE, -OUT + 0.08);
}

/** Lies over a gate that has suffered. */
function gateScars(b: ModelBuilder): void {
	const z = GATE.depth / 2;
	dent(b, -1.52, 2.6, 0.42, z + 0.37);
	dent(b, 1.5, 1.5, 0.4, z + 0.37);
	dent(b, 0.75, 3.75, 0.5, z);
	dent(b, -0.8, 4.4, 0.34, z);
	stones(
		b,
		41,
		9,
		(random) => [
			(random() < 0.5 ? -1 : 1) * (1.2 + random() * 0.9),
			0.1,
			z + 0.5 + random() * 0.8,
		],
		0.3,
	);
}

function tower(b: ModelBuilder, isFine: boolean, stage: Stage): void {
	const { walk, radius, room } = TOWER;
	const segments = isFine ? 20 : 12;
	b.round(
		[0, -DEEP, 0],
		DEEP + 1.5,
		radius * 1.17,
		radius,
		segments,
		RUBBLE,
		null,
	);
	b.round([0, 1.5, 0], walk - 2.6, radius, radius, segments, RUBBLE, null);
	b.round([0, walk - 1.1, 0], 0.55, radius, room, segments, RUBBLE_DARK, null);
	const lost =
		stage === "brittle" ? [1, 2, 3, 4] : stage === "damaged" ? [2, 5] : [];
	// The wall of the platform, seen from both sides. Merlons stand on every other part.
	const parts = 16;
	const inner = room - 0.4;
	const wide = 2 * room * Math.tan(Math.PI / parts);
	for (let i = 0; i < parts; i++) {
		const isLost = lost.includes(i >> 1);
		const breast = stage === "brittle" && isLost ? 0.2 + 0.2 * (i % 2) : 0.75;
		b.at(0, 0, 0, (2 * Math.PI * i) / parts, () => {
			b.box(
				[0, walk + (breast - 0.55) / 2, room - 0.19],
				[wide, breast + 0.55, 0.4],
				RUBBLE,
				{ open: true },
			);
			if (isLost || i % 2) return;
			const top = walk + 0.75;
			b.box([0, top + 0.42, room - 0.19], [wide * 1.12, 0.84, 0.4], RUBBLE, {
				open: true,
			});
			b.box([0, top + 0.9, room - 0.19], [wide * 1.24, 0.13, 0.54], ASHLAR, {
				open: !isFine,
			});
		});
	}
	const deck = Array.from({ length: parts }, (_, i): Vec3 => {
		const angle = (2 * Math.PI * (i + 0.5)) / parts;
		return [
			Math.sin(angle) * (inner + 0.25),
			walk,
			Math.cos(angle) * (inner + 0.25),
		];
	});
	b.polygon(
		deck,
		PLANKS,
		deck.map(([x, , z]) => [x, z] as const),
	);
	b.round(
		[0, 4.1, 0],
		0.16,
		radius + 0.07,
		radius + 0.07,
		segments,
		ASHLAR,
		null,
	);
	for (const [direction, y] of [
		[0.5, 2.6],
		[-0.75, 5.4],
		[1.9, 5.4],
		[3.4, 2.8],
		[-2, 2.6],
	] as const) {
		onFacet(b, direction, radius, segments, () => slit(b, 0, y, 0.85));
	}
	if (stage !== "brittle") castlePole(b, [0, walk, 0], TOWER_POLE);
	if (stage === "intact") return;
	for (const [direction, y, size] of [
		[1, 4.9, 0.6],
		[-0.2, 3.3, 0.5],
		[2.6, 5.6, 0.55],
	] as const) {
		onFacet(b, direction, radius, segments, () =>
			dent(b, 0, y, size * (stage === "brittle" ? 1.4 : 1), 0.02),
		);
	}
	stones(b, 21, stage === "brittle" ? 14 : 6, (random) => {
		const angle = random() * 6.3;
		const far = radius + 0.7 + random() * 0.6;
		return [Math.sin(angle) * far, 0.12, Math.cos(angle) * far];
	});
}

/** What stays standing beside a breach: towards +x still a whole wall, its edge at x = 0. */
function stub(b: ModelBuilder, isFine: boolean): void {
	masonry(
		b,
		[
			[-1.45, 0.25],
			[-1.2, 0.35],
			[-1.12, 1.15],
			[-0.92, 1.25],
			[-0.84, 2.2],
			[-0.62, 2.3],
			[-0.55, 3.3],
			[-0.3, 3.45],
			[-0.22, 4.55],
			[0, 4.7],
		],
		WALL.thickness - 0.02,
		STONES,
	);
	foot(b, -1.2, 0, OUT - 0.01);
	if (isFine) dent(b, -0.45, 1.7, 0.4, OUT - 0.01);
}

function heap(b: ModelBuilder, isFine: boolean): void {
	b.round([0, -0.6, 0.3], 1.9, 2.3, 0.6, 9, {
		layer: "rubble",
		color: [0.86, 0.82, 0.75],
	});
	stones(
		b,
		33,
		isFine ? 84 : 26,
		(random) => {
			const [angle, far] = [random() * 6.3, random() ** 0.75 * 3.1];
			const [x, z] = [
				Math.sin(angle) * far * 0.85,
				Math.cos(angle) * far + 0.4,
			];
			return [x, Math.max(0.12, 1.18 - far * 0.46), z];
		},
		isFine ? 0.46 : 0.62,
	);
	b.box([0.5, 1.05, 0.7], [0.2, 0.2, 2.6], OAK_DARK, { turn: [0.45, 0.7, 0] });
	if (!isFine) return;
	b.box([-0.8, 1.05, -0.5], [0.16, 0.16, 2], OAK_DARK, {
		turn: [-0.35, 2.2, 0],
	});
}

/** Pointed log, thicker below. */
function log(
	b: ModelBuilder,
	x: number,
	height: number,
	radius: number,
	isFine: boolean,
	lean = 0,
	isCut = false,
): void {
	const sides = isFine ? 7 : 4;
	const tip = isCut ? 0 : 0.5;
	const surface = Math.round(x * 5) % 2 ? BARK : BARK_DARK;
	const foot: Vec3 = [x, -1.1, 0];
	const neck: Vec3 = [x + lean * 0.4, height - tip, lean];
	if (lean === 0) {
		const cap = isCut ? FRESH : null;
		b.round(foot, neck[1] - foot[1], radius, radius, sides, surface, cap);
	} else b.bar(foot, neck, radius, sides, surface, FRESH);
	if (!isCut) b.round(neck, tip, radius * 0.98, 0, sides, FRESH, null);
}

const PALISADE = 3;

function palisade(b: ModelBuilder, isFine: boolean, stage: Stage): void {
	const count = isFine ? 10 : 8;
	const step = METERS_PER_TILE / count;
	const random = createRandom(71);
	for (let i = 0; i < count; i++) {
		const x = -HALF + step * (i + 0.5);
		const high = PALISADE + (random() - 0.5) * 0.3;
		if (stage === "damaged") {
			const isCut = i % 4 === 1;
			log(
				b,
				x,
				isCut ? high * 0.72 : high,
				step * 0.52,
				isFine,
				i % 4 === 2 ? -0.35 : 0,
				isCut,
			);
		} else if (stage === "brittle") {
			if (i === 4) continue;
			const isCut = i % 3 === 0;
			log(
				b,
				x,
				isCut ? high * (0.35 + 0.1 * (i % 2)) : high * 0.95,
				step * 0.52,
				isFine,
				(i % 2 ? -0.75 : 0.5) * (i % 3),
				isCut,
			);
		} else log(b, x, high, step * 0.52, isFine);
	}
	if (stage === "brittle") {
		b.bar([-0.8, 0.15, 0.8], [1.6, 0.2, 1.3], 0.17, isFine ? 7 : 4, BARK);
		return;
	}
	if (!isFine) return;
	// Two rails nailed on from inside.
	for (const y of [1.0, 2.05]) {
		b.box([0, y, -step * 0.52 - 0.05], [METERS_PER_TILE, 0.18, 0.12], OAK_DARK);
	}
}

function palisadeGate(b: ModelBuilder, isFine: boolean, state: Leaves): void {
	const half = 1.3;
	for (const side of [-1, 1]) {
		b.bar(
			[side * (half + 0.22), -1.1, 0],
			[side * (half + 0.22), 3.7, 0],
			0.24,
			isFine ? 8 : 5,
			BARK_DARK,
			FRESH,
		);
		b.bar(
			[side * (half + 0.52), -1.1, 0],
			[side * (half + 0.52), 2.6, 0],
			0.18,
			isFine ? 7 : 4,
			BARK,
		);
		b.round(
			[side * (half + 0.52), 2.6, 0],
			0.5,
			0.18,
			0,
			isFine ? 7 : 4,
			FRESH,
			null,
		);
	}
	b.bar(
		[-half - 0.55, 3.25, 0],
		[half + 0.55, 3.25, 0],
		0.17,
		isFine ? 7 : 4,
		BARK_DARK,
		FRESH,
	);
	leaves(b, state, half, () => 2.75, -0.02);
	if (state === "shut")
		b.box([0, 1.25, -0.16], [2 * half, 0.2, 0.16], OAK_DARK);
}

/** Pointed stakes on two rails that fall before the leaves of a gate of wood. */
function palisadeGrate(b: ModelBuilder, isFine: boolean): void {
	const z = 0.22;
	for (let i = -3; i <= 3; i++) {
		const x = i * 0.37;
		b.bar([x, 0.28, z], [x, 2.9, z], 0.07, isFine ? 6 : 4, BARK_DARK, FRESH);
		b.round([x, 0.03, z], 0.25, 0.012, 0.07, 4, FRESH, null);
	}
	for (const y of [0.75, 1.65, 2.55]) {
		b.box([0, y, z + 0.09], [2.5, 0.16, 0.08], OAK_DARK);
	}
}

/** Broken wood in front of a gate that has suffered. */
function palisadeGateScars(b: ModelBuilder): void {
	b.bar([-2, 0.12, 0.7], [-0.7, 0.5, 0.25], 0.16, 5, BARK, FRESH);
	b.bar([1.9, 0.12, 0.9], [0.9, 0.16, 0.5], 0.15, 5, BARK_DARK, FRESH);
	b.box([0.6, 1.5, 0.1], [0.5, 0.16, 0.05], FRESH, { turn: [0, 0, 0.6] });
	b.box([-0.7, 1.9, 0.1], [0.6, 0.13, 0.05], FRESH, { turn: [0, 0, -0.9] });
}

function palisadeHeap(b: ModelBuilder, isFine: boolean): void {
	const random = createRandom(83);
	for (let i = 0; i < (isFine ? 9 : 6); i++) {
		const angle = random() * 1.2 - 0.6 + (i % 2) * 1.5;
		const [x, z] = [random() * 1.6 - 0.8, random() * 2 - 1];
		const reach = 1 + random() * 0.5;
		const [dx, dz] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
		const y = 0.15 + (i > 4 ? 0.28 : 0);
		b.bar(
			[x - dx, y, z - dz],
			[x + dx, y + random() * 0.3, z + dz],
			0.18,
			isFine ? 7 : 4,
			i % 2 ? BARK : BARK_DARK,
			FRESH,
		);
	}
	for (const x of [-1.6, 1.5]) log(b, x, 1.0, 0.2, isFine, 0, true);
}

/** Light scaffold on the inner side while men work on a piece. */
function scaffold(b: ModelBuilder): void {
	const pole: Surface = { layer: "oak", color: [1.25, 1.2, 1.1] };
	const [near, far] = [-OUT - 0.35, -OUT - 1.35];
	for (const x of [-1.7, 0, 1.7]) {
		for (const z of [near, far]) b.bar([x, -1, z], [x, 5.3, z], 0.07, 5, pole);
	}
	for (const y of [2.1, 4]) {
		b.box([0, y, (near + far) / 2], [3.8, 0.07, 1.05], {
			layer: "planks",
			color: [1.2, 1.15, 1.05],
		});
		b.bar([-1.9, y - 0.1, far], [1.9, y - 0.1, far], 0.055, 4, pole);
		b.bar([-1.9, y + 0.85, far], [1.9, y + 0.85, far], 0.045, 4, pole);
	}
	for (const x of [-0.95, -0.5])
		b.bar([x, 0, far - 0.75], [x, 2.6, far], 0.05, 4, pole);
	for (let i = 1; i < 6; i++) {
		b.bar(
			[-0.95, i * 0.4, far - 0.75 + i * 0.115],
			[-0.5, i * 0.4, far - 0.75 + i * 0.115],
			0.035,
			4,
			pole,
		);
	}
}

const OUTWALL = { height: 2.5, thickness: 1.1 } as const;

/** Low wall without a walk, capped with sloping stone. */
function outwall(b: ModelBuilder, isFine: boolean, stage: Stage): void {
	const { height, thickness } = OUTWALL;
	const z = thickness / 2;
	const top = height - 0.2;
	if (stage === "brittle") {
		masonry(
			b,
			[
				[-HALF, top],
				[-1.3, top - 0.2],
				[-0.7, 1.1],
				[0.1, 0.8],
				[0.8, 1.5],
				[1.4, top],
				[HALF, top],
			],
			thickness,
			STONES,
		);
		stones(b, 51, isFine ? 12 : 5, (random) => [
			random() * 2.8 - 1.4,
			0.12,
			z + 0.3 + random() * 0.8,
		]);
		return;
	}
	masonry(
		b,
		[
			[-HALF, top],
			[HALF, top],
		],
		thickness,
		RUBBLE_DARK,
	);
	// The coping throws the rain off to both sides.
	const gap = stage === "damaged" ? 0.5 : null;
	for (const [from, to] of gap === null
		? ([[-HALF, HALF]] as const)
		: ([
				[-HALF, -gap],
				[gap + 0.3, HALF],
			] as const)) {
		for (const side of [-1, 1]) {
			b.box(
				[(from + to) / 2, top + 0.13, side * z * 0.5],
				[to - from, 0.14, z + 0.16],
				ASHLAR,
				{ turn: [side * 0.3, 0, 0] },
			);
		}
	}
	if (stage === "damaged") {
		dent(b, -0.9, 1.3, 0.46, z);
		dent(b, 0.7, 1.7, 0.4, z);
		stones(b, 53, isFine ? 7 : 3, (random) => [
			random() * 2.4 - 1,
			0.12,
			z + 0.3 + random() * 0.6,
		]);
	}
}

/** Round core in a bend of an outwall. */
function outwallJoint(b: ModelBuilder, isFine: boolean): void {
	const { height, thickness } = OUTWALL;
	const radius = thickness / 2 + 0.06;
	b.round(
		[0, -DEEP, 0],
		height - 0.15 + DEEP,
		radius,
		radius,
		isFine ? 12 : 8,
		RUBBLE,
		null,
	);
	b.round(
		[0, height - 0.15, 0],
		0.22,
		radius + 0.06,
		0,
		isFine ? 12 : 8,
		ASHLAR,
		null,
	);
}

const PLANKS_DARK: Surface = { layer: "planks", color: [0.66, 0.56, 0.48] };
/** How far a hoarding hangs over, and the height of its front over the walk. */
const HOARDING = { deep: 1.15, front: 1.75 } as const;

/** Gallery of planks on slanting struts, its back at the wall at `z`. */
function hoarding(
	b: ModelBuilder,
	isFine: boolean,
	length: number,
	z: number,
	/** Higher over a gate, whose breastwork is higher. */
	up = 0,
): void {
	const { deep, front } = HOARDING;
	const y = WALL.walk + up * 0.3;
	const out = z + deep;
	const count = Math.max(1, Math.round(length / 1.4));
	for (let i = 0; i < count; i++) {
		const x = -length / 2 + (length * (i + 0.5)) / count;
		b.bar(
			[x, y - 1.55, z - 0.06],
			[x, y - 0.1, out - 0.12],
			0.09,
			isFine ? 6 : 4,
			OAK_DARK,
		);
		b.box([x, y - 0.08, z + deep / 2], [0.17, 0.17, deep + 0.1], OAK_DARK);
	}
	// The floor has a gap along the wall for stones.
	b.box(
		[0, y + 0.04, z + deep * 0.68],
		[length, 0.08, deep * 0.64],
		PLANKS_DARK,
	);
	// Front with a row of narrow openings.
	const high = front + up * 0.7;
	const sill = high * 0.48;
	const lintel = high * 0.78;
	b.box([0, y + sill / 2, out], [length, sill, 0.1], PLANKS);
	b.box(
		[0, y + (lintel + high) / 2, out],
		[length, high - lintel, 0.1],
		PLANKS_DARK,
	);
	const slits = Math.max(1, Math.round(length / 1.35));
	const wide = length / slits;
	for (let i = 0; i <= slits; i++) {
		const isEnd = i === 0 || i === slits;
		const size = isEnd ? (wide - 0.42) / 2 : wide - 0.42;
		const x =
			i === 0
				? -length / 2 + size / 2
				: i === slits
					? length / 2 - size / 2
					: -length / 2 + wide * i;
		b.box(
			[x, y + (sill + lintel) / 2, out],
			[size, lintel - sill, 0.1],
			PLANKS,
		);
	}
	// Seen through the openings it is dark inside.
	b.box(
		[0, y + (sill + lintel) / 2, out - 0.12],
		[length, lintel - sill, 0.02],
		DARK,
	);
	const back = z - WALL.parapet - 0.1;
	const over = out + 0.28;
	const rise = 0.62;
	const flat = over - back;
	b.box(
		[0, y + high + rise / 2, (back + over) / 2],
		[length, 0.12, Math.hypot(flat, rise)],
		SHINGLE_WARM,
		{ turn: [Math.atan2(rise, flat), 0, 0] },
	);
}

/** Closes the gallery between two free sides of a corner, to +z and +x. */
function hoardingCorner(b: ModelBuilder, isFine: boolean): void {
	const { deep, front } = HOARDING;
	const near = WALL.pillar / 2;
	const middle = near + deep / 2;
	const y = WALL.walk;
	b.bar(
		[near - 0.1, y - 1.6, near - 0.1],
		[near + deep - 0.1, y - 0.1, near + deep - 0.1],
		0.11,
		isFine ? 6 : 4,
		OAK_DARK,
	);
	b.box(
		[middle, y + front / 2, middle],
		[deep + 0.1, front, deep + 0.1],
		PLANKS,
	);
	b.box(
		[middle + 0.05, y + front + 0.24, middle + 0.05],
		[deep + 0.6, 0.48, deep + 0.6],
		SHINGLE_WARM,
		{ taper: 0.25 },
	);
}

/** Ring of planks around the platform of a tower. */
function hoardingTower(b: ModelBuilder, isFine: boolean): void {
	const { walk, room, radius } = TOWER;
	const parts = isFine ? 12 : 8;
	const out = room + 0.95;
	const wide = 2 * out * Math.tan(Math.PI / parts);
	const y = walk - 0.1;
	const high = 1.9;
	const rise = 0.5;
	for (let i = 0; i < parts; i++) {
		b.at(0, 0, 0, (2 * Math.PI * i) / parts, () => {
			b.bar(
				[0, y - 1.7, radius - 0.05],
				[0, y - 0.05, out - 0.15],
				0.09,
				isFine ? 6 : 4,
				OAK_DARK,
			);
			b.box([0, y + 0.04, room + 0.55], [wide, 0.08, 0.85], PLANKS_DARK);
			b.box([0, y + 0.45, out], [wide, 0.9, 0.1], PLANKS);
			b.box([0, y + 1.65, out], [wide, 0.5, 0.1], PLANKS_DARK);
			for (const side of [-1, 1]) {
				const size = (wide - 0.4) / 2;
				b.box(
					[side * (wide / 2 - size / 2), y + 1.15, out],
					[size, 0.5, 0.1],
					PLANKS,
				);
			}
			b.box([0, y + 1.15, out - 0.12], [wide, 0.5, 0.02], DARK);
			const [back, over] = [room - 0.45, out + 0.28];
			b.box(
				[0, y + high + rise / 2, (back + over) / 2],
				[wide * 1.04, 0.12, Math.hypot(over - back, rise)],
				SHINGLE_WARM,
				{ turn: [Math.atan2(rise, over - back), 0, 0] },
			);
		});
	}
}

/** Platform of a turret and the pole on it, in metres. */
export const TURRET_TOP = WALL.walk + 1.55;
export const TURRET_POLE = 3.4;

/** Slender round tower on the corner of an outwork, higher than its walk. */
function turret(b: ModelBuilder, isFine: boolean): void {
	const segments = isFine ? 14 : 8;
	const radius = 1.05;
	const top = TURRET_TOP;
	b.round(
		[0, -DEEP, 0],
		DEEP + 1,
		radius * 1.25,
		radius,
		segments,
		RUBBLE,
		null,
	);
	b.round([0, 1, 0], top - 1.4, radius, radius, segments, RUBBLE, null);
	b.round(
		[0, top - 0.4, 0],
		0.4,
		radius,
		radius + 0.22,
		segments,
		RUBBLE_DARK,
		PLANKS,
	);
	const parts = 12;
	const edge = radius + 0.06;
	const wide = 2 * (radius + 0.22) * Math.tan(Math.PI / parts);
	for (let i = 0; i < parts; i++) {
		b.at(0, 0, 0, (2 * Math.PI * i) / parts, () => {
			const high = i % 2 ? 0.35 : 1;
			b.box([0, top + high / 2, edge], [wide, high, 0.3], RUBBLE);
			if (i % 2) return;
			b.box([0, top + high + 0.05, edge], [wide * 1.15, 0.11, 0.42], ASHLAR);
		});
	}
}

const BUILDERS: Record<
	WallModelName,
	(b: ModelBuilder, isFine: boolean) => void
> = {
	wall: (b, isFine) => wall(b, isFine, "intact", false),
	wallSlit: (b, isFine) => wall(b, isFine, "intact", true),
	wallDamaged: (b, isFine) => wall(b, isFine, "damaged", false),
	wallBrittle: (b, isFine) => wall(b, isFine, "brittle", false),
	arm: (b, isFine) => arm(b, isFine),
	armRailed: (b, isFine) => arm(b, isFine, false),
	armOpen: (b, isFine) => arm(b, isFine, true, false),
	armBare: (b, isFine) => arm(b, isFine, false, false),
	floor,
	pillar: (b) => pillar(b, false),
	pillarBroken: (b) => pillar(b, true),
	breast: (b, isFine) => breast(b, isFine, false),
	breastDamaged: (b, isFine) => breast(b, isFine, true),
	rail: (b) => railing(b, WALL.pillar, WALL.pillar / 2 - 0.08),
	joint,
	stairs,
	gateHalf: (b, isFine) => gate(b, isFine, "half"),
	gateOpen: (b, isFine) => gate(b, isFine, "open"),
	gateShut: (b, isFine) => gate(b, isFine, "shut"),
	gateBare: (b, isFine) => gate(b, isFine, "open", false),
	grate: (b) => grille(b, { ...GATE, height: WALL.walk, grate: GRATE.shut }),
	gateScars,
	posternShut: (b, isFine) => postern(b, isFine, false),
	posternOpen: (b, isFine) => postern(b, isFine, true),
	tower: (b, isFine) => tower(b, isFine, "intact"),
	towerDamaged: (b, isFine) => tower(b, isFine, "damaged"),
	towerBrittle: (b, isFine) => tower(b, isFine, "brittle"),
	stub,
	heap,
	palisade: (b, isFine) => palisade(b, isFine, "intact"),
	palisadeDamaged: (b, isFine) => palisade(b, isFine, "damaged"),
	palisadeBrittle: (b, isFine) => palisade(b, isFine, "brittle"),
	post: (b, isFine) => log(b, 0, PALISADE + 0.15, 0.24, isFine),
	palisadeGateHalf: (b, isFine) => palisadeGate(b, isFine, "half"),
	palisadeGateOpen: (b, isFine) => palisadeGate(b, isFine, "open"),
	palisadeGateShut: (b, isFine) => palisadeGate(b, isFine, "shut"),
	palisadeGateScars,
	palisadeGrate,
	palisadeHeap,
	scaffold,
	outwall: (b, isFine) => outwall(b, isFine, "intact"),
	outwallDamaged: (b, isFine) => outwall(b, isFine, "damaged"),
	outwallBrittle: (b, isFine) => outwall(b, isFine, "brittle"),
	outwallJoint,
	hoarding: (b, isFine) => hoarding(b, isFine, METERS_PER_TILE, OUT),
	hoardingArm: (b, isFine) => hoarding(b, isFine, HALF - WALL.armFrom, OUT),
	hoardingCorner,
	hoardingSide: (b, isFine) =>
		hoarding(b, isFine, WALL.pillar, WALL.pillar / 2),
	hoardingGate: (b, isFine) =>
		hoarding(b, isFine, METERS_PER_TILE, GATE.depth / 2 + 0.35, 0.75),
	hoardingTower,
	turret,
	mast: (b) => castlePole(b, [0, TURRET_TOP, 0], TURRET_POLE),
};

/** Without `isFine` a piece does without what weak graphics cannot afford. */
export function wallModel(name: WallModelName, isFine: boolean): ModelMesh {
	const b = new ModelBuilder();
	BUILDERS[name](b, isFine);
	return b.build();
}
