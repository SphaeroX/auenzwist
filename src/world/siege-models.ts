/**
 * Gear of a siege: ladder, ram, sling, roof on wheels, and what is thrown. Metres, the front
 * looks to +z. Moving parts are models of their own; `siege-view.ts` joins them. Timber is
 * hewn and tied with rope, as carpenters in the field do it.
 */

import { HAY, IRON, OAK, OAK_DARK, PLANKS_GREY } from "./building-parts";
import {
	ModelBuilder,
	type ModelMesh,
	type Surface,
	type Vec3,
} from "./model-builder";
import { createRandom } from "./noise";

export const SIEGE_MODELS = [
	"ladder",
	"ram",
	"ramLog",
	"wheel",
	"sling",
	"slingArm",
	"slingWeight",
	"slingRope",
	"shelter",
	"shelterArrows",
	"timber",
	"wreck",
	"boulder",
	"jug",
	"basket",
	"pole",
] as const;
export type SiegeModelName = (typeof SIEGE_MODELS)[number];

/** Metres. Joints between the parts. */
export const JOINTS = {
	/** Where the log of the ram hangs and how low. */
	ridge: 3.3,
	drop: 1.95,
	/** Tip of the log before the middle, at rest. */
	tip: 2.7,
	axle: 4.1,
	arm: 6.4,
	short: 1.5,
	ladder: 6.7,
	wheel: 0.46,
} as const;
/** Wheels of each cart: aside, along. */
export const WHEELS = {
	ram: { x: 1.32, z: 1.55 },
	shelter: { x: 1.3, z: 1.85 },
} as const;

const HEWN: Surface = { layer: "oak", color: [0.95, 0.82, 0.7] };
const CUT: Surface = { layer: "plain", color: [0.79, 0.67, 0.47] };
const ROPE = HAY;
const BLACK_IRON: Surface = { layer: "plain", color: [0.2, 0.2, 0.21] };
const HIDE: Surface = { layer: "earth", color: [0.46, 0.33, 0.25] };
const STONE: Surface = { layer: "earth", color: [0.92, 0.9, 0.86] };
const CLAY: Surface = { layer: "plain", color: [0.3, 0.19, 0.13] };

/** Beam from point to point, square like hewn timber. */
function beam(
	b: ModelBuilder,
	from: Vec3,
	to: Vec3,
	thick: number,
	surface: Surface = HEWN,
): void {
	b.bar(from, to, thick * 0.66, 4, surface, CUT);
}

/** Turns of rope around a joint. */
function lashing(b: ModelBuilder, at: Vec3, radius: number, isFine: boolean) {
	if (isFine) b.box(at, [radius * 2, radius * 1.1, radius * 2], ROPE);
}

function ladder(b: ModelBuilder, isFine: boolean): void {
	const { ladder: length } = JOINTS;
	for (const side of [-1, 1]) {
		beam(b, [side * 0.3, 0, 0], [side * 0.25, length, 0], 0.09, HEWN);
	}
	const count = isFine ? 17 : 10;
	for (let i = 0; i < count; i++) {
		const y = 0.35 + ((length - 0.7) * i) / (count - 1);
		b.bar([-0.34, y, 0], [0.34, y, 0], 0.032, isFine ? 5 : 3, OAK);
	}
}

/** Two long sills and three cross beams. */
function sledge(b: ModelBuilder, x: number, z: number, y: number): void {
	for (const side of [-1, 1]) {
		b.box([side * x, y, 0], [0.24, 0.24, z * 2], HEWN);
	}
	for (const at of [-z + 0.35, z - 0.35]) {
		b.box([0, y + 0.02, at], [x * 2 + 0.5, 0.2, 0.2], OAK_DARK);
	}
}

function ram(b: ModelBuilder, isFine: boolean): void {
	const { ridge } = JOINTS;
	sledge(b, 1.08, 2.15, 0.52);
	for (const z of [-1.25, 1.25]) {
		for (const side of [-1, 1]) {
			beam(b, [side * 1.08, 0.5, z], [side * -0.12, ridge + 0.3, z], 0.2);
			// Braces along the cart keep it upright against the blow.
			const foot: Vec3 = [side * 1.08, 0.55, z - Math.sign(z) * 0.95];
			beam(
				b,
				foot,
				[side * 0.62, 1.9, z - Math.sign(z) * 0.03],
				0.13,
				OAK_DARK,
			);
		}
		b.box([0, 1.95, z], [1.34, 0.14, 0.12], OAK_DARK);
		lashing(b, [0, ridge, z], 0.17, isFine);
	}
	b.box([0, ridge + 0.12, 0], [0.24, 0.24, 3.7], HEWN);
}

