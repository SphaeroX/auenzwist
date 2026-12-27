/**
 * Fields, workshops, market and landing, drawn like the pictures on their tiles. Front to +z.
 * `s` is the edge length of the plot in metres.
 */

import type { WORKS } from "../sim/protocol";
import type { Architect } from "./building-models";
import * as part from "./building-parts";
import type { ModelBuilder, Surface, Vec3 } from "./model-builder";
import { createRandom } from "./noise";

const { OAK, OAK_DARK, PLANKS, PLANKS_GREY, IRON } = part;

const SOIL: Surface = { layer: "earth", color: [0.62, 0.5, 0.38] };
const STUBBLE: Surface = { layer: "thatch", color: [0.86, 0.8, 0.62] };
const GRAIN: Surface = { layer: "thatch", color: [1.2, 1.12, 0.8] };
const EARS: Surface = { layer: "thatch", color: [1.34, 1.24, 0.86] };
const FLAX: Surface = { layer: "earth", color: [0.42, 0.56, 0.36] };
const FLAX_TIPS: Surface = { layer: "earth", color: [0.52, 0.66, 0.42] };
const BLOSSOM: Surface = { layer: "plain", color: [0.36, 0.48, 0.78] };
const RETTED: Surface = { layer: "thatch", color: [0.94, 0.92, 0.72] };
const BREAD: Surface = { layer: "plain", color: [0.66, 0.44, 0.22] };
const CLAY: Surface = { layer: "plaster", color: [0.86, 0.72, 0.58] };
const RED: Surface = { layer: "cloth", color: [0.5, 0.19, 0.15] };
const BLUE: Surface = { layer: "cloth", color: [0.24, 0.33, 0.47] };
const GREEN: Surface = { layer: "cloth", color: [0.38, 0.43, 0.25] };
const OCHRE: Surface = { layer: "cloth", color: [0.66, 0.5, 0.24] };
const EMBERS: Surface = { layer: "plain", color: [1.25, 0.5, 0.16] };
const WATER: Surface = { layer: "plain", color: [0.17, 0.215, 0.225] };
const ROPE: Surface = { layer: "cloth", color: [0.62, 0.54, 0.38] };
const CUT_STONE: Surface = { layer: "plain", color: [0.74, 0.69, 0.6] };

/** Small sheet that is seen from both sides. */
function sheet(
	b: ModelBuilder,
	corners: readonly [Vec3, Vec3, Vec3, ...Vec3[]],
	surface: Surface,
): void {
	const uv = corners.map(([x, y, z]) => [x + z, y] as const);
	b.polygon(corners, surface, uv);
	b.polygon([...corners].reverse(), surface, [...uv].reverse());
}

/** Rows of standing stalks. `isCut` leaves out what is already harvested. */
function rows(
	b: ModelBuilder,
	half: number,
	seed: number,
	isCut: (x: number, z: number) => boolean,
	stalk: (x: number, z: number, wide: number, random: () => number) => void,
): void {
	const random = createRandom(seed);
	const [across, along] = [9, 9];
	b.box([0, -0.55, 0], [2 * half, 1.3, 2 * half], SOIL, { open: true });
	for (let row = 0; row < across; row++) {
		const z = -half + ((row + 0.5) * 2 * half) / across;
		b.box([0, 0.12, z], [2 * half - 0.2, 0.12, 0.62], SOIL, {
			taper: 0.9,
			open: true,
		});
		const wide = (2 * half - 0.3) / along;
		for (let i = 0; i < along; i++) {
			const x = -half + 0.15 + (i + 0.5) * wide;
			if (isCut(x / half, z / half)) continue;
			stalk(x, z, wide, random);
		}
	}
}

/** Stalks that stand out of a row, so that its top is no flat board. */
function tufts(
	b: ModelBuilder,
	x: number,
	z: number,
	wide: number,
	tall: number,
	surface: Surface,
	count: number,
	random: () => number,
): void {
	for (let i = 0; i < count; i++) {
		const px = x + ((i + random()) / count - 0.5) * wide;
		const pz = z + (((i * 5) % count) / count - 0.45) * wide;
		const top = tall + 0.14 + random() * 0.14;
		const [half, lean] = [0.13 + random() * 0.08, (random() - 0.5) * 0.2];
		sheet(
			b,
			[
				[px - half, tall - 0.1, pz],
				[px + half, tall - 0.1, pz],
				[px + half * 0.9 + lean, top, pz + 0.06],
				[px - half * 0.9 + lean, top - 0.05, pz + 0.06],
			],
			surface,
		);
	}
}

