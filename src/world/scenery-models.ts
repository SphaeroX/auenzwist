/**
 * Boats, ship mill, cart, ox, sheep, hay, fence and flowers. Metres; the front looks to +z.
 * Boats float with the water line at height 0. Few triangles: they are seen from above.
 */

import {
	barrel,
	gableRoof,
	gables,
	LINEN,
	OAK,
	OAK_DARK,
	PLANKS,
	PLANKS_GREY,
	SHINGLE,
	sack,
} from "./building-parts";
import { FENCE_LENGTH } from "./meadows";
import {
	cross,
	ModelBuilder,
	type ModelMesh,
	minus,
	type Surface,
	type Vec3,
} from "./model-builder";
import { createRandom, smoothstep } from "./noise";

const TARRED: Surface = { layer: "planks", color: [0.5, 0.44, 0.38] };
const ROPE: Surface = { layer: "cloth", color: [0.62, 0.54, 0.38] };
const SKIN: Surface = { layer: "plain", color: [0.72, 0.52, 0.4] };
const FELT: Surface = { layer: "cloth", color: [0.34, 0.27, 0.2] };
const MADDER: Surface = { layer: "cloth", color: [0.46, 0.22, 0.16] };
const MOSS: Surface = { layer: "cloth", color: [0.36, 0.4, 0.26] };
const HIDE: Surface = { layer: "plain", color: [0.44, 0.27, 0.16] };
const HIDE_DARK: Surface = { layer: "plain", color: [0.27, 0.17, 0.11] };
const HORN: Surface = { layer: "plain", color: [0.8, 0.75, 0.62] };
const HAY: Surface = { layer: "thatch", color: [1.02, 1.06, 0.98] };
const FLEECE: Surface = {
	layer: "plaster",
	house: true,
	color: [1.12, 1.1, 1.05],
};
const FACE: Surface = { layer: "plain", color: [0.2, 0.17, 0.14] };
const BLADES: Surface = { layer: "plain", color: [0.36, 0.46, 0.2] };
const PETAL: Surface = { layer: "plain", house: true };

/** Flat piece that looks towards `outward`, whatever the order of its corners. */
export function face(
	b: ModelBuilder,
	points: readonly Vec3[],
	outward: Vec3,
	surface: Surface,
	uv: readonly (readonly [number, number])[],
): void {
	const [p, q, r] = points as [Vec3, Vec3, Vec3];
	const normal = cross(minus(q, p), minus(r, p));
	const looks =
		normal[0] * outward[0] + normal[1] * outward[1] + normal[2] * outward[2];
	if (looks >= 0) b.polygon(points, surface, uv);
	else b.polygon([...points].reverse(), surface, [...uv].reverse());
}

interface HullShape {
	length: number;
	beam: number;
	/** Height of the sides above the water amidships, and how far the ends rise more. */
	side: number;
	sheer: number;
	/** Width of the ends as a share of the beam. */
	ends: number;
	surface: Surface;
	stations?: number;
}

