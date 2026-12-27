/** Building parts that several models share: halls, roofs, timber frames, battlements. */

import type { ModelBuilder, Surface, Vec3 } from "./model-builder";

export const RUBBLE: Surface = { layer: "rubble" };
export const RUBBLE_DARK: Surface = {
	layer: "rubble",
	color: [0.82, 0.8, 0.78],
};
export const PLASTER: Surface = { layer: "plaster", color: [1.1, 1.09, 1.07] };
export const OAK: Surface = { layer: "oak" };
export const OAK_DARK: Surface = { layer: "oak", color: [0.74, 0.62, 0.54] };
export const PLANKS: Surface = { layer: "planks" };
export const PLANKS_GREY: Surface = {
	layer: "planks",
	color: [0.95, 0.98, 1.04],
};
export const SHINGLE: Surface = { layer: "shingle" };
/** Newer shingles, not yet grey. */
export const SHINGLE_WARM: Surface = {
	layer: "shingle",
	color: [1.12, 0.98, 0.86],
};
export const TILE: Surface = { layer: "tile" };
export const THATCH: Surface = { layer: "thatch" };
/** Reed that has seen many winters. */
export const THATCH_OLD: Surface = {
	layer: "thatch",
	color: [0.86, 0.85, 0.83],
};
export const HAY: Surface = { layer: "thatch", color: [1.12, 1.04, 0.78] };
export const EARTH: Surface = { layer: "earth", color: [0.62, 0.52, 0.37] };
export const COBBLE: Surface = { layer: "cobble" };
export const HOUSE_CLOTH: Surface = { layer: "cloth", house: true };
const SACKCLOTH: Surface = { layer: "cloth", color: [0.6, 0.5, 0.35] };
export const LINEN: Surface = { layer: "cloth", color: [0.86, 0.81, 0.68] };
export const DARK: Surface = { layer: "plain", color: [0.09, 0.075, 0.06] };
export const IRON: Surface = { layer: "plain", color: [0.36, 0.37, 0.38] };
/** Fresh ends of trunks. */
const CUT_WOOD: Surface = { layer: "plain", color: [0.8, 0.66, 0.45] };
const WICKER: Surface = { layer: "planks", color: [0.98, 0.9, 0.8] };
export const ROCK: Surface = { layer: "earth", color: [0.74, 0.71, 0.64] };
export const ORE: Surface = { layer: "earth", color: [0.55, 0.34, 0.23] };
export const LEAF: Surface = { layer: "earth", color: [0.36, 0.47, 0.18] };

/** Walls reach this far into the ground, so that slopes leave no gap. */
export const FOUNDATION = 2.2;

export interface RoofShape {
	/** Length along the ridge (x) and depth across it (z) of the walls below. */
	width: number;
	depth: number;
	/** Height of the walls and rise of the roof above them. */
	eaves: number;
	rise: number;
	surface: Surface;
	thickness?: number;
	overhang?: number;
}

/** Two slopes with a visible thickness and a ridge along x. */
export function gableRoof(b: ModelBuilder, shape: RoofShape): void {
	const { width, depth, eaves, rise, surface } = shape;
	const thickness = shape.thickness ?? 0.16;
	const overhang = shape.overhang ?? 0.45;
	const half = depth / 2;
	const steep = rise / half;
	const reach = half + overhang;
	const x = width / 2 + overhang;
	const low = eaves - overhang * steep;
	const top = eaves + rise;
	const slant = Math.hypot(reach, top - low);
	const lift = thickness * Math.hypot(1, steep);
	for (const side of [1, -1]) {
		const outside = (px: number, share: number, up: number): Vec3 => [
			px * side,
			low + (top - low) * share + up,
			reach * (1 - share) * side,
		];
		b.polygon(
			[
				outside(-x, 0, lift),
				outside(x, 0, lift),
				outside(x, 1, lift),
				outside(-x, 1, lift),
			],
			surface,
			[
				[0, 0],
				[2 * x, 0],
				[2 * x, slant],
				[0, slant],
			],
			[0.86, 0.86, 1.04, 1.04],
		);
		b.polygon(
			[
				outside(x, 0, 0),
				outside(-x, 0, 0),
				outside(-x, 1, 0),
				outside(x, 1, 0),
			],
			OAK_DARK,
			[
				[0, 0],
				[0, 2 * x],
				[slant, 2 * x],
				[slant, 0],
			],
			[0.6, 0.6, 0.6, 0.6],
		);
		b.polygon(
			[
				outside(-x, 0, 0),
				outside(x, 0, 0),
				outside(x, 0, lift),
				outside(-x, 0, lift),
			],
			surface,
			[
				[0, 0],
				[2 * x, 0],
				[2 * x, lift],
				[0, lift],
			],
			[0.55, 0.55, 0.7, 0.7],
		);
		for (const end of [1, -1]) {
			const edge = [
				outside(x * end, 0, 0),
				outside(x * end, 1, 0),
				outside(x * end, 1, lift),
				outside(x * end, 0, lift),
			];
			b.polygon(
				end > 0 ? edge : edge.reverse(),
				surface,
				[
					[0, 0],
					[slant, 0],
					[slant, lift],
					[0, lift],
				],
				[0.75, 0.75, 0.75, 0.75],
			);
		}
	}
	if (surface.layer === "thatch") {
		reedRidge(b, 2 * x, top + lift, steep, surface);
		return;
	}
	b.box([0, top + lift, 0], [2 * x + 0.06, 0.18, 0.4], {
		...surface,
		color: [0.8, 0.78, 0.74],
	});
}

