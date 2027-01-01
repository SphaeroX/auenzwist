/** Parts that only the castle has: walls with a walk, arches, tower roofs, stairs, people. */

import {
	DARK,
	FOUNDATION,
	HOUSE_CLOTH,
	OAK,
	OAK_DARK,
	onFacet,
	PLANKS,
	RUBBLE,
	RUBBLE_DARK,
	SHINGLE,
	THATCH,
} from "./building-parts";
import type { ModelBuilder, Surface, Vec3 } from "./model-builder";

/** Dressed stone around openings. */
export const ASHLAR: Surface = { layer: "plain", color: [0.8, 0.75, 0.64] };
const ASHLAR_WORN: Surface = { layer: "plain", color: [0.7, 0.655, 0.55] };
const IRON_DARK: Surface = { layer: "plain", color: [0.2, 0.17, 0.14] };
const HAY: Surface = { ...THATCH, color: [1.12, 1.05, 0.85] };

type Flat = readonly [x: number, y: number];

/** Upright flat shape in the plane `z`, seen from +z, counter-clockwise. */
export function plate(
	b: ModelBuilder,
	points: readonly Flat[],
	z: number,
	surface: Surface,
): void {
	b.polygon(
		points.map(([x, y]): Vec3 => [x, y, z]),
		surface,
		points,
	);
}

/** Points of a round arch from left to right. */
function archPoints(
	x: number,
	spring: number,
	radius: number,
	steps: number,
): Flat[] {
	return Array.from({ length: steps + 1 }, (_, i): Flat => {
		const angle = Math.PI * (1 - i / steps);
		return [x + Math.cos(angle) * radius, spring + Math.sin(angle) * radius];
	});
}

/** Painted crest of the owner, drawn as a sprite. It looks to +z. */
export interface Crest {
	/** Middle in metres. */
	x: number;
	y: number;
	z: number;
	width: number;
}

export interface WallShape {
	length: number;
	/** Height of the walk. */
	height: number;
	thickness: number;
	/** Factor on parapet and railing. */
	scale: number;
	/** Places of the slits along the wall, in metres from its middle. */
	slits: readonly number[];
}

/** Straight wall, its middle line along x, its outside to +z. */
export function curtainWall(
	b: ModelBuilder,
	{ length, height, thickness, scale, slits }: WallShape,
): void {
	const out = thickness / 2;
	b.box(
		[0, (height - FOUNDATION) / 2, 0],
		[length, height + FOUNDATION, thickness],
		RUBBLE,
		{ open: true },
	);
	// Sloping foot.
	b.box(
		[0, (0.9 * scale - FOUNDATION) / 2, 0],
		[length, 0.9 * scale + FOUNDATION, thickness + 0.55 * scale],
		RUBBLE,
		{ open: true, taper: 0.93 },
	);
	parapet(b, length, height, out, scale);
	// The walk hangs over the yard on beams.
	const walk = 0.75 * scale;
	b.box(
		[0, height + 0.05, -out - walk / 2 + 0.55 * scale],
		[length, 0.12, walk + 1.1 * scale],
		PLANKS,
	);
	const rail = -out - walk + 0.08;
	const posts = Math.max(1, Math.round(length / (2.4 * scale)));
	for (let i = 0; i < posts; i++) {
		const x = -length / 2 + (length * (i + 0.5)) / posts;
		b.box(
			[x, height + 0.5 * scale, rail],
			[0.11, 1.1 * scale, 0.11],
			OAK_DARK,
			{ open: true },
		);
		b.box(
			[x, height - 0.32 * scale, -out - walk * 0.4],
			[0.14, 0.14, walk * 1.15],
			OAK_DARK,
			{ turn: [-0.75, 0, 0] },
		);
	}
	b.box([0, height + 1.02 * scale, rail], [length, 0.1, 0.1], OAK_DARK);
	for (const x of slits) {
		b.at(x, 0, out, 0, () => slit(b, 0, height * 0.55, scale));
	}
}

/** Top of a merlon above the walk, for a parapet of scale 1. */
export const MERLON_TOP = 1.72;
const merlons = (length: number, scale: number): number =>
	Math.max(2, Math.round(length / (1.75 * scale)));