/** Open, flat-bottomed boat of planks. Its floor lies above the water. */
function hull(b: ModelBuilder, shape: HullShape): void {
	const { length, beam, side, sheer, ends, surface } = shape;
	const stations = shape.stations ?? 8;
	const board = 0.09;
	const floor = 0.08;
	const ribs = Array.from({ length: stations + 1 }, (_, i) => {
		const t = (i / stations) * 2 - 1;
		const half = (beam / 2) * (1 - (1 - ends) * Math.abs(t) ** 2.6);
		return {
			z: (t * length) / 2,
			half,
			top: side + sheer * Math.abs(t) ** 2.4,
			// The bottom rises to the ends.
			low: -0.45 + 0.4 * Math.abs(t) ** 3,
		};
	});
	for (let i = 0; i < stations; i++) {
		const [p, q] = [ribs[i], ribs[i + 1]] as [
			(typeof ribs)[number],
			(typeof ribs)[number],
		];
		const uv = (low: number, high: number) =>
			[
				[low, p.z],
				[low, q.z],
				[high, q.z],
				[high, p.z],
			] as const;
		for (const s of [-1, 1]) {
			const wall = (inner: number): Vec3[] => [
				[s * (p.half * 0.84 - inner), inner > 0 ? floor : p.low, p.z],
				[s * (q.half * 0.84 - inner), inner > 0 ? floor : q.low, q.z],
				[s * (q.half - inner), q.top, q.z],
				[s * (p.half - inner), p.top, p.z],
			];
			face(b, wall(0), [s, 0, 0], surface, uv(0, p.top - p.low));
			face(b, wall(board), [-s, 0, 0], surface, uv(0, p.top));
			face(
				b,
				[
					[s * (p.half + 0.03), p.top, p.z],
					[s * (q.half + 0.03), q.top, q.z],
					[s * (q.half - board), q.top, q.z],
					[s * (p.half - board), p.top, p.z],
				],
				[0, 1, 0],
				OAK,
				uv(0, 0.12),
			);
		}
		face(
			b,
			[
				[-p.half * 0.84, floor, p.z],
				[-q.half * 0.84, floor, q.z],
				[q.half * 0.84, floor, q.z],
				[p.half * 0.84, floor, p.z],
			],
			[0, 1, 0],
			PLANKS_GREY,
			uv(-p.half, p.half),
		);
	}
	for (const end of [0, stations]) {
		const { z, half, top, low } = ribs[end] as (typeof ribs)[number];
		const out = end === 0 ? -1 : 1;
		b.box(
			[0, (top + low) / 2, z - out * 0.02],
			[half * 1.9, top - low, 0.12],
			surface,
		);
	}
}

/** Man who sits: torso, thighs, arms and a felt hat. */
function sitter(
	b: ModelBuilder,
	[x, y, z]: Vec3,
	yaw: number,
	coat: Surface,
	hands: number,
): void {
	b.at(x, y, z, yaw, () => {
		b.round([0, -0.05, 0], 0.55, 0.21, 0.17, 6, coat);
		b.round([0, 0.55, 0], 0.09, 0.07, 0.07, 5, SKIN, null);
		b.round([0, 0.62, 0], 0.19, 0.1, 0.09, 6, SKIN);
		b.round([0, 0.75, 0], 0.03, 0.2, 0.18, 7, FELT);
		b.round([0, 0.77, 0], 0.12, 0.11, 0.07, 6, FELT);
		for (const side of [-1, 1]) {
			b.bar([side * 0.1, 0.02, 0], [side * 0.13, 0.02, 0.42], 0.085, 5, FELT);
			b.bar(
				[side * 0.13, 0.02, 0.42],
				[side * 0.13, -0.38, 0.46],
				0.06,
				4,
				FELT,
			);
			b.bar([side * 0.2, 0.46, 0], [side * 0.16, 0.24, hands], 0.055, 4, coat);
		}
	});
}

/** Pile in the river bed to which a boat is moored, with its rope. */
function mooring(b: ModelBuilder, x: number, z: number, to: Vec3): void {
	b.round([x, -1.4, z], 2.5, 0.13, 0.11, 6, OAK_DARK);
	b.bar([x, 0.8, z], to, 0.03, 3, ROPE);
}