/** Second layer of reed over the ridge, held by hazel rods. */
function reedRidge(
	b: ModelBuilder,
	length: number,
	top: number,
	steep: number,
	surface: Surface,
): void {
	const [r, g, bl] = surface.color ?? [1, 1, 1];
	const cap: Surface = {
		layer: "thatch",
		color: [r * 0.86, g * 0.84, bl * 0.8],
	};
	const x = length / 2 + 0.05;
	const drop = 0.95;
	const y = top + 0.14;
	const reach = drop / steep + 0.12;
	for (const side of [1, -1]) {
		const at = (px: number, share: number): Vec3 => [
			px * side,
			y - drop * share,
			reach * share * side,
		];
		b.polygon(
			[at(-x, 1), at(x, 1), at(x, 0), at(-x, 0)],
			cap,
			[
				[0, 0],
				[2 * x, 0],
				[2 * x, 1],
				[0, 1],
			],
			[0.9, 0.9, 1.08, 1.08],
		);
		// Underside of the edge: its shadow line sets the ridge off.
		b.polygon(
			[
				[-x * side, y - drop - 0.1, (reach - 0.12) * side],
				[x * side, y - drop - 0.1, (reach - 0.12) * side],
				at(x, 1),
				at(-x, 1),
			],
			cap,
			[
				[0, 0],
				[2 * x, 0],
				[2 * x, 0.1],
				[0, 0.1],
			],
			[0.5, 0.5, 0.5, 0.5],
		);
		for (const share of [0.3, 0.8]) {
			const [, py, pz] = at(0, share);
			b.box([0, py + 0.02, pz], [2 * x, 0.05, 0.06], OAK);
		}
		b.polygon(
			side > 0
				? [
						[x, y - drop, -reach],
						[x, y, 0],
						[x, y - drop, reach],
					]
				: [
						[-x, y - drop, reach],
						[-x, y, 0],
						[-x, y - drop, -reach],
					],
			cap,
			[
				[0, 0],
				[reach, drop],
				[2 * reach, 0],
			],
			[0.8, 0.8, 0.8],
		);
	}
}

/** Closes the walls below a gable roof. */
export function gables(
	b: ModelBuilder,
	{ width, depth, eaves, rise }: RoofShape,
	surface: Surface,
): void {
	for (const end of [1, -1]) {
		const x = (width / 2) * end;
		b.polygon(
			[
				[x, eaves, (depth / 2) * end],
				[x, eaves, (-depth / 2) * end],
				[x, eaves + rise, 0],
			],
			surface,
			[
				[0, eaves],
				[depth, eaves],
				[depth / 2, eaves + rise],
			],
		);
	}
}

export function pyramidRoof(
	b: ModelBuilder,
	width: number,
	depth: number,
	eaves: number,
	rise: number,
	surface: Surface,
): void {
	const x = width / 2;
	const z = depth / 2;
	const top: Vec3 = [0, eaves + rise, 0];
	const corners: Vec3[] = [
		[-x, eaves, z],
		[x, eaves, z],
		[x, eaves, -z],
		[-x, eaves, -z],
	];
	for (let i = 0; i < 4; i++) {
		const length = i % 2 === 0 ? width : depth;
		const slant = Math.hypot(rise, (i % 2 === 0 ? depth : width) / 2);
		b.polygon(
			[corners[i] as Vec3, corners[(i + 1) % 4] as Vec3, top],
			surface,
			[
				[0, 0],
				[length, 0],
				[length / 2, slant],
			],
			[0.86, 0.86, 1.04],
		);
	}
	b.polygon(
		[...corners].reverse(),
		OAK_DARK,
		corners.map(([px, , pz]) => [px, pz]),
	);
}