/** Bundle of straw or flax, tied in the middle. */
function sheaf(b: ModelBuilder, x: number, z: number, surface: Surface): void {
	b.round([x, 0.1, z], 0.55, 0.3, 0.15, 7, surface, null);
	b.round([x, 0.65, z], 0.5, 0.15, 0.32, 7, surface);
	b.round([x, 0.6, z], 0.1, 0.18, 0.18, 7, ROPE, null);
}

const grainField: Architect = (b, s, { fires }) => {
	const k = s / 12;
	const half = 5.2 * k;
	// The mowers came from the front.
	const isCut = (x: number, z: number): boolean =>
		z > 0.12 && Math.abs(x + 0.12) < 0.2 + 0.62 * z;
	rows(b, half, 41, isCut, (x, z, wide, random) => {
		const tall = 0.92 + random() * 0.1;
		b.box([x, tall / 2, z], [wide, tall, 1.12 * k], GRAIN, { open: true });
		tufts(b, x, z, wide, tall, EARS, 9, random);
	});
	for (const z of [0.3, 0.52, 0.74, 0.92]) {
		const wide = 2 * (0.2 + 0.62 * z) * half;
		b.box(
			[-0.12 * half, 0.2, z * half],
			[Math.min(wide, 8 * k), 0.14, 0.5 * k],
			STUBBLE,
			{ open: true },
		);
	}
	for (const [x, z] of [
		[-0.6, 1.9],
		[0.7, 2.3],
		[1.5, 4.2],
		[0.2, 3.7],
		[-0.4, 4.8],
	] as const) {
		sheaf(b, x * k, z * k, GRAIN);
	}
	b.at(-2.4 * k, 0.1, 4.1 * k, 1.25, () => part.cart(b, 0, 0, 0, part.HAY));
	const e = 5.7 * k;
	part.fence(b, -e, -e, e, -e);
	part.fence(b, -e, -e, -e, e);
	part.fence(b, e, -e, e, e);
	for (const [x, z] of [
		[-2.6, -3.47],
		[2.6, -1.16],
		[4.4, 3.47],
	] as const) {
		fires.push([x * k, 0.95, z * k]);
	}
};

const flaxField: Architect = (b, s, { fires }) => {
	const k = s / 12;
	const half = 5.2 * k;
	const isCut = (x: number, z: number): boolean => z > 0.3 && x > 0.05;
	rows(b, half, 67, isCut, (x, z, wide, random) => {
		const tall = 0.78 + random() * 0.1;
		b.box([x, tall / 2, z], [wide, tall, 1.1 * k], FLAX, { open: true });
		tufts(b, x, z, wide, tall, FLAX_TIPS, 6, random);
		for (let i = 0; i < 9; i++) {
			const px = x + (random() - 0.5) * wide;
			const pz = z + (random() - 0.5) * 1.1 * k;
			const top = tall + 0.14 + random() * 0.14;
			const r = 0.06;
			b.polygon(
				[
					[px - r, top, pz + r],
					[px + r, top, pz + r],
					[px + r, top, pz - r],
					[px - r, top, pz - r],
				],
				BLOSSOM,
				[
					[0, 0],
					[r, 0],
					[r, r],
					[0, r],
				],
			);
		}
	});
	// Bundles lean at poles and dry.
	for (const z of [2.6, 4.2]) {
		b.box([2.8 * k, 1.5, z * k], [4 * k, 0.1, 0.1], OAK);
		for (const x of [0.95, 4.65]) {
			b.box([x * k, 0.65, z * k], [0.13, 2, 0.13], OAK);
		}
		for (let i = 0; i < 6; i++) {
			for (const side of [-1, 1]) {
				b.box(
					[(1.3 + i * 0.6) * k, 0.8, (z + side * 0.27) * k],
					[0.36, 1.45, 0.2],
					RETTED,
					{ turn: [-side * 0.32, 0, 0], taper: 0.75 },
				);
			}
		}
	}
	const e = 5.7 * k;
	part.fence(b, -e, -e, e, -e);
	part.fence(b, -e, -e, -e, e);
	part.fence(b, e, -e, e, 0.6 * k);
	for (const [x, z] of [
		[-2.6, -3.47],
		[2.3, -1.16],
		[-2.6, 2.31],
	] as const) {
		fires.push([x * k, 0.85, z * k]);
	}
};