/** Hangs from the ridge at the origin. */
function ramLog(b: ModelBuilder, isFine: boolean): void {
	const { drop, tip } = JOINTS;
	const sides = isFine ? 10 : 6;
	const y = -drop;
	b.bar([0, y, -2.5], [0, y, tip - 0.5], 0.29, sides, OAK_DARK, CUT);
	b.bar([0, y, -2.52], [0, y, -2.5], 0.29, sides, CUT);
	// Shod with iron.
	b.bar([0, y, tip - 0.55], [0, y, tip - 0.12], 0.32, sides, BLACK_IRON);
	b.bar([0, y, tip - 0.12], [0, y, tip], 0.22, sides, IRON);
	for (const z of [-1.25, 1.25]) {
		for (const side of [-1, 1]) {
			b.bar([side * 0.06, 0, z], [side * 0.3, y, z], 0.035, 4, ROPE);
		}
		b.bar([0, y, z - 0.09], [0, y, z + 0.09], 0.335, sides, ROPE);
	}
	if (!isFine) return;
	// Handles for the men beside it.
	for (const z of [-1.9, -0.65, 0.6, 1.7]) {
		b.bar([-0.62, y - 0.02, z], [0.62, y - 0.02, z], 0.045, 5, OAK);
	}
}

/** Disc of planks around the x axis, its middle at the origin. */
function wheel(b: ModelBuilder, isFine: boolean): void {
	const radius = JOINTS.wheel;
	const sides = isFine ? 14 : 8;
	b.bar([-0.06, 0, 0], [0.06, 0, 0], radius, sides, OAK_DARK);
	b.bar([0.06, 0, 0], [-0.06, 0, 0], radius, sides, OAK_DARK);
	b.bar([-0.13, 0, 0], [0.13, 0, 0], 0.11, 6, BLACK_IRON);
	if (!isFine) return;
	for (const y of [-0.2, 0.2]) {
		b.box([0, y, 0], [0.16, 0.07, radius * 1.65], HEWN);
	}
}

function sling(b: ModelBuilder, isFine: boolean): void {
	const { axle } = JOINTS;
	for (const side of [-1, 1]) {
		b.box([side * 0.95, 0.16, -0.5], [0.26, 0.3, 5.6], HEWN);
		const top: Vec3 = [side * 0.72, axle + 0.12, 0];
		beam(b, [side * 0.98, 0.25, 1.75], top, 0.2);
		beam(b, [side * 0.98, 0.25, -1.75], top, 0.2);
		beam(b, [side * 1.9, 0.12, 0], [side * 0.8, 2.75, 0], 0.15, OAK_DARK);
		b.box([side * 0.86, 1.85, 0], [0.13, 0.14, 2.1], OAK_DARK);
		lashing(b, [side * 0.73, axle - 0.05, 0], 0.17, isFine);
	}
	for (const z of [2, 0, -1.8, -3.1]) {
		b.box([0, 0.14, z], [z === 0 ? 4 : 2.3, 0.22, 0.22], OAK_DARK);
	}
	b.bar([-1, axle, 0], [1, axle, 0], 0.12, isFine ? 8 : 5, OAK_DARK, CUT);
	// Smooth trough along which the stone slides.
	b.box([0, 0.3, -1.5], [0.72, 0.07, 3.6], PLANKS_GREY);
	// Windlass that brings the arm down.
	b.bar([-1.05, 0.72, -2.85], [1.05, 0.72, -2.85], 0.14, isFine ? 8 : 5, OAK);
	for (const side of [-1, 1]) {
		b.box([side * 0.95, 0.5, -2.85], [0.18, 0.62, 0.3], HEWN);
		if (!isFine) continue;
		for (const angle of [0.4, 1.97]) {
			b.box([side * 1.16, 0.72, -2.85], [0.07, 1.15, 0.07], OAK, {
				turn: [angle, 0, 0],
			});
		}
	}
	// Store of stones.
	const random = createRandom(17);
	for (let i = 0; i < (isFine ? 7 : 4); i++) {
		const [x, z] = [1.75 + (i % 2) * 0.5, -1.4 - (i >> 1) * 0.42];
		stone(b, [x, 0.2 + (i > 4 ? 0.36 : 0), z], 0.25 + random() * 0.05, isFine);
	}
}

function stone(
	b: ModelBuilder,
	[x, y, z]: Vec3,
	radius: number,
	isFine: boolean,
): void {
	const ring = (up: number, wide: number, aside = 0) => ({
		x: x + aside * radius,
		y: y + up * radius,
		z: z - aside * 0.5 * radius,
		rx: wide * radius,
		rz: wide * radius * 0.92,
		surface: STONE,
	});
	b.lathe(
		[
			ring(-0.78, 0.55),
			ring(-0.2, 0.98, 0.06),
			ring(0.38, 0.88),
			ring(0.8, 0.45, 0.08),
		],
		isFine ? 7 : 5,
	);
}