/** Runs `build` once per wall of a box, in a frame whose +z looks outwards. */
export function eachWall(
	b: ModelBuilder,
	width: number,
	depth: number,
	build: (length: number, side: number) => void,
): void {
	for (let side = 0; side < 4; side++) {
		const long = side % 2 === 0;
		const yaw = (side * Math.PI) / 2;
		const out = (long ? depth : width) / 2;
		b.at(Math.sin(yaw) * out, 0, Math.cos(yaw) * out, yaw, () =>
			build(long ? width : depth, side),
		);
	}
}

/** Beams in front of a wall: sill, rails, posts and braces at the corners. */
export function timberFrame(
	b: ModelBuilder,
	length: number,
	from: number,
	to: number,
): void {
	const beam = 0.2;
	const out = 0.05;
	const height = to - from;
	for (const y of [from + beam / 2, from + height * 0.5, to - beam / 2]) {
		b.box([0, y, out], [length + 0.12, beam, 0.12], OAK_DARK);
	}
	const bays = Math.max(2, Math.round(length / 1.35));
	for (let i = 0; i <= bays; i++) {
		const x = -length / 2 + (length * i) / bays;
		b.box([x, from + height / 2, out], [beam, height, 0.14], OAK_DARK);
	}
	const bay = length / bays;
	const run = height * 0.5;
	const lean = Math.atan2(bay, run);
	for (const side of [-1, 1]) {
		b.box(
			[side * (length / 2 - bay / 2), from + run / 2, out - 0.01],
			[0.16, Math.hypot(bay, run) - 0.1, 0.11],
			OAK_DARK,
			{ turn: [0, 0, -side * lean] },
		);
	}
}

export function windowAt(
	b: ModelBuilder,
	x: number,
	y: number,
	w = 0.55,
	h = 0.7,
): void {
	b.box([x, y, 0.06], [w, h, 0.12], DARK);
	b.box([x, y - h / 2 - 0.05, 0.1], [w + 0.24, 0.1, 0.2], OAK);
	b.box([x - w / 2 - 0.2, y, 0.09], [0.34, h, 0.07], OAK);
	b.box([x + w / 2 + 0.2, y, 0.09], [0.34, h, 0.07], OAK);
}

export function doorAt(
	b: ModelBuilder,
	x: number,
	y: number,
	w = 1.05,
	h = 2,
): void {
	b.box([x, y + h / 2, 0.06], [w, h, 0.14], PLANKS);
	b.box([x, y + h + 0.08, 0.09], [w + 0.36, 0.18, 0.22], OAK_DARK);
	for (const side of [-1, 1]) {
		b.box(
			[x + side * (w / 2 + 0.09), y + h / 2, 0.09],
			[0.18, h, 0.22],
			OAK_DARK,
		);
	}
	b.box([x, y - 0.1, 0.3], [w + 0.3, 0.24, 0.6], COBBLE);
}

/** Cross-shaped opening for archers. */
export function arrowSlit(b: ModelBuilder, x: number, y: number): void {
	b.box([x, y, 0.01], [0.42, 1.36, 0.08], {
		layer: "plain",
		color: [0.8, 0.76, 0.66],
	});
	b.box([x, y, 0.03], [0.12, 1.15, 0.1], DARK);
	b.box([x, y + 0.12, 0.03], [0.36, 0.12, 0.1], DARK);
}

export interface HallShape {
	width: number;
	depth: number;
	/** Stone foot below the frame or the whole wall for stone halls. */
	plinth: number;
	wall: number;
	rise: number;
	roof: Surface;
	walls: Surface;
	framed: boolean;
	thickness?: number;
	overhang?: number;
	/** Upper floor stands out over the lower one. */
	jetty?: number;
}