const mill: Architect = (b, s, extras) => {
	const k = s / 12;
	const back = -1.3 * k;
	const [width, depth] = [7.4 * k, 6 * k];
	const [ground, wall, rise] = [3, 5.6, 4.2];
	const front = back + depth / 2;
	b.at(0, 0, back, 0, () => {
		part.hall(b, {
			width,
			depth,
			plinth: ground,
			wall,
			rise,
			roof: part.SHINGLE,
			walls: part.PLASTER,
			framed: true,
			overhang: 0.35,
		});
		b.at(-width / 2 - 0.12, 0, 0, -Math.PI / 2, () => {
			part.doorAt(b, 0.5 * k, 0.1, 1.3, 2.1);
			part.windowAt(b, 0, 4.3);
			// Door of the loft, with the beam that lifts the sacks.
			b.box([0, wall + 0.9, 0.08], [1, 1.3, 0.12], PLANKS);
			b.bar([0, wall + 2, -0.4], [0, wall + 2, 1.05], 0.09, 5, OAK_DARK);
			b.bar([0, wall + 0.7, 0.95], [0, wall + 2, 0.95], 0.025, 3, ROPE);
			part.sack(b, 0, 0.95, wall + 0.1);
		});
		b.at(width / 2, 0, 0, Math.PI / 2, () => part.windowAt(b, 0, 4.3));
	});
	b.at(0, 0, front, 0, () => {
		for (const x of [-0.33, 0.33]) part.windowAt(b, x * width, 4.35);
	});
	part.chimney(b, -2.2 * k, back - 1.2 * k, 9.4, 0.7);
	for (const share of [0.05, -0.33, 0.34]) {
		extras.fires.push([share * width, wall + rise, back]);
	}

	// Race of masonry along the front, under the wheel.
	const at = 4.55 * k;
	const width2 = 1.5 * k;
	const radius = 2.15;
	const wide = 1.3 * k;
	for (const side of [-1, 1]) {
		b.box(
			[0, -0.6, at + side * (width2 / 2 + 0.16)],
			[11.2 * k, 1.9, 0.32],
			part.RUBBLE_DARK,
			{ open: true },
		);
	}
	b.box([0, -0.7, at], [11.2 * k, 1.5, width2], WATER, { open: true });
	const axle = radius - 0.12;
	// Trestle that carries the outer end of the axle.
	for (const side of [-1, 1]) {
		b.bar(
			[side * 0.75, -0.3, at + 1.1 * k],
			[side * 0.08, axle, at + 1.1 * k],
			0.12,
			5,
			OAK,
		);
	}
	// Gutter that brings the water on.
	b.box([-4.1 * k, 0.55, at], [2.6 * k, 0.12, wide], PLANKS_GREY);
	for (const side of [-1, 1]) {
		b.box(
			[-4.1 * k, 0.75, at + (side * wide) / 2],
			[2.6 * k, 0.45, 0.1],
			PLANKS_GREY,
		);
	}
	extras.wheel = { at: [0, axle, at], radius, width: wide };

	for (const [x, z, y] of [
		[4.7, 0.3, 0],
		[5.2, -0.2, 0],
		[4.7, -0.7, 0],
		[5, -0.1, 0.5],
		[-4.9, 1.1, 0],
		[-5.2, 0.5, 0],
	] as const) {
		part.sack(b, x * k, z * k, y);
	}
	// A worn millstone leans at the wall.
	b.at(4.35 * k, 0.72, -2.6 * k, Math.PI / 2, () =>
		b.bar([0, 0, -0.12], [0, 0.03, 0.14], 0.72, 14, CUT_STONE),
	);
	part.barrel(b, 4.7 * k, -4 * k);
};