/** Turns around the axle at the origin; the long end leads up, the short one down. */
function slingArm(b: ModelBuilder, isFine: boolean): void {
	const { arm, short } = JOINTS;
	const sides = isFine ? 6 : 4;
	b.bar([0, -short - 0.15, 0], [0, 1.6, 0], 0.2, sides, HEWN, CUT);
	b.bar([0, 1.5, 0], [0, 4.1, 0], 0.155, sides, HEWN);
	b.bar([0, 4, 0], [0, arm, 0], 0.105, sides, HEWN, CUT);
	for (const y of [0.7, 1.55, 2.8, 4.05, 5.2]) {
		if (isFine)
			b.round([0, y, 0], 0.13, 0.21 - y * 0.012, 0.21 - y * 0.012, 6, ROPE);
	}
	b.bar([0, arm, 0], [0, arm + 0.12, -0.12], 0.035, 4, BLACK_IRON);
}

/** Box of stones that hangs below the short end at the origin. */
function slingWeight(b: ModelBuilder, isFine: boolean): void {
	for (const side of [-1, 1]) {
		b.box([side * 0.3, -0.35, 0], [0.07, 0.85, 0.12], BLACK_IRON);
	}
	b.box([0, -1.12, 0], [0.98, 0.86, 1.05], PLANKS_GREY, { taper: 1.12 });
	for (const y of [-1.42, -0.86]) {
		b.box([0, y, 0], [1.1, 0.08, 1.17], BLACK_IRON);
	}
	const random = createRandom(29);
	for (let i = 0; i < (isFine ? 7 : 3); i++) {
		const at: Vec3 = [random() * 0.6 - 0.3, -0.66, random() * 0.66 - 0.33];
		b.box(at, [0.34, 0.24, 0.3], STONE, {
			turn: [random() * 0.6, random() * 3, random() * 0.6],
			taper: 0.8,
		});
	}
}

/** Both cords of the sling, one metre along y; it is drawn out to its length. */
function slingRope(b: ModelBuilder): void {
	for (const side of [-1, 1]) {
		b.bar([0, 0, 0], [side * 0.1, 1, 0], 0.028, 4, ROPE);
	}
}

const ROOF = { low: 2.15, high: 3.15, half: 1.62, long: 2.65 } as const;

function shelter(b: ModelBuilder, isFine: boolean): void {
	sledge(b, 1.06, 2.35, 0.52);
	const { low, high, half, long } = ROOF;
	for (const z of [-2.1, 0, 2.1]) {
		for (const side of [-1, 1]) {
			b.box([side * 1.06, 1.45, z], [0.2, 1.9, 0.2], HEWN, { open: true });
			if (z === 0 || !isFine) continue;
			const foot: Vec3 = [side * 1.06, 1.75, z - Math.sign(z) * 0.08];
			beam(b, foot, [side * 1.06, 2.3, z - Math.sign(z) * 0.62], 0.1, OAK_DARK);
		}
		b.box([0, 2.38, z], [2.3, 0.15, 0.15], OAK_DARK);
		beam(b, [0, 2.4, z], [0, high - 0.05, z], 0.13, OAK_DARK);
	}
	for (const side of [-1, 1]) {
		b.box([side * 1.06, 2.36, 0], [0.18, 0.18, long * 2 - 0.3], HEWN);
		const slope = Math.atan2(high - low, half);
		const wide = Math.hypot(high - low, half);
		const at: Vec3 = [(side * half) / 2, (low + high) / 2 + 0.04, 0];
		b.box(at, [wide, 0.09, long * 2], PLANKS_GREY, {
			turn: [0, 0, -side * slope],
		});
		// Wet hides against fire, the boards show at the edge.
		const above: Vec3 = [at[0] * 0.98, at[1] + 0.075, 0];
		b.box(above, [wide * 0.86, 0.05, long * 1.88], HIDE, {
			turn: [0, 0, -side * slope],
		});
	}
	b.box([0, high + 0.09, 0], [0.2, 0.16, long * 2 + 0.2], OAK_DARK);
	if (!isFine) return;
	// Boards in the gable.
	for (const z of [-long + 0.12, long - 0.12]) {
		for (const x of [-0.75, -0.38, 0, 0.38, 0.75]) {
			const top = high - Math.abs(x) * 0.62;
			b.box([x, (top + 2.2) / 2, z], [0.3, top - 2.2, 0.05], PLANKS_GREY);
		}
	}
}