/** From the middle of a parapet to its last merlon. */
export const lastMerlon = (length: number, scale: number): number =>
	(length / 2) * (1 - 1 / merlons(length, scale));

/** Breastwork with merlons along x, its outside at `z`. */
export function parapet(
	b: ModelBuilder,
	length: number,
	y: number,
	z: number,
	scale: number,
): void {
	const thick = 0.42 * scale;
	const middle = z - thick / 2;
	b.box([0, y + 0.35 * scale, middle], [length, 0.7 * scale, thick], RUBBLE, {
		open: true,
	});
	const count = merlons(length, scale);
	const step = length / count;
	for (let i = 0; i < count; i++) {
		const x = -length / 2 + step * (i + 0.5);
		b.box(
			[x, y + 1.15 * scale, middle],
			[step * 0.58, 0.9 * scale, thick],
			RUBBLE,
			{ open: true },
		);
		b.box(
			[x, y + 1.65 * scale, middle],
			[step * 0.66, 0.13 * scale, thick + 0.14 * scale],
			ASHLAR,
		);
	}
}

/** Narrow cross-shaped opening in dressed stone, cheaper than a set of boxes. */
export function slit(b: ModelBuilder, x: number, y: number, scale = 1): void {
	b.box([x, y, 0], [0.44 * scale, 1.5 * scale, 0.09], ASHLAR_WORN);
	const bar = (w: number, h: number, cy: number): void => {
		const [r, t] = [(w * scale) / 2, (h * scale) / 2];
		plate(
			b,
			[
				[x - r, y + cy - t],
				[x + r, y + cy - t],
				[x + r, y + cy + t],
				[x - r, y + cy + t],
			],
			0.055,
			DARK,
		);
	};
	bar(0.14, 1.25, 0);
	bar(0.36, 0.13, 0.15 * scale);
}

export interface GateShape {
	width: number;
	height: number;
	depth: number;
	/** Half width of the passage and height where the arch begins. */
	radius: number;
	spring: number;
	/** Lower edge of the raised grate, `null` without one. */
	grate: number | null;
}

const ARCH_STEPS = 12;

/** Block of masonry with a vaulted passage along z. */
export function gateBlock(b: ModelBuilder, shape: GateShape): void {
	const { width, height, depth, radius, spring, grate } = shape;
	const w = width / 2;
	const z = depth / 2;
	const arch = archPoints(0, spring, radius, ARCH_STEPS);
	const face = (surface: Surface): void => {
		for (const side of [-1, 1]) {
			const [x0, x1] = side < 0 ? [-w, -radius] : [radius, w];
			plate(
				b,
				[
					[x0, -FOUNDATION],
					[x1, -FOUNDATION],
					[x1, height],
					[x0, height],
				],
				z,
				surface,
			);
		}
		for (let i = 0; i < ARCH_STEPS; i++) {
			const [x0, y0] = arch[i] as Flat;
			const [x1, y1] = arch[i + 1] as Flat;
			plate(
				b,
				[
					[x0, y0],
					[x1, y1],
					[x1, height],
					[x0, height],
				],
				z,
				surface,
			);
		}
	};
	const trim = (): void => {
		// Wedge stones of the arch and the blocks below it.
		const outer = archPoints(0, spring, radius + 0.5, ARCH_STEPS);
		const front = z + 0.08;
		for (let i = 0; i < ARCH_STEPS; i++) {
			const [a, c] = [arch[i] as Flat, arch[i + 1] as Flat];
			const [d, e] = [outer[i + 1] as Flat, outer[i] as Flat];
			const stone = i % 2 === 0 ? ASHLAR : ASHLAR_WORN;
			plate(b, [a, c, d, e], front, stone);
			b.polygon(
				[
					[e[0], e[1], front],
					[d[0], d[1], front],
					[d[0], d[1], z],
					[e[0], e[1], z],
				],
				stone,
				[
					[0, 0],
					[0.5, 0],
					[0.5, 0.1],
					[0, 0.1],
				],
			);
		}
		const blocks = Math.max(3, Math.round(spring / 0.55));
		for (const side of [-1, 1]) {
			for (let i = 0; i < blocks; i++) {
				const wide = i % 2 === 0 ? 0.62 : 0.42;
				b.box(
					[side * (radius + wide / 2), ((i + 0.5) * spring) / blocks, z + 0.02],
					[wide, spring / blocks - 0.02, 0.12],
					i % 2 === 0 ? ASHLAR : ASHLAR_WORN,
					{ open: true },
				);
			}
		}
	};
	face(RUBBLE);
	trim();
	b.at(0, 0, 0, Math.PI, () => {
		face(RUBBLE);
		trim();
	});
	// Outer sides and the top.
	for (const side of [-1, 1]) {
		b.at(side * w, 0, 0, (side * Math.PI) / 2, () =>
			plate(
				b,
				[
					[-z, -FOUNDATION],
					[z, -FOUNDATION],
					[z, height],
					[-z, height],
				],
				0,
				RUBBLE,
			),
		);
	}
	b.box([0, height, 0], [width, 0.1, depth], PLANKS, { open: true });
	// Inside of the passage.
	const way: Flat[] = [[-radius, -FOUNDATION], ...arch, [radius, -FOUNDATION]];
	let run = 0;
	for (let i = 0; i < way.length - 1; i++) {
		const [x0, y0] = way[i] as Flat;
		const [x1, y1] = way[i + 1] as Flat;
		const next = run + Math.hypot(x1 - x0, y1 - y0);
		b.polygon(
			[
				[x0, y0, z],
				[x0, y0, -z],
				[x1, y1, -z],
				[x1, y1, z],
			],
			RUBBLE_DARK,
			[
				[0, run],
				[depth, run],
				[depth, next],
				[0, next],
			],
			[0.8, 0.6, 0.6, 0.8],
		);
		run = next;
	}
	if (grate !== null) grille(b, { ...shape, grate });
}