/** River barge of 12 m with a mast, its sail furled, loaded and moored. */
export function bargeModel(): ModelMesh {
	const b = new ModelBuilder(false);
	hull(b, {
		length: 12,
		beam: 3.1,
		side: 0.85,
		sheer: 0.55,
		ends: 0.42,
		surface: TARRED,
	});
	for (const z of [-4.9, 4.9]) {
		b.box([0, 0.86, z], [2, 0.08, 1.5], PLANKS);
	}
	for (const z of [-2.6, 1.1]) b.box([0, 0.72, z], [2.8, 0.12, 0.28], OAK);
	b.round([0, 0.1, 1.1], 7.6, 0.12, 0.07, 6, OAK);
	// The yard is lowered and the sail rolled around it.
	b.bar([-0.25, 2.5, -1.3], [0.2, 3.5, 3.9], 0.17, 6, LINEN);
	b.bar([-0.27, 2.42, -1.8], [0.24, 3.62, 4.4], 0.06, 4, OAK);
	for (const [x, z] of [
		[0, 5.6],
		[-1.4, -0.8],
		[1.4, -0.8],
	] as const) {
		b.bar([0, 7.4, 1.1], [x, 0.95, z], 0.018, 3, ROPE);
	}
	for (const [x, z] of [
		[-0.75, -1.9],
		[0.1, -1.8],
		[-0.5, -1],
		[0.75, -1.1],
	] as const) {
		barrel(b, x, z, 0.08);
	}
	for (const [x, y, z] of [
		[-0.7, 0.08, 2.1],
		[0, 0.08, 2.2],
		[0.72, 0.08, 2],
		[-0.4, 0.08, 2.9],
		[0.36, 0.08, 2.95],
		[-0.3, 0.6, 2.45],
		[0.35, 0.6, 2.5],
	] as const) {
		sack(b, x, z, y);
	}
	b.box([0.1, 0.42, 0], [0.9, 0.7, 0.8], PLANKS, { turn: [0, 0.25, 0] });
	// Steering oar over the stern.
	b.bar([0.5, 1.6, -4.7], [0.9, -0.3, -7.2], 0.05, 4, OAK);
	sitter(b, [0.1, 1, -4.8], 0, MADDER, 0.3);
	mooring(b, 1.9, 5.2, [0.6, 1.2, 5.5]);
	mooring(b, 1.95, -5, [0.7, 1.1, -5.3]);
	return b.build();
}

/** Rowing boat of 4.4 m, moored and empty, or with a fisherman at the oars. */
export function rowboatModel(manned = false): ModelMesh {
	const b = new ModelBuilder(false);
	hull(b, {
		length: 4.4,
		beam: 1.45,
		side: 0.42,
		sheer: 0.24,
		ends: 0.34,
		surface: PLANKS,
		stations: 6,
	});
	for (const z of [-1.25, 0.1, 1.3]) {
		b.box([0, 0.36, z], [1.2, 0.06, 0.26], PLANKS_GREY);
	}
	if (manned) {
		// He rows with his back to the bow.
		sitter(b, [0, 0.42, 0.1], Math.PI, MOSS, 0.4);
		for (const side of [-1, 1]) {
			b.bar(
				[side * 0.2, 0.68, -0.32],
				[side * 1.75, -0.06, -0.6],
				0.03,
				4,
				OAK,
			);
			b.box([side * 1.85, -0.04, -0.62], [0.5, 0.03, 0.16], OAK, {
				turn: [0, side * 0.17, side * -0.42],
			});
		}
		b.round([0, 0.08, -1.45], 0.3, 0.26, 0.2, 7, LINEN);
	} else {
		b.bar([-0.3, 0.44, -1.5], [-0.2, 0.44, 1.2], 0.03, 4, OAK);
		b.bar([0.25, 0.44, -1.4], [0.3, 0.44, 1.3], 0.03, 4, OAK);
		mooring(b, 0.95, 2.1, [0.1, 0.6, 2]);
	}
	return b.build();
}

/** Height of the wheel's axle above the water and radius of the wheel. */
export const MILL_AXLE = 1.85;
export const WHEEL = 2.4;
/** Middle of the wheel beside the middle of the mill. */
export const MILL_WHEEL_X = 0.95;