const bakery: Architect = (b, s, extras) => {
	const k = s / 8;
	const [width, depth] = [4.9 * k, 4 * k];
	const [x, z] = [-1 * k, -1.2 * k];
	const [wall, rise] = [2.9, 3.4];
	b.at(x, 0, z, 0, () => {
		part.hall(b, {
			width,
			depth,
			plinth: 0.5,
			wall,
			rise,
			roof: part.SHINGLE,
			walls: part.PLASTER,
			framed: true,
			overhang: 0.3,
		});
		b.at(0, 0, depth / 2, 0, () => {
			part.doorAt(b, -1.1 * k, 0.3);
			// Open shutter as a counter.
			b.box([0.95 * k, 1.65, 0.06], [1.5 * k, 0.95, 0.12], part.DARK);
			b.box([0.95 * k, 1.15, 0.42], [1.7 * k, 0.08, 0.7], PLANKS);
			for (let i = 0; i < 4; i++) {
				bread(b, (0.4 + i * 0.36) * k, 1.19, 0.45);
			}
		});
	});
	for (const share of [0.05, -0.33, 0.34]) {
		extras.fires.push([x + share * width, wall + rise, z]);
	}

	// Domed oven beside the house.
	const [ox, oz] = [2.6 * k, -0.7 * k];
	b.box([ox, 0.2, oz], [2.3 * k, 1.5, 2.5 * k], part.RUBBLE, { open: true });
	const dome = (y: number, r: number) => ({
		y,
		x: ox,
		z: oz,
		rx: r * k,
		rz: 1.08 * r * k,
		surface: CLAY,
	});
	b.lathe(
		[dome(0.95, 1.06), dome(1.5, 1), dome(1.95, 0.72), dome(2.15, 0.35)],
		12,
	);
	const mouth = oz + 1.13 * k;
	b.box([ox, 1.28, mouth], [0.85, 0.62, 0.14], part.RUBBLE_DARK);
	b.box([ox, 1.25, mouth + 0.05], [0.58, 0.44, 0.1], part.DARK);
	b.box([ox, 1.11, mouth + 0.08], [0.42, 0.14, 0.08], EMBERS);
	const top = 4.1;
	b.box([ox, 2.3, oz - 0.95 * k], [0.75, 3.7, 0.75], part.RUBBLE, {
		taper: 0.8,
	});
	extras.smoke.push([ox, top + 0.2, oz - 0.95 * k]);

	b.at(-0.7 * k, 0, 2.7 * k, 0.06, () => {
		part.tableAt(b, 2.8 * k, false);
		for (let i = 0; i < 7; i++) {
			bread(b, (-1.05 + (i % 4) * 0.68) * k, 0.83, i < 4 ? -0.18 : 0.2);
		}
	});
	// Peel, the long shovel for the loaves.
	b.bar([1.5 * k, 0, 1.2 * k], [1.35 * k, 2, 0.95 * k], 0.035, 4, OAK);
	b.box([1.34 * k, 2.15, 0.93 * k], [0.4, 0.5, 0.05], PLANKS);
	part.barrel(b, -3.3 * k, 1.5 * k);
	for (const [sx, sz, y] of [
		[-3.3, 2.5, 0],
		[-2.8, 2.9, 0],
		[-3.1, 2.7, 0.5],
	] as const) {
		part.sack(b, sx * k, sz * k, y);
	}
	part.logPile(b, 2.6 * k, 2.6 * k, 1.8 * k, 4);
};

function bread(b: ModelBuilder, x: number, y: number, z: number): void {
	const ring = (up: number, r: number) => ({
		y: y + up,
		x,
		z,
		rx: r,
		rz: r * 0.7,
		surface: BREAD,
	});
	b.lathe([ring(0.02, 0.2), ring(0.1, 0.22), ring(0.17, 0.12)], 7);
}