/** Grate of a gate, cut to the arch. */
export function grille(
	b: ModelBuilder,
	{ depth, radius, spring, grate }: GateShape & { grate: number },
): void {
	const back = depth / 2 - 0.55;
	const bars = 8;
	for (let i = 1; i < bars; i++) {
		const x = -radius + (2 * radius * i) / bars;
		const top = spring + Math.sqrt(radius * radius - x * x);
		b.box([x, (grate + top) / 2, back], [0.12, top - grate, 0.1], IRON_DARK, {
			open: true,
		});
		b.round([x, grate - 0.25, back], 0.25, 0.012, 0.07, 4, IRON_DARK, null);
	}
	for (let y = grate + 0.2; y < spring + radius - 0.25; y += 0.48) {
		const half =
			y < spring ? radius : Math.sqrt(radius * radius - (y - spring) ** 2);
		b.box([0, y, back], [2 * half, 0.11, 0.14], IRON_DARK);
	}
}

/**
 * Shield in the color of the house on a stone of its own. Middle of the top at `y`.
 * Returns where the crest is painted on.
 */
export function shieldStone(
	b: ModelBuilder,
	x: number,
	y: number,
	size: number,
): Crest {
	const outline = (grow: number): Flat[] => {
		const w = size * 0.5 + grow;
		return [
			[x, y - size * 1.22 - grow * 1.4],
			[x + w * 0.56, y - size * 0.86 - grow * 0.6],
			[x + w * 0.92, y - size * 0.46],
			[x + w, y + grow],
			[x - w, y + grow],
			[x - w * 0.92, y - size * 0.46],
			[x - w * 0.56, y - size * 0.86 - grow * 0.6],
		];
	};
	b.box(
		[x, y - size * 0.55, 0.03],
		[size * 1.5, size * 1.75, 0.12],
		RUBBLE_DARK,
	);
	plate(b, outline(size * 0.1), 0.11, ASHLAR);
	plate(b, outline(0), 0.13, HOUSE_CLOTH);
	return { x, y: y - size * 0.58, z: 0.17, width: size * 0.98 };
}