/** House with a ridge along x, centred on the frame. */
export function hall(b: ModelBuilder, shape: HallShape): void {
	const { width, depth, plinth, wall, rise, walls, framed, jetty = 0 } = shape;
	b.box(
		[0, (plinth - FOUNDATION) / 2, 0],
		[width + 0.24, plinth + FOUNDATION, depth + 0.24],
		RUBBLE,
		{ open: true },
	);
	const floor = jetty > 0 ? plinth + (wall - plinth) * 0.52 : wall;
	b.box([0, (plinth + floor) / 2, 0], [width, floor - plinth, depth], walls, {
		open: true,
	});
	if (framed) {
		eachWall(b, width, depth, (length) =>
			timberFrame(b, length, plinth, floor),
		);
	}
	const w = width + jetty * 2;
	const d = depth + jetty * 2;
	if (jetty > 0) {
		b.box([0, (floor + wall) / 2, 0], [w, wall - floor, d], walls);
		eachWall(b, w, d, (length) => timberFrame(b, length, floor, wall));
	}
	const roof: RoofShape = {
		width: w,
		depth: d,
		eaves: wall,
		rise,
		surface: shape.roof,
		...(shape.thickness !== undefined && { thickness: shape.thickness }),
		...(shape.overhang !== undefined && { overhang: shape.overhang }),
	};
	gables(b, roof, walls);
	if (framed) {
		for (const end of [1, -1]) {
			b.at((w / 2) * end, 0, 0, (Math.PI / 2) * end, () => {
				const lean = Math.atan2(d / 2, rise);
				b.box(
					[0, wall + rise * 0.42, 0.05],
					[0.2, rise * 0.84, 0.12],
					OAK_DARK,
				);
				b.box([0, wall + rise * 0.4, 0.05], [d * 0.58, 0.18, 0.12], OAK_DARK);
				for (const side of [-1, 1]) {
					b.box(
						[(side * d) / 4, wall + rise / 2 - 0.12, 0.05],
						[0.2, Math.hypot(d / 2, rise) - 0.1, 0.12],
						OAK_DARK,
						{ turn: [0, 0, side * lean] },
					);
				}
			});
		}
	}
	gableRoof(b, roof);
}

export function chimney(
	b: ModelBuilder,
	x: number,
	z: number,
	top: number,
	w = 0.85,
): void {
	b.box([x, top / 2 + 0.6, z], [w, top - 1.2, w], RUBBLE);
	b.box([x, top + 0.06, z], [w + 0.22, 0.22, w + 0.22], RUBBLE_DARK);
	b.box([x, top + 0.2, z], [w - 0.3, 0.12, w - 0.3], DARK);
}

/** Merlons along a straight wall top, in the frame of the wall. */
export function battlement(
	b: ModelBuilder,
	length: number,
	y: number,
	thickness = 0.45,
): void {
	b.box([0, y + 0.3, -thickness / 2], [length, 0.6, thickness], RUBBLE);
	const count = Math.max(2, Math.round(length / 1.7));
	const step = length / count;
	for (let i = 0; i < count; i++) {
		b.box(
			[-length / 2 + step * (i + 0.5), y + 1, -thickness / 2],
			[step * 0.56, 0.85, thickness],
			RUBBLE,
		);
		b.box(
			[-length / 2 + step * (i + 0.5), y + 1.46, -thickness / 2],
			[step * 0.62, 0.12, thickness + 0.12],
			{ layer: "plain", color: [0.78, 0.73, 0.62] },
		);
	}
}

/** Builds flush on the flat side of a round tower that looks nearest to `direction`. */
export function onFacet(
	b: ModelBuilder,
	direction: number,
	radius: number,
	segments: number,
	build: () => void,
): void {
	const wide = (2 * Math.PI) / segments;
	const angle = (Math.floor(direction / wide) + 0.5) * wide;
	const out = radius * Math.cos(wide / 2);
	b.at(Math.sin(angle) * out, 0, Math.cos(angle) * out, angle, build);
}