const weaver: Architect = (b, s, extras) => {
	const k = s / 8;
	const [width, depth] = [4.9 * k, 3.9 * k];
	const [x, z] = [-1 * k, -1.4 * k];
	const [wall, rise] = [4.8, 3.3];
	b.at(x, 0, z, 0, () => {
		part.hall(b, {
			width,
			depth,
			plinth: 0.45,
			wall,
			rise,
			roof: part.SHINGLE_WARM,
			walls: part.PLASTER,
			framed: true,
			overhang: 0.3,
			jetty: 0.26,
		});
		b.at(0, 0, depth / 2, 0, () => {
			part.doorAt(b, -1 * k, 0.3);
			part.windowAt(b, 0.9 * k, 1.6, 0.8, 0.8);
		});
		b.at(0, 0, depth / 2 + 0.26, 0, () => {
			for (const at of [-0.3, 0.02, 0.34]) part.windowAt(b, at * width, 3.8);
		});
	});
	for (const share of [0.05, -0.33, 0.34]) {
		extras.fires.push([x + share * width, wall + rise, z]);
	}

	// Lean-to with the loom.
	b.at(2.6 * k, 0, -1.2 * k, 0, () => {
		const [half, front, rear] = [1.15 * k, 1.5 * k, -1.7 * k];
		b.box([0, -0.45, 0], [2.3 * k, 1.1, 3.4 * k], part.COBBLE, { open: true });
		for (const side of [-half, half]) {
			b.box([side, 1.1, front], [0.17, 2.3, 0.17], OAK);
			b.box([side, 1.4, rear], [0.17, 2.9, 0.17], OAK);
		}
		const slope = Math.atan2(0.75, front - rear);
		b.box(
			[0, 2.62, (front + rear) / 2],
			[2.6 * k, 0.13, Math.hypot(0.75, front - rear) + 0.5],
			part.SHINGLE_WARM,
			{ turn: [slope, 0, 0] },
		);
		b.box([0, 1.35, rear], [2 * half, 2.5, 0.1], PLANKS);
		for (const side of [-0.7 * k, 0.7 * k]) {
			b.box([side, 0.95, 0.4 * k], [0.12, 1.75, 0.12], OAK_DARK);
			b.box([side, 0.6, -0.5 * k], [0.12, 1.1, 0.12], OAK_DARK);
			b.box([side, 0.75, 0], [0.1, 0.1, 1.2 * k], OAK_DARK);
		}
		b.bar([-0.8 * k, 1.75, 0.4 * k], [0.8 * k, 1.75, 0.4 * k], 0.09, 6, OAK);
		b.bar([-0.8 * k, 0.75, 0.6 * k], [0.8 * k, 0.75, 0.6 * k], 0.13, 8, RED);
		b.box([0, 1.25, 0.42 * k], [1.15 * k, 0.95, 0.03], part.LINEN);
		b.box([0, 0.9, 0.45 * k], [1.15 * k, 0.32, 0.03], RED);
	});

	// Dyed cloth dries on a line before the house.
	const line = 2.4 * k;
	for (const at of [-3.4, 0, 3.4]) {
		b.box([at * k, 1, line], [0.13, 2.9, 0.13], OAK);
	}
	b.bar([-3.4 * k, 2.3, line], [3.4 * k, 2.3, line], 0.03, 4, ROPE);
	for (const [i, dye] of [RED, part.LINEN, BLUE, OCHRE].entries()) {
		const middle = (-2.55 + i * 1.7) * k;
		const half = 0.68 * k;
		const low = 0.62 + (i % 2) * 0.12;
		sheet(
			b,
			[
				[middle - half, low, line + 0.16],
				[middle + half, low + 0.05, line + 0.1],
				[middle + half, 2.32, line],
				[middle - half, 2.32, line],
			],
			dye,
		);
	}
	for (const [i, dye] of [BLUE, RED, OCHRE].entries()) {
		const y = i < 2 ? 0.17 : 0.45;
		const at = 0.5 * k + (i < 2 ? i * 0.36 : 0.18);
		b.bar([at, y, 1 * k], [at, y, 1.9 * k], 0.17, 8, dye, part.LINEN);
	}
	part.barrel(b, -3.4 * k, 0.9 * k);
	part.barrel(b, -3.5 * k, 1.6 * k);
};