/** Ship mill: mill house on a moored ship, a second hull bears the end of the axle. */
export function millModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const shipX = -1.85;
	const outerX = 3;
	b.at(shipX, 0, 0, 0, () => {
		hull(b, {
			length: 9.6,
			beam: 3.3,
			side: 0.6,
			sheer: 0.5,
			ends: 0.5,
			surface: TARRED,
		});
		b.box([0, 0.62, 0], [2.95, 0.1, 7.4], PLANKS);
	});
	b.at(outerX, 0, 0, 0, () => {
		hull(b, {
			length: 7.6,
			beam: 1.25,
			side: 0.6,
			sheer: 0.45,
			ends: 0.5,
			surface: TARRED,
			stations: 6,
		});
		b.box([0, 1.2, 0], [0.5, 1.4, 0.5], OAK_DARK, { taper: 0.7 });
	});
	// Beams keep both hulls apart.
	for (const z of [-3.1, 3.1]) {
		b.box([0.7, 0.75, z], [5.4, 0.18, 0.2], OAK);
	}
	// Ridge along the ship.
	b.at(shipX, 0, -0.2, Math.PI / 2, () => {
		const shape = {
			width: 4.8,
			depth: 2.75,
			eaves: 3.05,
			rise: 1.7,
			surface: SHINGLE,
			overhang: 0.35,
		};
		b.box([0, 1.86, 0], [4.8, 2.4, 2.75], PLANKS);
		gables(b, shape, PLANKS);
		gableRoof(b, shape);
		for (const x of [-2.4, -0.8, 0.8, 2.4]) {
			for (const side of [-1, 1]) {
				b.box([x, 1.86, side * 1.4], [0.16, 2.4, 0.08], OAK_DARK);
			}
		}
		for (const end of [-1, 1]) {
			b.box([end * 2.42, 1.6, 0.35], [0.06, 1.8, 0.85], OAK_DARK);
		}
		b.box([0.1, 2.2, -1.42], [0.6, 0.5, 0.06], OAK_DARK);
	});
	for (const [x, z] of [
		[-0.7, 3.1],
		[0, 3.3],
		[0.6, 3],
	] as const) {
		sack(b, shipX + x, z, 0.67);
	}
	// Ropes to anchors upstream, and a small landing stage of piles.
	b.bar([shipX, 1, 4.7], [shipX - 0.6, -0.5, 9.4], 0.04, 3, ROPE);
	b.bar([outerX, 0.95, 3.7], [outerX + 0.4, -0.5, 8.6], 0.04, 3, ROPE);
	return b.build();
}

/** Undershot wheel around the x axis, its middle in the origin. Also turns at the built mill. */
export function waterWheelModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const spokes = 10;
	const wide = 1.5;
	b.bar([-1.6, 0, 0], [2.05, 0, 0], 0.14, 6, OAK_DARK);
	const at = (i: number, r: number): [number, number] => {
		const angle = (i / spokes) * 2 * Math.PI;
		return [Math.cos(angle) * r, Math.sin(angle) * r];
	};
	for (let i = 0; i < spokes; i++) {
		const angle = (i / spokes) * 2 * Math.PI;
		const [y, z] = at(i, WHEEL * 0.92);
		b.box([0, y, z], [wide, 0.52, 0.06], PLANKS_GREY, { turn: [angle, 0, 0] });
		for (const x of [-0.55, 0.55]) {
			const [my, mz] = at(i, WHEEL * 0.42);
			b.box([x, my, mz], [0.09, WHEEL * 0.84, 0.1], OAK, {
				turn: [angle, 0, 0],
			});
			const [ry, rz] = at(i + 0.5, WHEEL * 0.8);
			b.box(
				[x, ry, rz],
				[0.1, 0.16, 2 * WHEEL * 0.84 * Math.sin(Math.PI / spokes)],
				OAK_DARK,
				{ turn: [angle + Math.PI / spokes, 0, 0] },
			);
		}
	}
	return b.build();
}

/** Metres from the axle of the cart to the hips of the ox, and radius of a wheel. */
export const CART_REACH = 3;
export const CART_WHEEL = 0.62;
export const CART_WHEEL_X = 0.72;

/** Two-wheeled cart with hay sacks and a carter; the axle lies above the origin. */
export function cartModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const bed = CART_WHEEL + 0.14;
	b.bar(
		[-CART_WHEEL_X - 0.1, CART_WHEEL, 0],
		[CART_WHEEL_X + 0.1, CART_WHEEL, 0],
		0.06,
		5,
		OAK_DARK,
	);
	b.box([0, bed, 0], [1.1, 0.08, 2.3], PLANKS);
	for (const side of [-1, 1]) {
		b.box([side * 0.56, bed + 0.42, 0], [0.05, 0.07, 2.3], OAK);
		for (const z of [-1, -0.35, 0.35, 1]) {
			b.box([side * 0.56, bed + 0.22, z], [0.05, 0.4, 0.06], OAK);
		}
		b.bar([side * 0.48, bed, 1.1], [side * 0.42, 0.95, 3.2], 0.045, 4, OAK);
	}
	// Yoke over the neck of the ox.
	b.box([0, 1.36, 3.15], [1, 0.12, 0.14], OAK_DARK);
	for (const side of [-1, 1]) {
		b.bar([side * 0.42, 0.95, 3.2], [side * 0.42, 1.36, 3.15], 0.03, 3, ROPE);
	}
	for (const [x, y, z] of [
		[-0.26, 0, -0.8],
		[0.28, 0, -0.75],
		[-0.27, 0, -0.1],
		[0.26, 0, -0.05],
		[0.02, 0.5, -0.45],
	] as const) {
		sack(b, x, z, bed + y);
	}
	putCarter(b, bed);
	return b.build();
}