/** Round tower with battlements. */
export function roundTower(
	b: ModelBuilder,
	x: number,
	z: number,
	radius: number,
	height: number,
	segments: number,
	/** Direction of each slit and its share of the height. */
	slits: readonly (readonly [number, number])[] = [
		[0.5, 0.62],
		[-0.7, 0.42],
		[2.3, 0.6],
		[-2.4, 0.55],
	],
): void {
	b.at(x, 0, z, 0, () => {
		b.round(
			[0, -FOUNDATION, 0],
			FOUNDATION + 1.4,
			radius * 1.16,
			radius,
			segments,
			RUBBLE,
			null,
		);
		b.round([0, 1.4, 0], height - 1.4, radius, radius, segments, RUBBLE, null);
		b.round(
			[0, height - 0.5, 0],
			0.5,
			radius,
			radius + 0.3,
			segments,
			RUBBLE_DARK,
			null,
		);
		b.round(
			[0, height, 0],
			0.55,
			radius + 0.3,
			radius + 0.3,
			segments,
			RUBBLE,
			PLANKS,
		);
		const count = Math.max(6, Math.round((radius * 2 * Math.PI) / 1.7));
		for (let i = 0; i < count; i++) {
			const angle = (2 * Math.PI * i) / count;
			b.at(
				Math.sin(angle) * (radius + 0.12),
				height,
				Math.cos(angle) * (radius + 0.12),
				angle,
				() => {
					b.box([0, 0.95, 0], [0.92, 0.9, 0.4], RUBBLE);
					b.box([0, 1.44, 0], [1.02, 0.12, 0.52], {
						layer: "plain",
						color: [0.78, 0.73, 0.62],
					});
				},
			);
		}
		for (const [direction, share] of slits) {
			onFacet(b, direction, radius, segments, () =>
				arrowSlit(b, 0, height * share),
			);
		}
	});
}

export function barrel(b: ModelBuilder, x: number, z: number, y = 0): void {
	b.round([x, y, z], 0.45, 0.3, 0.37, 8, PLANKS, null);
	b.round([x, y + 0.45, z], 0.45, 0.37, 0.3, 8, PLANKS);
	b.round([x, y + 0.2, z], 0.07, 0.37, 0.38, 8, IRON, null);
	b.round([x, y + 0.65, z], 0.07, 0.38, 0.36, 8, IRON, null);
}

export function crate(
	b: ModelBuilder,
	x: number,
	z: number,
	size = 0.8,
	yaw = 0.2,
): void {
	b.box([x, size / 2, z], [size, size, size], PLANKS, { turn: [0, yaw, 0] });
}

export function sack(b: ModelBuilder, x: number, z: number, y = 0): void {
	const ring = (height: number, r: number) => ({
		y: y + height,
		x,
		z,
		rx: r,
		rz: r * 0.9,
		surface: SACKCLOTH,
	});
	// Bulges at the foot, tied up at the neck.
	b.lathe(
		[
			ring(0, 0.27),
			ring(0.14, 0.34),
			ring(0.36, 0.31),
			ring(0.54, 0.17),
			ring(0.6, 0.07),
			ring(0.7, 0.13),
		],
		9,
	);
}

/** Stack of trunks, lying along x. */
export function logPile(
	b: ModelBuilder,
	x: number,
	z: number,
	length: number,
	rows: number,
): void {
	const r = 0.18;
	for (let row = 0; row < rows; row++) {
		for (let i = 0; i < rows - row; i++) {
			const cz = z + (i - (rows - row - 1) / 2) * r * 2.05;
			const cy = r + row * r * 1.75;
			// No trunk is as long or as brown as the next one.
			const own = ((i * 5 + row * 3) % 7) / 7;
			const half = length / 2 - own * 0.16;
			const tone = 0.95 + 0.4 * own;
			const bark: Surface = {
				layer: "oak",
				color: [0.95 * tone, 1.02 * tone, 1.1 * tone],
			};
			b.bar([x - half, cy, cz], [x + half, cy, cz], r, 7, bark, CUT_WOOD);
			b.bar(
				[x, cy, cz],
				[x - half - 0.01, cy, cz],
				r - 0.02,
				7,
				bark,
				CUT_WOOD,
			);
		}
	}
}

/** Two-wheeled cart that rests on its shafts, front towards +x. */
export function cart(
	b: ModelBuilder,
	x: number,
	z: number,
	yaw: number,
	load?: Surface,
): void {
	b.at(x, 0, z, yaw, () => {
		b.box([0, 0.72, 0], [1.7, 0.1, 1], PLANKS, { turn: [0, 0, -0.1] });
		for (const side of [-1, 1]) {
			b.box([0, 0.95, side * 0.5], [1.7, 0.4, 0.06], PLANKS, {
				turn: [0, 0, -0.1],
			});
			b.bar([-0.1, 0.5, side * 0.58], [-0.1, 0.5, side * 0.66], 0.5, 11, OAK);
			b.bar(
				[-0.1, 0.5, side * 0.56],
				[-0.1, 0.5, side * 0.72],
				0.1,
				6,
				OAK_DARK,
			);
			b.bar([0.7, 0.62, side * 0.36], [2, 0.12, side * 0.3], 0.045, 5, OAK);
		}
		if (load) {
			b.box([-0.05, 1.12, 0], [1.5, 0.62, 0.95], load, {
				taper: 0.62,
				turn: [0, 0, -0.1],
			});
		}
	});
}