const smithy: Architect = (b, s, extras) => {
	const k = s / 8;
	const [half, front, rear] = [3 * k, 1.4 * k, -2.7 * k];
	const middle = (front + rear) / 2;
	b.box([0, -0.75, middle], [6.4 * k, 1.9, front - rear + 0.6], part.COBBLE, {
		open: true,
	});
	// Walls of stone on two sides, posts where the smith needs light.
	b.box([0, 1.5, rear], [2 * half + 0.4, 3, 0.45], part.RUBBLE);
	b.box([-half, 1.5, middle - 0.7 * k], [0.45, 3, 2.7 * k], part.RUBBLE);
	for (const [x, z] of [
		[-half, front],
		[0, front],
		[half, front],
		[half, middle],
	] as const) {
		b.box([x, 1.5, z], [0.24, 3, 0.24], OAK);
	}
	for (const side of [-1, 1]) {
		b.bar(
			[side * half, 2.2, front],
			[side * (half - 0.7), 2.95, front],
			0.08,
			4,
			OAK,
		);
	}
	b.box([0, 3, front], [2 * half + 0.4, 0.22, 0.22], OAK_DARK);
	for (const side of [-half, half]) {
		b.box([side, 3, middle], [0.22, 0.22, front - rear], OAK_DARK);
	}
	const roof = {
		width: 2 * half + 0.3,
		depth: front - rear + 0.3,
		eaves: 3.1,
		rise: 2.5,
		surface: part.SHINGLE,
		overhang: 0.35,
	};
	b.at(0, 0, middle, 0, () => {
		part.gables(b, roof, PLANKS_GREY);
		part.gableRoof(b, roof);
	});
	for (const share of [0.3, -0.3, 0.42]) {
		extras.fires.push([share * roof.width, 5.6, middle]);
	}

	// Forge under the great chimney.
	const [fx, fz] = [-0.5 * k, -1.5 * k];
	b.box([fx, 0.55, fz], [1.9 * k, 0.9, 1.5 * k], part.RUBBLE_DARK);
	b.box([fx, 1.03, fz + 0.1 * k], [1.3 * k, 0.1, 0.9 * k], EMBERS);
	b.box([fx, 2.75, fz - 0.25 * k], [1.7 * k, 1.5, 1.25 * k], part.RUBBLE, {
		taper: 0.7,
	});
	b.box([fx, 4.9, fz - 0.25 * k], [1.2 * k, 3.6, 0.95 * k], part.RUBBLE);
	b.box([fx, 6.72, fz - 0.25 * k], [1.4 * k, 0.2, 1.15 * k], part.RUBBLE_DARK);
	extras.smoke.push([fx, 7, fz - 0.25 * k]);

	// Anvil on its block.
	b.at(0.9 * k, 0.2, 0.3 * k, 0.4, () => {
		b.round([0, 0, 0], 0.5, 0.3, 0.27, 9, OAK);
		b.box([0, 0.6, 0], [0.3, 0.22, 0.2], IRON);
		b.box([0.05, 0.78, 0], [0.75, 0.16, 0.24], IRON);
		b.bar([-0.32, 0.8, 0], [-0.62, 0.84, 0], 0.07, 5, IRON);
	});
	// Bench with tools, trough for quenching, bars of iron, grindstone.
	b.at(2.1 * k, 0.2, -1.6 * k, Math.PI / 2, () => {
		part.tableAt(b, 1.7 * k, false);
		for (const at of [-0.5, -0.1, 0.35]) {
			b.bar([at * k, 0.88, -0.25], [at * k, 0.88, 0.3], 0.035, 4, OAK);
			b.box([at * k, 0.9, 0.3], [0.24, 0.13, 0.12], IRON);
		}
	});
	b.box([-2.1 * k, 0.42, 2.4 * k], [1.7 * k, 0.6, 0.7], PLANKS_GREY);
	b.box([-2.1 * k, 0.73, 2.4 * k], [1.5 * k, 0.04, 0.5], WATER);
	for (let i = 0; i < 5; i++) {
		b.box([(0.1 + i * 0.13) * k, 0.12, 2.6 * k], [0.09, 0.1, 1.5 * k], IRON, {
			turn: [0, 0.05 * (i - 2), 0],
		});
	}
	b.at(2.5 * k, 0, 2.4 * k, 0.35, () => {
		for (const side of [-0.26, 0.26]) {
			b.box([0, 0.35, side], [0.9, 0.12, 0.1], OAK);
			for (const end of [-0.38, 0.38]) {
				b.box([end, 0.2, side], [0.1, 0.75, 0.1], OAK);
			}
		}
		b.bar([0, 0.55, -0.09], [0, 0.55, 0.09], 0.44, 14, CUT_STONE);
		b.bar([0, 0.55, -0.42], [0, 0.55, 0.3], 0.03, 4, IRON);
	});
	part.barrel(b, 3.4 * k, 0.4 * k);
	part.logPile(b, -3.2 * k, 0.9 * k, 0.9, 3);
};