/** The carter on his bench, `bed` metres above the ground. */
export function putCarter(b: ModelBuilder, bed: number): void {
	sitter(b, [0, bed + 0.42, 0.85], 0, MADDER, 0.38);
	b.box([0, bed + 0.2, 0.85], [0.9, 0.36, 0.3], PLANKS);
}

/** Spoked wheel around the x axis, for the cart. */
export function cartWheelModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const parts = 10;
	const r = CART_WHEEL;
	b.bar([-0.1, 0, 0], [0.1, 0, 0], 0.1, 6, OAK_DARK);
	for (let i = 0; i < parts; i++) {
		const angle = (i / parts) * 2 * Math.PI;
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		b.box(
			[0, c * (r - 0.045), s * (r - 0.045)],
			[0.08, 0.09, 2 * r * Math.tan(Math.PI / parts)],
			OAK_DARK,
			{ turn: [angle, 0, 0] },
		);
		if (i % 2 === 0) {
			b.box([0, c * r * 0.5, s * r * 0.5], [0.05, r * 0.86, 0.06], OAK, {
				turn: [angle, 0, 0],
			});
		}
	}
	return b.build();
}

interface Ring {
	z: number;
	y: number;
	/** Half width and half height. */
	rx: number;
	ry: number;
}

/** Round body along the z axis, closed at both ends. */
function body(
	b: ModelBuilder,
	rings: readonly Ring[],
	segments: number,
	surface: Surface,
	/** Factor on the brightness of the belly. */
	belly = 0.7,
): void {
	const at = ({ z, y, rx, ry }: Ring, i: number): Vec3 => {
		const angle = (i / segments) * 2 * Math.PI;
		return [Math.sin(angle) * rx, y + Math.cos(angle) * ry, z];
	};
	for (let j = 0; j < rings.length - 1; j++) {
		const [p, q] = [rings[j], rings[j + 1]] as [Ring, Ring];
		for (let i = 0; i < segments; i++) {
			const angle = ((i + 0.5) / segments) * 2 * Math.PI;
			const up = Math.cos(angle);
			const slope = (p.ry - q.ry) / (q.z - p.z || 1);
			const u = (i / segments) * 2;
			b.card(
				[at(p, i), at(q, i), at(q, i + 1), at(p, i + 1)],
				[Math.sin(angle), up, slope],
				surface,
				belly + (1 - belly) * smoothstep(-0.8, 0.4, up),
				[
					[u, p.z],
					[u, q.z],
					[u + 2 / segments, q.z],
					[u + 2 / segments, p.z],
				],
			);
		}
	}
	const [first, last] = [rings[0], rings[rings.length - 1]] as [Ring, Ring];
	const cap = (ring: Ring, out: number): void => {
		const points = Array.from({ length: segments }, (_, i) => at(ring, i));
		face(
			b,
			points,
			[0, 0, out],
			surface,
			points.map(([x, y]) => [x, y]),
		);
	};
	cap(first, -1);
	cap(last, 1);
}

/** Height of the hips of the ox and places of its legs. */
export const OX_HIP = 0.86;
export const OX_LEGS = [
	[-0.24, 0.62],
	[0.24, 0.62],
	[-0.24, -0.62],
	[0.24, -0.62],
] as const;