/** Two narrow round-arched lights side by side in one frame. */
export function twinWindow(
	b: ModelBuilder,
	x: number,
	y: number,
	scale = 1,
): void {
	const r = 0.24 * scale;
	const h = 1.05 * scale;
	const gap = 0.31 * scale;
	const head = archPoints(x, y + h, gap + r + 0.16 * scale, 6);
	const edge = gap + r + 0.16 * scale;
	plate(b, [[x - edge, y], [x + edge, y], ...head.reverse()], 0.04, ASHLAR);
	for (const side of [-1, 1]) {
		const cx = x + side * gap;
		plate(
			b,
			[
				[cx - r, y + 0.04],
				[cx + r, y + 0.04],
				...archPoints(cx, y + h, r, 6).reverse(),
			],
			0.07,
			DARK,
		);
	}
	b.box(
		[x, y - 0.06, 0.08],
		[2 * edge + 0.16 * scale, 0.14 * scale, 0.24],
		ASHLAR_WORN,
	);
}

/** Round-arched door of planks, its threshold at `y`. */
export function archedDoor(
	b: ModelBuilder,
	x: number,
	y: number,
	width: number,
	height: number,
): void {
	const r = width / 2;
	const spring = y + height - r;
	const frame = 0.2;
	plate(
		b,
		[
			[x - r - frame, y],
			[x + r + frame, y],
			...archPoints(x, spring, r + frame, 8).reverse(),
		],
		0.05,
		ASHLAR,
	);
	plate(
		b,
		[[x - r, y], [x + r, y], ...archPoints(x, spring, r, 8).reverse()],
		0.09,
		{ layer: "planks", color: [0.62, 0.55, 0.5] },
	);
	for (const share of [0.22, 0.62]) {
		b.box(
			[x, y + (height - r) * share, 0.1],
			[width * 0.92, 0.08, 0.06],
			IRON_DARK,
		);
	}
}

/** Round tower under a pointed roof with a closed guard room. */
export function roofedTower(
	b: ModelBuilder,
	x: number,
	z: number,
	radius: number,
	height: number,
	rise: number,
	scale: number,
	/** Direction of each slit and its share of the height. */
	slits: readonly (readonly [number, number])[] = [
		[0.9, 0.42],
		[-0.7, 0.3],
		[2.6, 0.42],
		[-2.3, 0.36],
	],
): void {
	const segments = 18;
	b.at(x, 0, z, 0, () => {
		b.round(
			[0, -FOUNDATION, 0],
			FOUNDATION + 1.6 * scale,
			radius * 1.14,
			radius,
			segments,
			RUBBLE,
			null,
		);
		b.round(
			[0, 1.6 * scale, 0],
			height - 1.6 * scale,
			radius,
			radius,
			segments,
			RUBBLE,
			null,
		);
		const room = radius + 0.28 * scale;
		const top = height - 0.4 * scale;
		b.round(
			[0, height - 2.7 * scale, 0],
			0.45 * scale,
			radius,
			room,
			segments,
			RUBBLE_DARK,
			null,
		);
		b.round(
			[0, height - 2.25 * scale, 0],
			2.25 * scale,
			room,
			room,
			segments,
			RUBBLE,
			null,
		);
		for (let i = 0; i < 6; i++) {
			const angle = (Math.PI / 3) * i + 0.35;
			b.at(Math.sin(angle) * room, 0, Math.cos(angle) * room, angle, () =>
				b.box(
					[0, height - 1.15 * scale, 0],
					[0.34 * scale, 0.85 * scale, 0.1],
					DARK,
				),
			);
		}
		// The eaves lie flatter than the point.
		const eaves = room + 0.55 * scale;
		b.round(
			[0, top + 0.02, 0],
			0.3 * scale,
			room - 0.1,
			eaves,
			segments,
			OAK_DARK,
			null,
		);
		b.round(
			[0, top + 0.3 * scale, 0],
			rise * 0.2,
			eaves,
			eaves * 0.74,
			segments,
			SHINGLE,
			null,
		);
		b.round(
			[0, top + 0.3 * scale + rise * 0.2, 0],
			rise * 0.8,
			eaves * 0.74,
			0,
			segments,
			SHINGLE,
			null,
		);
		b.bar(
			[0, top + rise, 0],
			[0, top + rise + 0.95 * scale, 0],
			0.06,
			5,
			IRON_DARK,
		);
		for (const [direction, share] of slits) {
			onFacet(b, direction, radius, segments, () =>
				slit(b, 0, height * share, scale),
			);
		}
	});
}