/** Stall under striped cloth, open to its front. */
function booth(b: ModelBuilder, dye: Surface, goods: () => void): void {
	const [half, front, rear] = [1.45, 0.95, -0.95];
	part.tableAt(b, 2.6, false);
	b.box([0, 0.48, 0.44], [2.6, 0.62, 0.04], dye);
	goods();
	for (const side of [-1.35, 1.35]) {
		b.bar([side, -0.4, front], [side, 2.2, front], 0.06, 5, OAK);
		b.bar([side, -0.4, rear], [side, 2.75, rear], 0.06, 5, OAK);
	}
	const stripes = 6;
	const wide = (2 * half) / stripes;
	const slope = Math.atan2(0.55, front - rear);
	for (let i = 0; i < stripes; i++) {
		const surface = i % 2 === 0 ? dye : part.LINEN;
		const x = -half + (i + 0.5) * wide;
		b.box(
			[x, 2.52, 0],
			[wide, 0.04, Math.hypot(0.55, front - rear) + 0.3],
			surface,
			{ turn: [slope, 0, 0] },
		);
		b.box([x, 2.08, front + 0.14], [wide, 0.28, 0.03], surface);
	}
}

const market: Architect = (b, s, { fires }) => {
	const k = s / 12;
	// Stepped cross in the middle, where bargains are sealed.
	for (const [i, wide] of [2.7, 1.95, 1.2].entries()) {
		b.box([0, 0.13 + i * 0.28, 0], [wide, 0.3, wide], part.COBBLE);
	}
	b.box([0, -0.4, 0], [2.7, 0.8, 2.7], part.COBBLE, { open: true });
	b.box([0, 1.05, 0], [0.62, 0.6, 0.62], CUT_STONE);
	b.round([0, 1.35, 0], 2.7, 0.17, 0.12, 8, CUT_STONE);
	b.box([0, 4.1, 0], [0.36, 0.2, 0.36], CUT_STONE);
	b.box([0, 4.6, 0], [0.2, 0.9, 0.18], CUT_STONE);
	b.box([0, 4.68, 0], [0.78, 0.2, 0.18], CUT_STONE);

	const at = (
		x: number,
		z: number,
		turn: number,
		dye: Surface,
		goods: () => void,
	): void => {
		b.at(x * k, 0, z * k, turn, () => booth(b, dye, goods));
		fires.push([x * k, 0.9, z * k]);
	};
	at(-3.5, -2.9, 0.35, RED, () => {
		for (let i = 0; i < 6; i++)
			bread(b, -1 + i * 0.4, 0.83, (i % 2) * 0.24 - 0.1);
	});
	at(1.2, -4.1, 0, BLUE, () => {
		for (const [i, dye] of [RED, OCHRE, GREEN, BLUE].entries()) {
			const x = -0.9 + i * 0.6;
			b.bar([x, 0.97, -0.3], [x, 0.97, 0.3], 0.14, 8, dye, part.LINEN);
		}
	});
	at(4, -0.7, -0.65, GREEN, () => {
		for (const x of [-0.9, -0.3, 0.3, 0.9]) {
			b.round([x, 0.83, 0], 0.24, 0.24, 0.27, 8, PLANKS, part.HAY);
		}
	});
	at(-3.7, 2.4, 0.95, OCHRE, () => {
		for (const x of [-0.8, -0.35, 0.1]) {
			b.round([x, 0.83, 0], 0.3, 0.11, 0.07, 7, CLAY);
		}
		// Scales of iron.
		b.bar([0.7, 0.83, 0], [0.7, 1.5, 0], 0.03, 5, IRON);
		b.box([0.7, 1.5, 0], [0.7, 0.04, 0.04], IRON);
		for (const side of [-0.33, 0.33]) {
			b.bar([0.7 + side, 1.15, 0], [0.7 + side, 1.5, 0], 0.012, 3, IRON);
			b.round([0.7 + side, 1.12, 0], 0.05, 0.08, 0.15, 8, IRON);
		}
	});
	for (const [x, z, y] of [
		[3.4, 3.2, 0],
		[4, 3.6, 0],
		[3.3, 3.9, 0],
		[3.6, 3.5, 0.5],
		[-1, -4.7, 0],
	] as const) {
		part.sack(b, x * k, z * k, y);
	}
	part.crate(b, 4.8 * k, 2.6 * k, 0.8, 0.3);
	part.crate(b, 4.9 * k, 3.7 * k, 0.7, -0.2);
	part.crate(b, -5 * k, -0.4 * k, 0.75, 0.2);
	part.barrel(b, 0.8 * k, 4.9 * k);
	part.barrel(b, 1.6 * k, 5.1 * k);
	part.barrel(b, -5.1 * k, 4.6 * k);
};