/** Red ox without its legs, which move by themselves. */
export function oxModel(): ModelMesh {
	const b = new ModelBuilder(false);
	body(
		b,
		[
			{ z: -0.98, y: 1.14, rx: 0.14, ry: 0.2 },
			{ z: -0.82, y: 1.1, rx: 0.33, ry: 0.36 },
			{ z: -0.2, y: 1.02, rx: 0.38, ry: 0.4 },
			{ z: 0.5, y: 1.08, rx: 0.36, ry: 0.43 },
			{ z: 0.86, y: 1.14, rx: 0.24, ry: 0.36 },
			{ z: 1.16, y: 1.2, rx: 0.17, ry: 0.23 },
		],
		8,
		HIDE,
	);
	// Head, held low as an ox does when it pulls.
	body(
		b,
		[
			{ z: 1.08, y: 1.26, rx: 0.15, ry: 0.19 },
			{ z: 1.3, y: 1.2, rx: 0.16, ry: 0.18 },
			{ z: 1.62, y: 1, rx: 0.1, ry: 0.11 },
		],
		6,
		HIDE,
	);
	b.box([0, 0.97, 1.66], [0.17, 0.15, 0.1], HIDE_DARK);
	for (const side of [-1, 1]) {
		b.bar([side * 0.12, 1.36, 1.2], [side * 0.36, 1.42, 1.26], 0.035, 4, HORN);
		b.bar([side * 0.36, 1.42, 1.26], [side * 0.4, 1.6, 1.34], 0.024, 4, HORN);
		b.box([side * 0.24, 1.26, 1.16], [0.2, 0.05, 0.09], HIDE_DARK);
	}
	b.bar([0, 1.3, -0.98], [0, 0.62, -1.08], 0.03, 4, HIDE_DARK);
	return b.build();
}

/** Leg of the ox, hanging from the origin. */
export function oxLegModel(): ModelMesh {
	const b = new ModelBuilder(false);
	b.bar([0, 0.1, 0], [0, -0.45, 0.02], 0.1, 5, HIDE);
	b.bar([0, -0.42, 0.02], [0, -OX_HIP, 0], 0.06, 5, HIDE_DARK);
	return b.build();
}

/** Cart, wheels and ox in one piece, for weak graphics. */
export function wholeCartModel(): ModelMesh {
	const wheel = cartWheelModel();
	const leg = oxLegModel();
	return joined([
		[cartModel(), [0, 0, 0]],
		[wheel, [-CART_WHEEL_X, CART_WHEEL, 0]],
		[wheel, [CART_WHEEL_X, CART_WHEEL, 0]],
		[oxModel(), [0, 0, CART_REACH]],
		...OX_LEGS.map(([x, z]): [ModelMesh, Vec3] => [
			leg,
			[x, OX_HIP, CART_REACH + z],
		]),
	]);
}

/** Several models as one, each moved to its place. */
function joined(parts: readonly (readonly [ModelMesh, Vec3])[]): ModelMesh {
	const join = (kind: "positions" | "normals" | "colors" | "details") =>
		Float32Array.from(parts.flatMap(([mesh]) => Array.from(mesh[kind])));
	const positions = join("positions");
	const indices: number[] = [];
	let first = 0;
	for (const [mesh, place] of parts) {
		const count = mesh.positions.length / 3;
		for (let i = 0; i < count * 3; i++) {
			positions[first * 3 + i] =
				(positions[first * 3 + i] as number) + (place[i % 3] as number);
		}
		for (const index of mesh.indices) indices.push(first + index);
		first += count;
	}
	return {
		positions,
		normals: join("normals"),
		colors: join("colors"),
		details: join("details"),
		indices: Uint16Array.from(indices),
	};
}