/** Stuck in both slopes of the roof. */
function shelterArrows(b: ModelBuilder, isFine: boolean): void {
	const random = createRandom(43);
	const { low, high, half, long } = ROOF;
	for (let i = 0; i < 16; i++) {
		const side = i % 5 === 4 ? -1 : 1;
		const share = 0.15 + random() * 0.7;
		// The front half gets most of them.
		const z = long * (0.85 - 1.5 * random() ** 1.4);
		const x = side * half * share;
		const y = high - (high - low) * share + 0.1;
		const tip: Vec3 = [x + (random() - 0.5) * 0.3, y + 0.62, z + 0.42];
		b.bar([x, y, z], tip, 0.018, isFine ? 4 : 3, OAK);
		b.box(tip, [0.035, 0.18, 0.09], CUT, { turn: [0.6, 0, 0] });
	}
}

/** Timber that waits to be fitted, beside the site. */
function timber(b: ModelBuilder, isFine: boolean): void {
	const sides = isFine ? 7 : 4;
	for (let i = 0; i < 6; i++) {
		const row = i < 3 ? 0 : i < 5 ? 1 : 2;
		const x = [-0.36, 0, 0.36, -0.18, 0.18, 0][i] as number;
		const y = 0.17 + row * 0.3;
		const z = (i % 2) * 0.2;
		b.bar([x, y, -1.7 + z], [x, y, 1.6 + z], 0.17, sides, OAK_DARK, CUT);
		b.bar([x, y, -1.68 + z], [x, y, -1.72 + z], 0.17, sides, CUT);
	}
	b.box([0.95, 0.18, 0.5], [0.9, 0.06, 0.28], PLANKS_GREY, {
		turn: [0, 0.5, 0.1],
	});
	b.box([0.95, 0.06, -0.4], [0.3, 0.06, 2.2], PLANKS_GREY, {
		turn: [0, 0.25, 0],
	});
}

/** What is left of broken gear. */
function wreck(b: ModelBuilder, isFine: boolean): void {
	const random = createRandom(61);
	for (let i = 0; i < (isFine ? 13 : 8); i++) {
		const angle = random() * 6.3;
		const long = 0.7 + random() * 0.9;
		const [x, z] = [random() * 2 - 1, random() * 2.4 - 1.2];
		const [dx, dz] = [Math.cos(angle) * long, Math.sin(angle) * long];
		const y = 0.1 + (i % 3) * 0.12;
		const lift = i % 4 === 0 ? 0.7 : 0.05;
		const from: Vec3 = [x - dx, y, z - dz];
		beam(b, from, [x + dx, y + lift, z + dz], 0.16, i % 2 ? HEWN : OAK_DARK);
	}
	b.at(0.9, 0.12, 0.7, 0.8, () => {
		b.round([0, 0, 0], 0.12, 0.46, 0.46, isFine ? 12 : 7, OAK_DARK);
	});
}

function jug(b: ModelBuilder, isFine: boolean): void {
	const ring = (y: number, rx: number, surface: Surface = CLAY) => ({
		...{ x: 0, y, z: 0, rx, rz: rx },
		surface,
	});
	b.lathe(
		[
			ring(-0.2, 0.1),
			ring(-0.05, 0.2),
			ring(0.08, 0.18),
			ring(0.18, 0.08),
			ring(0.24, 0.1, ROPE),
		],
		isFine ? 9 : 6,
	);
}

/** Plaited hive. */
function basket(b: ModelBuilder, isFine: boolean): void {
	const ring = (y: number, rx: number) => ({
		...{ x: 0, y, z: 0, rx, rz: rx },
		surface: HAY,
	});
	b.lathe(
		[ring(-0.24, 0.24), ring(-0.02, 0.27), ring(0.14, 0.21), ring(0.25, 0.09)],
		isFine ? 10 : 6,
	);
	b.box([0, -0.16, 0.25], [0.12, 0.08, 0.05], BLACK_IRON);
}

const BUILDERS: Record<
	SiegeModelName,
	(b: ModelBuilder, isFine: boolean) => void
> = {
	ladder,
	ram,
	ramLog,
	wheel,
	sling,
	slingArm,
	slingWeight,
	slingRope,
	shelter,
	shelterArrows,
	timber,
	wreck,
	boulder: (b, isFine) => stone(b, [0, 0, 0], 0.34, isFine),
	jug,
	basket,
	// To push a ladder off, from the origin along z, forked at its end.
	pole(b) {
		b.bar([0, 0, 0], [0, 0, 2.6], 0.04, 5, OAK, CUT);
		b.bar([0, 0, 2.55], [0.12, 0, 2.8], 0.03, 4, OAK);
		b.bar([0, 0, 2.55], [-0.12, 0, 2.8], 0.03, 4, OAK);
	},
};

/** Without `isFine` a part does without what nobody sees from afar. */
export function siegeModel(name: SiegeModelName, isFine: boolean): ModelMesh {
	const b = new ModelBuilder(name === "ram" || name === "shelter");
	BUILDERS[name](b, isFine);
	return b.build();
}