/** Washing on a line along x. */
export function laundry(
	b: ModelBuilder,
	x: number,
	z: number,
	yaw: number,
): void {
	b.at(x, 0, z, yaw, () => {
		for (const end of [-1.5, 1.5]) b.box([end, 0.8, 0], [0.1, 2.2, 0.1], OAK);
		b.bar([-1.5, 1.8, 0], [1.5, 1.8, 0], 0.02, 4, LINEN);
		for (const [at, width, drop, color] of [
			[-1, 0.7, 0.9, [0.95, 0.91, 0.8]],
			[-0.15, 0.75, 1.05, [0.88, 0.82, 0.68]],
			[0.55, 0.45, 0.7, [0.56, 0.3, 0.22]],
			[1.1, 0.45, 0.8, [0.42, 0.48, 0.52]],
		] as const) {
			b.box([at, 1.8 - drop / 2, 0], [width, drop, 0.04], {
				layer: "cloth",
				color,
			});
		}
	});
}

export function haystack(
	b: ModelBuilder,
	x: number,
	z: number,
	radius = 0.95,
): void {
	b.round([x, -0.2, z], radius * 0.9, radius * 0.9, radius, 10, HAY, null);
	b.round(
		[x, radius * 0.9 - 0.2, z],
		radius * 0.6,
		radius,
		radius * 0.62,
		10,
		HAY,
		null,
	);
	b.round([x, radius * 1.5 - 0.2, z], radius * 0.38, radius * 0.62, 0, 10, HAY);
}

/** Fence of woven twigs from one point to another. */
export function wattle(
	b: ModelBuilder,
	x0: number,
	z0: number,
	x1: number,
	z1: number,
): void {
	const length = Math.hypot(x1 - x0, z1 - z0);
	b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), () => {
		b.box([0, 0.4, 0], [length, 1.1, 0.07], WICKER);
		const posts = Math.max(2, Math.round(length / 0.75) + 1);
		for (let i = 0; i < posts; i++) {
			const x = -length / 2 + (length * i) / (posts - 1);
			b.box([x, 0.45, i % 2 ? 0.05 : -0.05], [0.08, 1.5, 0.08], OAK);
		}
	});
}

/** Posts with two rails, from one point to another. */
export function fence(
	b: ModelBuilder,
	x0: number,
	z0: number,
	x1: number,
	z1: number,
	/** Metres of the posts below the ground of the model, for slopes. */
	depth = 0.45,
): void {
	const length = Math.hypot(x1 - x0, z1 - z0);
	const yaw = Math.atan2(-(z1 - z0), x1 - x0);
	b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, yaw, () => {
		const posts = Math.max(2, Math.round(length / 1.6) + 1);
		for (let i = 0; i < posts; i++) {
			const x = -length / 2 + (length * i) / (posts - 1);
			b.box([x, (1.15 - depth) / 2, 0], [0.13, 1.15 + depth, 0.13], OAK);
		}
		for (const y of [0.45, 0.9]) {
			b.box([0, y, 0], [length, 0.1, 0.07], OAK);
		}
	});
}

/** Flat worn ground that covers small slopes under a yard. */
export function yard(
	b: ModelBuilder,
	x: number,
	z: number,
	w: number,
	d: number,
	surface = EARTH,
): void {
	b.box([x, -0.45, z], [w, 1, d], surface, { open: true });
}

/** Board on two trestles with a bench on each side. */
export function tableAt(
	b: ModelBuilder,
	length: number,
	hasBenches = true,
): void {
	b.box([0, 0.78, 0], [length, 0.1, 0.84], PLANKS);
	for (const side of [-1, 1]) {
		b.box([side * (length / 2 - 0.3), 0.3, 0], [0.12, 0.9, 0.62], OAK);
		if (!hasBenches) continue;
		b.box([0, 0.46, side * 0.78], [length - 0.1, 0.07, 0.3], PLANKS);
		for (const end of [-1, 1]) {
			const x = end * (length / 2 - 0.35);
			b.box([x, 0.18, side * 0.78], [0.1, 0.54, 0.24], OAK);
		}
	}
}