/** Grazing sheep with a dark head. The tint colors its fleece. */
export function sheepModel(): ModelMesh {
	const b = new ModelBuilder(false);
	body(
		b,
		[
			{ z: -0.58, y: 0.6, rx: 0.14, ry: 0.16 },
			{ z: -0.42, y: 0.6, rx: 0.29, ry: 0.29 },
			{ z: -0.1, y: 0.6, rx: 0.34, ry: 0.33 },
			{ z: 0.24, y: 0.61, rx: 0.31, ry: 0.31 },
			{ z: 0.46, y: 0.63, rx: 0.2, ry: 0.23 },
			{ z: 0.58, y: 0.58, rx: 0.11, ry: 0.13 },
		],
		7,
		FLEECE,
		0.55,
	);
	b.bar([0, 0.56, 0.5], [0, 0.2, 0.74], 0.085, 5, FACE);
	b.box([0, 0.46, 0.6], [0.32, 0.04, 0.07], FACE);
	for (const [x, z] of [
		[-0.13, -0.32],
		[0.13, -0.32],
		[-0.12, 0.3],
		[0.12, 0.3],
	] as const) {
		b.box([x, 0.16, z], [0.06, 0.4, 0.06], FACE, { open: true });
	}
	return b.build();
}

/** Hay around a pole, taller than a man. */
export function haystackModel(): ModelMesh {
	const b = new ModelBuilder(false);
	for (const [y, height, low, high] of [
		[-0.2, 0.95, 1.2, 1.38],
		[0.75, 0.6, 1.38, 1.02],
		[1.35, 0.7, 1.02, 0.12],
	] as const) {
		b.round([0, y, 0], height, low, high, 10, HAY, null);
	}
	b.round([0, 1.9, 0], 0.75, 0.05, 0.04, 4, OAK);
	const random = createRandom(9);
	// Loose hay around the foot.
	for (let i = 0; i < 7; i++) {
		const angle = (i / 7) * 2 * Math.PI + random();
		const away = 1.25 + 0.3 * random();
		b.box(
			[Math.sin(angle) * away, 0.05, Math.cos(angle) * away],
			[0.7, 0.24, 0.45],
			HAY,
			{ turn: [0, angle, 0], taper: 0.4, open: true },
		);
	}
	return b.build();
}

/** Split rails between two posts, along x. The posts reach into sloping ground. */
export function fenceModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const half = FENCE_LENGTH / 2;
	for (const x of [-half, 0]) {
		b.box([x, 0.3, 0], [0.13, 1.7, 0.13], OAK, { open: true });
	}
	b.box([0, 0.48, 0.07], [FENCE_LENGTH + 0.2, 0.1, 0.05], PLANKS_GREY, {
		turn: [0, 0, 0.02],
	});
	b.box([0, 0.9, 0.07], [FENCE_LENGTH + 0.2, 0.1, 0.05], PLANKS_GREY, {
		turn: [0, 0, -0.025],
	});
	return b.build();
}

/** Tuft of meadow flowers. The tint colors the petals. */
export function flowerModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const random = createRandom(17);
	for (let i = 0; i < 9; i++) {
		const angle = i * 2.39996;
		const away = Math.sqrt((i + 0.4) / 9) * 0.5;
		const [x, z] = [Math.sin(angle) * away, Math.cos(angle) * away];
		const tall = 0.24 + 0.2 * random();
		const lean = (random() - 0.5) * 0.14;
		b.card(
			[
				[x - 0.05, -0.1, z],
				[x + 0.05, -0.1, z],
				[x + lean, tall, z],
			],
			[0, 1, 0.25],
			BLADES,
			0.8 + 0.4 * random(),
		);
		const r = 0.1 + 0.05 * random();
		const turn = random() * 3;
		const corner = (k: number): Vec3 => [
			x + lean + Math.sin(turn + (k * Math.PI) / 2) * r,
			tall + 0.02,
			z + Math.cos(turn + (k * Math.PI) / 2) * r,
		];
		b.card(
			[corner(0), corner(1), corner(2), corner(3)],
			[0, 1, 0],
			PETAL,
			0.9 + 0.2 * random(),
		);
	}
	return b.build();
}

const AWNING: Surface = { layer: "cloth", house: true };
const CROSS_STONE: Surface = { layer: "rubble", color: [1.12, 1.08, 1] };

/** Stall with a sloping awning. The counter looks to +z, the tint colors the cloth. */
export function stallModel(): ModelMesh {
	const b = new ModelBuilder(false);
	putStall(b);
	return b.build();
}