const landing: Architect = (b, s, { fires }) => {
	const k = s / 8;
	const e = s / 2;
	// Shelter for what waits for the next raft.
	const roof = {
		width: 4.4 * k,
		depth: 2.7 * k,
		eaves: 2.4,
		rise: 1.7,
		surface: part.SHINGLE,
		overhang: 0.3,
	};
	b.at(-0.9 * k, 0, -2 * k, 0, () => {
		b.box([0, -0.5, 0], [4.6 * k, 1.2, 2.9 * k], part.COBBLE, { open: true });
		for (const x of [-2, 0, 2]) {
			for (const z of [-1.2, 1.2]) {
				b.box([x * k, 1.2, z * k], [0.2, 2.5, 0.2], OAK);
			}
		}
		for (const z of [-1.2, 1.2]) {
			b.box([0, 2.4, z * k], [4.4 * k, 0.18, 0.18], OAK_DARK);
		}
		b.box([0, 1.25, -1.25 * k], [4.1 * k, 2.3, 0.1], PLANKS);
		part.gables(b, roof, PLANKS_GREY);
		part.gableRoof(b, roof);
		for (const [x, z, y] of [
			[-1.6, -0.6, 0.1],
			[-1.1, -0.7, 0.1],
			[-1.4, -0.1, 0.1],
			[-1.35, -0.45, 0.6],
			[1.5, -0.7, 0.1],
		] as const) {
			part.sack(b, x * k, z * k, y);
		}
		b.at(0.4 * k, 0.1, -0.4 * k, 0.1, () => part.crate(b, 0, 0, 0.8, 0));
	});
	for (const share of [0.05, -0.33, 0.34]) {
		fires.push([-0.9 * k + share * roof.width, 4.1, -2 * k]);
	}

	// Pier with a wide head along the water.
	const deck = 0.25;
	const head = e + 1.2;
	const boards = { layer: "planks", color: [1.05, 1.02, 0.95] } as const;
	b.box([0, deck, (head - 0.2 * k) / 2], [2, 0.14, head + 0.2 * k], boards);
	b.box([0, deck + 0.03, head], [6.4 * k, 0.14, 2.3], boards);
	for (const x of [-3, -1, 1, 3]) {
		for (const z of [head - 0.95, head + 0.95]) {
			b.bar([x * k, -3.2, z], [x * k, deck + 0.8, z], 0.13, 6, OAK_DARK);
		}
	}
	for (const x of [-0.95, 0.95]) {
		b.bar([x, -2.6, e * 0.55], [x, deck + 0.7, e * 0.55], 0.12, 6, OAK_DARK);
	}

	// Crane with a sack on its rope.
	const [cx, y] = [-2.2 * k, deck + 0.1];
	b.box([cx, y + 0.1, head], [1.1, 0.2, 1.1], OAK_DARK);
	b.bar([cx, y, head], [cx, y + 3.7, head], 0.15, 7, OAK);
	const tip: Vec3 = [cx + 1.9 * k, y + 4.1, head + 1.2];
	b.bar([cx, y + 2.9, head], tip, 0.11, 6, OAK);
	b.bar(
		[cx, y + 1.3, head],
		[cx + 1.1 * k, y + 3.55, head + 0.7],
		0.08,
		5,
		OAK,
	);
	b.bar([tip[0], y + 1.6, tip[2]], tip, 0.025, 3, ROPE);
	part.sack(b, tip[0], tip[2], y + 0.95);
	b.bar([cx - 0.45, y + 1, head], [cx + 0.45, y + 1, head], 0.2, 8, PLANKS);

	for (const [x, z] of [
		[2.4, 0.4],
		[1.8, 0.7],
		[2.5, -0.35],
	] as const) {
		b.at(x * k, deck + 0.1, head + z, 0, () => part.barrel(b, 0, 0));
	}
	part.sack(b, 0.9 * k, head - 0.5, deck + 0.1);
	part.sack(b, 1.4 * k, head - 0.6, deck + 0.1);
	part.logPile(b, 2.6 * k, -2 * k, 1.9 * k, 4);
	part.barrel(b, 2.9 * k, 0.4 * k);
	part.crate(b, -2.7 * k, 1.6 * k, 0.8, 0.3);
};

export const WORK_ARCHITECTS: Record<(typeof WORKS)[number], Architect> = {
	grainField,
	flaxField,
	mill,
	bakery,
	weaver,
	smithy,
	market,
	landing,
};