/** Straight flight of stairs from the ground at x = 0 up to `height` at x = `run`. */
export function woodenStair(
	b: ModelBuilder,
	run: number,
	height: number,
	width: number,
): void {
	const steps = Math.max(5, Math.round(height / 0.36));
	for (let i = 0; i < steps; i++) {
		b.box(
			[(run * (i + 0.5)) / steps, (height * (i + 1)) / steps - 0.04, 0],
			[(run / steps) * 1.15, 0.08, width],
			PLANKS,
		);
	}
	const lean = Math.atan2(height, run);
	const length = Math.hypot(run, height);
	for (const z of [-width / 2, width / 2]) {
		b.box([run / 2, height / 2 - 0.1, z], [length, 0.24, 0.1], OAK_DARK, {
			turn: [0, 0, lean],
		});
	}
	b.box(
		[run / 2, height / 2 + 0.95, width / 2],
		[length, 0.09, 0.09],
		OAK_DARK,
		{ turn: [0, 0, lean] },
	);
	for (const share of [0.04, 0.35, 0.66, 0.97]) {
		b.box(
			[run * share, height * share + 0.45, width / 2],
			[0.1, 1.05, 0.1],
			OAK_DARK,
		);
	}
}

/** Pole with a knob; the flag itself is a sprite. Returns the place of the flag. */
export function castlePole(
	b: ModelBuilder,
	[x, y, z]: Vec3,
	height: number,
): Vec3 {
	b.bar([x, y, z], [x, y + height, z], 0.07, 5, OAK_DARK);
	b.box([x, y + height, z], [0.2, 0.2, 0.2], {
		layer: "plain",
		color: [0.72, 0.55, 0.24],
	});
	return [x, y + height - 0.15, z];
}

export function well(b: ModelBuilder, x: number, z: number): void {
	b.at(x, 0, z, 0.35, () => {
		b.round([0, -0.4, 0], 1.25, 0.95, 0.92, 12, RUBBLE, null);
		b.round([0, 0.84, 0], 0.12, 1.02, 1.02, 12, ASHLAR_WORN, DARK);
		for (const side of [-1, 1]) {
			b.box([side * 0.98, 1.1, 0], [0.14, 2.4, 0.14], OAK_DARK);
		}
		b.bar([-1, 1.75, 0], [1, 1.75, 0], 0.09, 6, OAK);
		b.bar([0.2, 1, 0], [0.2, 1.75, 0], 0.025, 4, HAY);
		for (const side of [-1, 1]) {
			b.box([0, 2.42, side * 0.4], [2.5, 0.08, 1.05], SHINGLE, {
				turn: [side * 0.62, 0, 0],
			});
		}
	});
}

/** Two-wheeled cart, its shafts to +x and resting on the ground. */
export function cart(b: ModelBuilder, x: number, z: number, yaw: number): void {
	b.at(x, 0, z, yaw, () => {
		b.box([0, 0.86, 0], [2.1, 0.1, 1.15], PLANKS);
		for (const side of [-1, 1]) {
			b.box([0, 1.12, side * 0.58], [2.1, 0.42, 0.07], PLANKS);
			b.box([1.75, 0.55, side * 0.4], [1.75, 0.09, 0.09], OAK, {
				turn: [0, 0, -0.42],
			});
			b.bar(
				[-0.1, 0.62, side * 0.68],
				[-0.1, 0.62, side * 0.78],
				0.62,
				12,
				OAK_DARK,
			);
			b.bar([-0.1, 0.62, side * 0.77], [-0.1, 0.62, side * 0.8], 0.42, 10, {
				layer: "oak",
				color: [1.25, 1.1, 0.95],
			});
		}
		for (const [px, pz, r] of [
			[-0.55, -0.2, 0.36],
			[0.1, 0.22, 0.4],
			[0.6, -0.15, 0.33],
		] as const) {
			b.round([px, 0.9, pz], 0.45, r, r, 7, HAY, null);
			b.round([px, 1.35, pz], 0.25, r, r * 0.35, 7, HAY);
		}
	});
}