/** The same as a part of a larger model. */
export function putStall(b: ModelBuilder): void {
	const [half, front, back] = [1.5, 1.05, -0.95];
	for (const x of [-half, half]) {
		b.box([x, 0.85, front], [0.1, 2.2, 0.1], OAK, { open: true });
		b.box([x, 1.1, back], [0.1, 2.7, 0.1], OAK, { open: true });
	}
	// Cloth from the high back pole down over the front one, with a hanging edge.
	const cloth = (
		points: readonly Vec3[],
		normal: Vec3,
		uv: readonly (readonly [number, number])[],
	) => {
		face(b, points, normal, AWNING, uv);
		face(b, points, minus([0, 0, 0], normal), AWNING, uv);
	};
	const [wide, high, low] = [half + 0.22, 2.46, 1.95];
	const segments = 4;
	for (let i = 0; i < segments; i++) {
		const [x0, x1] = [i, i + 1].map(
			(k) => -wide + (2 * wide * k) / segments,
		) as [number, number];
		const sag = (k: number) => (k % segments === 0 ? 0 : 0.07);
		const [s0, s1] = [sag(i), sag(i + 1)];
		cloth(
			[
				[x0, high - s0, back - 0.15],
				[x0, low - s0, front + 0.35],
				[x1, low - s1, front + 0.35],
				[x1, high - s1, back - 0.15],
			],
			[0, 1, 0.25],
			[
				[x0, 0],
				[x0, 2.4],
				[x1, 2.4],
				[x1, 0],
			],
		);
		cloth(
			[
				[x0, low - s0, front + 0.35],
				[x0, low - s0 - 0.24, front + 0.38],
				[x1, low - s1 - 0.24, front + 0.38],
				[x1, low - s1, front + 0.35],
			],
			[0, 0, 1],
			[
				[x0, 0],
				[x0, 0.24],
				[x1, 0.24],
				[x1, 0],
			],
		);
	}
	b.box([0, 0.86, 0.75], [2 * half, 0.08, 0.7], PLANKS);
	for (const x of [-1.2, 1.2]) {
		b.box([x, 0.35, 0.75], [0.1, 1, 0.55], OAK_DARK, { open: true });
	}
	// Wares: baskets, a barrel, sacks and bales of cloth.
	const random = createRandom(23);
	const colors: readonly Vec3[] = [
		[0.62, 0.3, 0.16],
		[0.72, 0.58, 0.24],
		[0.42, 0.48, 0.22],
	];
	for (const [i, color] of colors.entries()) {
		const x = -1 + i * 0.62;
		b.round([x, 0.9, 0.78], 0.18, 0.2, 0.25, 6, PLANKS, null);
		b.round([x, 1.02, 0.78], 0.12, 0.21, 0.08, 6, {
			layer: "plain",
			color,
		});
	}
	for (let i = 0; i < 2; i++) {
		b.box(
			[0.95, 0.98 + i * 0.15, 0.74],
			[0.62 - i * 0.12, 0.14, 0.34],
			i === 0 ? MADDER : MOSS,
			{ turn: [0, (random() - 0.5) * 0.4, 0] },
		);
	}
	barrel(b, -1.15, -0.55);
	sack(b, 0.55, -0.5);
}

/** Stone cross on steps, the sign of market peace. */
export function marketCrossModel(): ModelMesh {
	const b = new ModelBuilder(false);
	for (const [i, radius] of [1.5, 1.08, 0.7].entries()) {
		// The lowest step reaches into sloping ground.
		const low = i === 0 ? -0.6 : i * 0.28;
		b.round(
			[0, low, 0],
			(i + 1) * 0.28 - low,
			radius,
			radius,
			8,
			CROSS_STONE,
			CROSS_STONE,
		);
	}
	b.box([0, 1.1, 0], [0.46, 0.52, 0.46], CROSS_STONE, { open: true });
	b.round([0, 1.36, 0], 2.1, 0.17, 0.13, 8, CROSS_STONE);
	b.box([0, 3.86, 0], [0.2, 0.95, 0.18], CROSS_STONE);
	b.box([0, 3.95, 0], [0.78, 0.2, 0.18], CROSS_STONE);
	return b.build();
}