export function haystack(
	b: ModelBuilder,
	x: number,
	z: number,
	size: number,
): void {
	const ring = (y: number, r: number) => ({
		y: y * size,
		x,
		z,
		rx: r * size,
		rz: r * size,
		surface: HAY,
	});
	b.lathe(
		[
			ring(0, 0.96),
			ring(0.45, 1.08),
			ring(1, 0.88),
			ring(1.4, 0.5),
			ring(1.6, 0.16),
		],
		10,
	);
}

const SKIN: Surface = { layer: "plain", color: [0.78, 0.6, 0.48] };
const HOSE: Surface = { layer: "cloth", color: [0.36, 0.3, 0.24] };
const FELT: Surface = { layer: "plain", color: [0.36, 0.27, 0.18] };
const HELMET: Surface = { layer: "plain", color: [0.6, 0.64, 0.68] };

/** Dress of those who stand about in the yard. */
export const WOOLS: readonly Surface[] = [
	{ layer: "cloth", color: [0.44, 0.2, 0.15] },
	{ layer: "cloth", color: [0.4, 0.43, 0.27] },
	{ layer: "cloth", color: [0.56, 0.45, 0.32] },
	{ layer: "cloth", color: [0.72, 0.64, 0.48] },
];

export interface Person {
	x: number;
	z: number;
	yaw: number;
	/** Ground or walk below the feet. */
	y?: number;
	/** `null` for a guard with helmet and spear in the color of the house. */
	wool: Surface | null;
	gown?: boolean;
}

/** Standing man or woman who never moves: a small solid, not a figure of the crowd. */
export function person(
	b: ModelBuilder,
	{ x, z, yaw, y = 0, wool, gown }: Person,
): void {
	const dress = wool ?? HOUSE_CLOTH;
	const ring = (height: number, rx: number, rz: number, surface: Surface) => ({
		y: height,
		x: 0,
		z: 0,
		rx,
		rz,
		surface,
	});
	b.at(x, y, z, yaw, () => {
		if (!gown) {
			for (const side of [-1, 1]) {
				b.box([side * 0.1, 0.32, 0], [0.15, 0.72, 0.18], HOSE, { open: true });
			}
		}
		b.lathe(
			[
				ring(gown ? 0.04 : 0.55, gown ? 0.33 : 0.25, 0.23, dress),
				ring(1.02, 0.18, 0.14, dress),
				ring(1.38, 0.23, 0.14, dress),
				ring(1.5, 0.09, 0.08, dress),
			],
			7,
		);
		for (const side of [-1, 1]) {
			b.bar([side * 0.23, 1.4, 0], [side * 0.29, 0.92, 0.1], 0.06, 5, dress);
		}
		b.lathe([ring(1.55, 0.09, 0.09, SKIN), ring(1.67, 0.11, 0.12, SKIN)], 7);
		if (wool) {
			b.round(
				[0, 1.68, 0],
				0.13,
				0.13,
				0.08,
				7,
				gown ? (WOOLS[3] ?? FELT) : FELT,
			);
			return;
		}
		b.round([0, 1.68, 0], 0.05, 0.22, 0.13, 8, HELMET, null);
		b.round([0, 1.72, 0], 0.16, 0.14, 0.05, 8, HELMET);
		b.bar([0.32, 0, 0.12], [0.32, 2.6, 0.12], 0.025, 4, OAK);
		b.round([0.32, 2.6, 0.12], 0.28, 0.05, 0, 4, HELMET, null);
	});
}

/** Field stones at the foot of a wall. */
export function boulder(
	b: ModelBuilder,
	x: number,
	z: number,
	size: number,
	turn: number,
): void {
	const stone: Surface = { layer: "earth", color: [0.82, 0.79, 0.72] };
	b.box([x, size * 0.16, z], [size * 1.45, size * 0.8, size], stone, {
		taper: 0.6,
		turn: [0.16, turn, 0.12],
	});
	b.box(
		[x + size * 0.18, size * 0.22, z - size * 0.1],
		[size * 0.95, size * 0.95, size * 1.05],
		stone,
		{ taper: 0.5, turn: [-0.2, turn + 0.8, 0.18] },
	);
}
