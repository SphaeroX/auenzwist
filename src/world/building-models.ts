/** The buildings. Each stands on a square plot, its front looks to +z (south). */

import { METERS_PER_TILE, type StandingKind } from "../sim/protocol";
import * as part from "./building-parts";
import { camp } from "./camp-model";
import { buildCastle } from "./castle-model";
import { archedDoor, type Crest, woodenStair } from "./castle-parts";
import {
	cross,
	ModelBuilder,
	type ModelMesh,
	type Surface,
	unit,
	type Vec3,
} from "./model-builder";
import { createRandom } from "./noise";
import { scriptorium } from "./scriptorium-model";
import { WORK_ARCHITECTS } from "./work-models";

const {
	hall,
	doorAt,
	windowAt,
	eachWall,
	OAK,
	OAK_DARK,
	PLANKS,
	RUBBLE,
	PLASTER,
} = part;

export interface BuildingModel {
	mesh: ModelMesh;
	/** Highest point of the roof in metres. */
	height: number;
	/** Tops of flag poles. */
	flags: readonly Vec3[];
	/** Painted shields of the owner, on his cloth. */
	crests: readonly Crest[];
	/** Mouths of chimneys. */
	smoke: readonly Vec3[];
	/** Where it burns when damaged, in the order in which that begins. At least three. */
	fires: readonly Vec3[];
	/** Watchfires of the men who hold a keep. */
	lights?: readonly Vec3[];
	/** Water wheel that turns while people work. */
	wheel?: Wheel;
}

/** Turns around z, its middle at `at`. */
export interface Wheel {
	at: Vec3;
	radius: number;
	width: number;
}

export interface Extras {
	flags: Vec3[];
	crests: Crest[];
	smoke: Vec3[];
	fires: Vec3[];
	lights?: Vec3[];
	/** Water wheel that turns while people work. */
	wheel?: Wheel;
}

/** Draws into the builder. `s` is the edge length of the plot in metres. */
export type Architect = (
	b: ModelBuilder,
	s: number,
	extras: Extras,
	variant: number,
) => void;

function flagPole(
	b: ModelBuilder,
	x: number,
	y: number,
	z: number,
	height: number,
	extras: Extras,
): void {
	b.bar([x, y, z], [x, y + height, z], 0.07, 5, OAK_DARK);
	b.box([x, y + height, z], [0.2, 0.2, 0.2], {
		layer: "plain",
		color: [0.72, 0.55, 0.24],
	});
	extras.flags.push([x, y + height - 0.15, z]);
}

/** Three fires along a ridge; `turned` runs it to the front instead of along it. */
function burnRidge(
	extras: Extras,
	[x, y, z]: Vec3,
	length: number,
	turned = false,
): void {
	for (const share of [0.08, -0.33, 0.36]) {
		const along = share * length;
		extras.fires.push(turned ? [x, y, z + along] : [x + along, y, z]);
	}
}

const castle: Architect = (b, s, extras) => buildCastle(b, s, extras);

/** Shapes of the village houses. Neighbours get different ones. */
const HOUSES: readonly {
	/** The gable looks to the front instead of the eaves. */
	gabled: boolean;
	/** Along the ridge and across it, on a plot of 8 m. */
	length: number;
	depth: number;
	wall: number;
	rise: number;
	roof: Surface;
	jetty?: number;
}[] = [
	{
		gabled: false,
		length: 6.3,
		depth: 4.4,
		wall: 5.2,
		rise: 3.7,
		roof: part.SHINGLE,
		jetty: 0.28,
	},
	{
		gabled: true,
		length: 6.2,
		depth: 4.7,
		wall: 3.1,
		rise: 4.1,
		roof: part.THATCH,
	},
	{
		gabled: false,
		length: 6.4,
		depth: 4.4,
		wall: 3.1,
		rise: 3.8,
		roof: part.THATCH_OLD,
	},
	{
		gabled: true,
		length: 6,
		depth: 4.5,
		wall: 5,
		rise: 3.8,
		roof: part.SHINGLE_WARM,
		jetty: 0.26,
	},
	{
		gabled: false,
		length: 5.8,
		depth: 4.5,
		wall: 4.7,
		rise: 3.9,
		roof: part.THATCH,
	},
];

const house: Architect = (b, s, extras, variant) => {
	const k = s / 8;
	const { gabled, length, depth, wall, rise, roof, jetty } = HOUSES[
		variant % HOUSES.length
	] as (typeof HOUSES)[number];
	const tall = wall > 4;
	// Extent to the front, seen from the street.
	const wide = (gabled ? depth : length) * k;
	const deep = (gabled ? length : depth) * k;
	const back = gabled ? -0.55 * k : -0.75 * k;
	b.at(0, 0, back, gabled ? Math.PI / 2 : 0, () => {
		hall(b, {
			width: length * k,
			depth: depth * k,
			plinth: 0.45,
			wall,
			rise,
			roof,
			walls: PLASTER,
			framed: true,
			overhang: 0.3,
			thickness: roof.layer === "thatch" ? 0.34 : 0.16,
			...(jetty !== undefined && { jetty }),
		});
	});
	burnRidge(extras, [0, wall + rise, back], length * k, gabled);
	const front = back + deep / 2;
	b.at(0, 0, front, 0, () => {
		const door = variant % 2 === 0 ? 0.35 : -0.9;
		doorAt(b, door, 0.35);
		for (const x of gabled ? [0.27] : [-0.32, 0.33]) windowAt(b, x * wide, 1.6);
	});
	if (tall) {
		b.at(0, 0, front + (jetty ?? 0), 0, () => {
			for (const x of gabled ? [-0.24, 0.24] : [-0.32, 0, 0.32]) {
				windowAt(b, x * wide, wall - 1.15);
			}
		});
	}
	if (gabled) {
		b.at(0, 0, front + (jetty ?? 0), 0, () =>
			windowAt(b, 0, wall + rise * 0.24, 0.4, 0.5),
		);
	}
	const top = wall + rise + 0.75;
	const [cx, cz] = gabled
		? [0.55 * k, back - deep * 0.2]
		: [wide * 0.26, back - deep * 0.12];
	part.chimney(b, cx, cz, top, 0.72);
	extras.smoke.push([cx, top + 0.3, cz]);

	// What stands around tells the houses apart as well.
	const edge = s / 2 - 0.3;
	const side = wide / 2;
	switch (variant % HOUSES.length) {
		case 0:
			part.fence(b, -edge, edge, -0.8, edge);
			part.fence(b, -edge, edge, -edge, -edge * 0.2);
			part.barrel(b, side - 0.2, front + 0.45);
			part.logPile(b, -side + 0.9, front + 0.42, 1.5, 3);
			break;
		case 1:
			part.wattle(b, side + 0.2, -edge, edge, -edge);
			part.wattle(b, edge, -edge, edge, edge * 0.7);
			part.logPile(b, side - 0.5, front + 0.5, 1.5, 3);
			part.haystack(b, -side - 0.35, front + 0.15, 0.75);
			break;
		case 2:
			part.wattle(b, -edge, edge, -edge, -edge);
			part.laundry(b, -1.6 * k, edge - 0.6, 0.12);
			part.barrel(b, side - 0.1, front + 0.4);
			break;
		case 3:
			part.cart(b, side + 0.75, 0.4 * k, 1.35);
			part.fence(b, -edge, edge, -edge, -edge);
			part.fence(b, -edge, edge, -side + 0.4, edge);
			part.barrel(b, -side + 0.1, front + 0.5);
			break;
		default:
			part.cart(b, -1.4 * k, front + 1.1, 0.2, part.HAY);
			part.logPile(b, side - 0.7, front + 0.42, 1.4, 4);
			part.wattle(b, edge, edge * 0.8, edge, -edge);
	}
};

const woodcutter: Architect = (b, s, extras) => {
	const k = s / 8;
	const e = s / 2;
	burnRidge(extras, [-0.8 * k, 6, -1.3 * k], 5 * k);
	b.at(-0.8 * k, 0, -1.3 * k, 0, () => {
		const d = 3.8 * k;
		hall(b, {
			width: 5 * k,
			depth: d,
			plinth: 0.35,
			wall: 2.8,
			rise: 3.2,
			roof: part.THATCH_OLD,
			overhang: 0.32,
			walls: part.PLANKS_GREY,
			framed: false,
			thickness: 0.32,
		});
		eachWall(b, 5 * k, d, (length) => {
			for (const x of [-0.5, 0, 0.5])
				b.box([x * length, 1.3, 0.06], [0.2, 2.2, 0.14], OAK_DARK);
		});
		b.at(0, 0, d / 2, 0, () => {
			doorAt(b, -0.9, 0.2);
			windowAt(b, 1, 1.4);
		});
	});
	// Open saw shed beside the house.
	b.at(e - 1.5 * k, 0, -1.4 * k, 0, () => {
		for (const [x, z] of [
			[-1, -1.6],
			[1, -1.6],
			[-1, 1.6],
			[1, 1.6],
		] as const) {
			b.box([x * k, 1.1, z * k], [0.18, 3, 0.18], OAK);
		}
		b.box([0, 2.65, 0], [2.6 * k, 0.12, 4 * k], PLANKS, { turn: [0, 0, 0.22] });
		part.logPile(b, 0, 0, 1.8 * k, 4);
	});
	part.logPile(b, -e * 0.5, e * 0.62, 3.2 * k, 5);
	part.logPile(b, e * 0.52, e * 0.72, 2.6 * k, 3);
	// Chopping block with an axe, and a saw horse.
	b.round([0.4 * k, 0, e * 0.34], 0.55, 0.36, 0.33, 9, OAK, {
		layer: "oak",
		color: [1.5, 1.35, 1.1],
	});
	b.bar([0.45 * k, 0.55, e * 0.34], [0.95 * k, 1.15, e * 0.34], 0.035, 5, OAK);
	b.box([0.45 * k, 0.6, e * 0.34], [0.26, 0.16, 0.05], part.IRON);
	for (const x of [-0.6, 0.6]) {
		for (const side of [-1, 1]) {
			b.box([1.9 * k + x, 0.5, e * 0.4], [0.09, 1.25, 0.09], OAK, {
				turn: [side * 0.5, 0, 0],
			});
		}
	}
	b.bar([1 * k, 0.86, e * 0.4], [2.9 * k, 0.86, e * 0.4], 0.17, 7, OAK);
};

const quarry: Architect = (b, s, extras) => {
	const k = s / 8;
	const e = s / 2;
	// Stone does not burn, shelter and crane do.
	extras.fires.push(
		[e - 1.5 * k, 3.3, 1.7 * k],
		[1.2 * k, 5.32, -0.4 * k],
		[1.5 * k - 0.7, 0.32, -0.4 * k],
	);
	// Broken face: leaning lumps of uneven height, with cut ledges before them.
	for (const [x, z, wide, tall, deep, turn, tone] of [
		[-2.7, -2.5, 2.3, 4, 2, 0.35, 0.94],
		[-1.1, -2.8, 2.2, 5.2, 1.8, -0.25, 1.04],
		[0.5, -2.7, 2, 4.3, 1.9, 0.18, 0.98],
		[1.9, -2.9, 1.8, 2.9, 1.6, -0.4, 1.06],
		[3, -2.8, 1.4, 1.6, 1.4, 0.5, 0.92],
		[-3, -0.9, 1.6, 2.9, 1.9, -0.2, 1.02],
		[-3.1, 0.7, 1.4, 1.6, 1.6, 0.45, 0.95],
		[-1.3, -1.6, 2.4, 1.7, 1.1, 0.08, 1.12],
		[0.7, -1.6, 1.7, 1, 1, -0.12, 1.08],
	] as const) {
		const [r, g, b1] = part.ROCK.color ?? [1, 1, 1];
		const color: Vec3 = [r * tone, g * tone, b1 * tone];
		b.box(
			[x * k, tall / 2 - 0.5, z * k],
			[wide * k, tall + 1, deep * k],
			{ layer: "earth", color },
			{
				taper: 0.7,
				turn: [0.07 * Math.sin(x * 5), turn, 0.09 * Math.cos(x * 7)],
			},
		);
	}
	const block = { layer: "plain", color: [0.8, 0.75, 0.64] } as const;
	for (const [x, y, z, turn] of [
		[-1.2, 0.35, 1.9, 0.1],
		[0, 0.35, 2.1, -0.05],
		[-0.6, 1.05, 2, 0.2],
		[2.9, 0.35, 2.9, 0.5],
		[1.4, 0.35, 0.1, 0.3],
	] as const) {
		b.box([x * k, y, z * k], [1.1, 0.7, 0.75], block, { turn: [0, turn, 0] });
	}
	// Crane with a hoisted block.
	b.at(1.5 * k, 0, -0.4 * k, 0, () => {
		b.box([0, 2.7, 0], [0.3, 5.6, 0.3], OAK);
		b.box([0, 0.2, 0], [2, 0.24, 0.26], OAK_DARK);
		b.box([0, 0.2, 0], [0.26, 0.24, 2], OAK_DARK);
		b.box([-0.9 * k, 5.2, 0], [3.8 * k, 0.24, 0.24], OAK);
		b.box([-0.8, 4.4, 0], [0.16, 2, 0.16], OAK_DARK, { turn: [0, 0, 0.8] });
		b.bar([-2.5 * k, 2.6, 0], [-2.5 * k, 5.1, 0], 0.035, 4, part.LINEN);
		b.box([-2.5 * k, 2.3, 0], [0.8, 0.6, 0.6], block);
		b.at(0.9, 0, 0, Math.PI / 2, () => {
			b.bar([0, 1.3, -0.5], [0, 1.3, 0.5], 0.34, 8, OAK_DARK);
		});
	});
	// Mason's shelter.
	b.at(e - 1.5 * k, 0, 1.7 * k, 0, () => {
		for (const [x, z] of [
			[-1, -1],
			[1, -1],
			[-1, 1],
			[1, 1],
		] as const) {
			b.box([x * k, 1, z * k], [0.16, 2.6, 0.16], OAK);
		}
		part.gableRoof(b, {
			width: 2.1 * k,
			depth: 2.1 * k,
			eaves: 2.3,
			rise: 1,
			surface: PLANKS,
			overhang: 0.3,
		});
	});
};

const ironMine: Architect = (b, s, extras) => {
	const k = s / 8;
	const e = s / 2;
	// The timber before the adit and the cart.
	extras.fires.push(
		[-1.5 * k, 2.74, 1.3 * k],
		[-0.9 * k, 1.2, 2.2 * k],
		[-0.3 * k, 2.74, 1.3 * k],
	);
	// Mound with a timbered adit.
	b.at(-0.9 * k, 0, -1.4 * k, 0, () => {
		b.round([0, -1, 0], 3.2, 2.9 * k, 2 * k, 11, part.ORE, null);
		b.round([0, 2.2, 0], 1.5, 2 * k, 0.8 * k, 11, {
			layer: "earth",
			color: [0.46, 0.48, 0.25],
		});
		b.at(0, 0, 2 * k, 0, () => {
			b.box([0, 1.1, 0.4], [1.9, 2.3, 1.7], part.DARK);
			for (const z of [1.3, 0.6]) {
				for (const x of [-1.05, 1.05])
					b.box([x, 1.1, z], [0.28, 2.5, 0.28], OAK);
				b.box([0, 2.45, z], [2.7, 0.3, 0.32], OAK);
			}
			b.box([0, 2.68, 0.7], [2.6, 0.12, 1.5], PLANKS);
			for (const x of [-0.4, 0.4])
				b.box([x, 0.08, 2], [0.1, 0.1, 2.6], OAK_DARK);
		});
	});
	// Smelting furnace with a clay chimney.
	b.at(e - 1.5 * k, 0, -0.6 * k, 0, () => {
		b.round([0, -0.5, 0], 2.6, 1 * k, 0.7 * k, 10, RUBBLE, null);
		b.round(
			[0, 2.1, 0],
			2.2,
			0.7 * k,
			0.42 * k,
			10,
			{ layer: "earth", color: [0.66, 0.42, 0.3] },
			part.DARK,
		);
		b.box([0, 0.6, 0.85 * k], [0.7, 0.8, 0.4], {
			layer: "plain",
			color: [0.95, 0.42, 0.12],
		});
		b.box([0, 1.1, 0.95 * k], [1, 0.22, 0.4], part.RUBBLE_DARK);
	});
	extras.smoke.push([e - 1.5 * k, 4.4, -0.6 * k]);
	// Ore cart, ore and ingots.
	b.at(-0.9 * k, 0, 2.2 * k, 0, () => {
		b.box([0, 0.75, 0], [1, 0.6, 1.5], PLANKS);
		b.box([0, 1.05, 0], [0.8, 0.3, 1.2], part.ORE, { taper: 0.6 });
		for (const x of [-0.6, 0.6]) {
			for (const z of [-0.45, 0.45]) {
				b.bar([x - 0.05, 0.32, z], [x + 0.05, 0.32, z], 0.32, 9, OAK_DARK);
			}
		}
	});
	b.round([1.5 * k, 0, 2.5 * k], 0.9, 1.1, 0.25, 8, part.ORE);
	for (let i = 0; i < 6; i++) {
		b.box(
			[e - 1.2 * k + (i % 2) * 0.3, 0.12 + Math.floor(i / 2) * 0.16, 2.3 * k],
			[0.2, 0.14, 0.9],
			part.IRON,
		);
	}
};

const fisher: Architect = (b, s, extras) => {
	const k = s / 8;
	const e = s / 2;
	burnRidge(extras, [-0.7 * k, 6.1, -1.4 * k], 5.4 * k);
	b.at(-0.7 * k, 0, -1.4 * k, 0, () => {
		const d = 3.8 * k;
		hall(b, {
			width: 5.4 * k,
			depth: d,
			plinth: 0.4,
			wall: 2.8,
			rise: 3.3,
			roof: part.THATCH,
			overhang: 0.32,
			walls: PLASTER,
			framed: true,
			thickness: 0.34,
		});
		b.at(0, 0, d / 2, 0, () => {
			doorAt(b, 0.7, 0.3);
			windowAt(b, -1.2, 1.5);
		});
		part.chimney(b, -1.7 * k, -0.4 * k, 6.6, 0.7);
		extras.smoke.push([-2.4 * k, 6.9, -1.8 * k]);
	});
	// Jetty over the water.
	const z0 = e * 0.45;
	const z1 = e + 6.5;
	const deck = -0.1;
	b.box([0.9 * k, deck, (z0 + z1) / 2], [1.7, 0.14, z1 - z0], {
		layer: "planks",
		color: [1.05, 1.02, 0.95],
	});
	for (let z = z0 + 0.4; z < z1; z += 2.4) {
		for (const x of [-0.8, 0.8]) {
			b.bar(
				[0.9 * k + x, deck - 3.4, z],
				[0.9 * k + x, deck + 0.75, z],
				0.11,
				6,
				OAK_DARK,
			);
		}
	}
	// Boat at its end.
	b.at(0.9 * k + 2, deck - 0.75, e + 4.2, 0, () => {
		const hull = { layer: "planks", color: [0.72, 0.62, 0.52] } as const;
		b.box([0, 0, 0], [1.2, 0.12, 2.6], hull);
		for (const x of [-1, 1]) {
			b.box([x * 0.66, 0.28, 0], [0.1, 0.62, 2.7], hull, {
				turn: [0, 0, -x * 0.28],
			});
			for (const z of [-1, 1]) {
				b.box([x * 0.36, 0.28, z * 1.75], [0.1, 0.62, 1.1], hull, {
					turn: [0, -x * z * 0.62, 0],
				});
			}
		}
		b.box([0, 0.36, 0.3], [1.3, 0.08, 0.3], OAK);
	});
	// Drying rack with nets and fish.
	b.at(-e * 0.55, 0, e * 0.55, 0, () => {
		for (const x of [-1.4, 0, 1.4]) b.box([x, 0.8, 0], [0.12, 2.4, 0.12], OAK);
		b.box([0, 1.9, 0], [3.1, 0.1, 0.1], OAK);
		b.box([0, 1.25, 0.02], [2.7, 1.2, 0.03], {
			layer: "mail",
			color: [0.85, 0.75, 0.55],
		});
	});
	part.barrel(b, 2.6 * k, -0.2 * k);
	part.crate(b, 2.7 * k, 0.9 * k, 0.6);
};

/** Cabbage, leek or beans: a low tuft of leaves, seen from both sides. */
function vegetable(
	b: ModelBuilder,
	kind: number,
	size: number,
	surface: Surface,
): void {
	const leaves = [5, 4, 5][kind % 3] as number;
	const [wide, long, up] = [
		[0.17, 0.27, 0.13],
		[0.045, 0.12, 0.46],
		[0.11, 0.17, 0.3],
	][kind % 3] as [number, number, number];
	for (let i = 0; i < leaves; i++) {
		const angle = (i / leaves) * 2 * Math.PI;
		const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
		const root: Vec3 = [0, 0, 0];
		const side = (turn: number): Vec3 => [
			(sin * long * 0.6 + cos * wide * turn) * size,
			up * size * 0.62,
			(cos * long * 0.6 - sin * wide * turn) * size,
		];
		const tip: Vec3 = [sin * long * size, up * size, cos * long * size];
		const [left, right] = [side(-1), side(1)];
		const uv = [
			[0, 0],
			[0.2, 0.2],
			[0, 0.4],
			[-0.2, 0.2],
		] as const;
		const [nx, ny, nz] = unit(cross(right, tip));
		b.card([root, right, tip, left], [nx, ny + 0.5, nz], surface, 1, uv);
		b.card([root, left, tip, right], [-nx, -ny * 0.6, -nz], surface, 0.86, uv);
	}
	if (kind % 3 === 0) {
		b.round([0, 0, 0], 0.2 * size, 0.14 * size, 0.07 * size, 6, surface);
	}
}

/** Metres of earth below a bed. */
const BED_DEPTH = 1.8;

const garden: Architect = (b, s, extras) => {
	const k = s / 12;
	const e = s / 2 - 0.4;
	burnRidge(extras, [-e + 2.2 * k, 4.7, -e + 1.9 * k], 3.6 * k);
	b.at(-e + 2.2 * k, 0, -e + 1.9 * k, 0, () => {
		hall(b, {
			width: 3.6 * k,
			depth: 2.8 * k,
			plinth: 0.3,
			wall: 2.4,
			rise: 2.3,
			roof: part.THATCH,
			walls: PLASTER,
			framed: true,
			thickness: 0.28,
			overhang: 0.3,
		});
		b.at(0, 0, 1.4 * k, 0, () => doorAt(b, 0, 0.2, 0.95, 1.8));
	});
	part.fence(b, -e, e, -1, e, BED_DEPTH);
	part.fence(b, 1, e, e, e, BED_DEPTH);
	part.fence(b, e, e, e, -e, BED_DEPTH);
	part.fence(b, e, -e, -e, -e, BED_DEPTH);
	part.fence(b, -e, -e, -e, e, BED_DEPTH);
	// Beds with rows of vegetables.
	const crops: Vec3[] = [
		[0.42, 0.55, 0.2],
		[0.55, 0.62, 0.25],
		[0.32, 0.45, 0.22],
		[0.62, 0.56, 0.24],
	];
	const beds: readonly (readonly [number, number, number, number])[] = [
		[-e * 0.5, e * 0.45, e * 0.72, e * 0.8],
		[e * 0.45, e * 0.45, e * 0.72, e * 0.8],
		[e * 0.45, -e * 0.48, e * 0.72, e * 0.8],
	];
	const random = createRandom(17);
	for (const [index, [x, z, w, d]] of beds.entries()) {
		b.box(
			// Reaches down to the lower side of a slope.
			[x, 0.2 - BED_DEPTH / 2, z],
			[w, BED_DEPTH, d],
			{ layer: "earth", color: [0.42, 0.31, 0.21] },
			{ open: true },
		);
		const rows = Math.max(3, Math.round(d / 0.75));
		const plants = Math.max(3, Math.round(w / 0.62));
		const color = crops[index % crops.length] as Vec3;
		for (let row = 0; row < rows; row++) {
			for (let i = 0; i < plants; i++) {
				const tone = 0.85 + (((i * 7 + row * 3) % 5) / 5) * 0.35;
				// Some were harvested or did not come up.
				if (random() < 0.09) continue;
				b.at(
					x - w / 2 + (w * (i + 0.3 + 0.4 * random())) / plants,
					0.19,
					z - d / 2 + (d * (row + 0.38 + 0.24 * random())) / rows,
					random() * 6,
					() =>
						vegetable(b, index, 0.75 + 0.5 * random(), {
							layer: "earth",
							color: [color[0] * tone, color[1] * tone, color[2] * tone],
						}),
				);
			}
		}
	}
	// Straw hives.
	for (const x of [0, 0.9]) {
		b.box([x - 0.5, 0.4, -e + 1], [0.8, 0.12, 0.8], PLANKS);
		b.round([x - 0.5, 0.46, -e + 1], 0.6, 0.34, 0.12, 8, part.THATCH);
	}
};

const storehouse: Architect = (b, s, extras) => {
	const k = s / 12;
	const w = 9.2 * k;
	burnRidge(extras, [0, 9.7, -1.4 * k], w);
	const d = 6.6 * k;
	b.at(0, 0, -1.4 * k, 0, () => {
		hall(b, {
			width: w,
			depth: d,
			plinth: 0.9,
			wall: 4.5,
			rise: 5.2,
			roof: { ...part.THATCH, color: [0.86, 0.84, 0.82] },
			walls: PLANKS,
			framed: false,
			thickness: 0.36,
			overhang: 0.4,
		});
		eachWall(b, w, d, (length) => {
			const posts = Math.round(length / 2.2);
			for (let i = 0; i <= posts; i++) {
				b.box(
					[-length / 2 + (length * i) / posts, 2.45, 0.08],
					[0.26, 3.1, 0.2],
					OAK_DARK,
				);
			}
			b.box([0, 2.4, 0.07], [length, 0.2, 0.14], OAK_DARK);
		});
		b.at(0, 0, d / 2, 0, () => {
			b.box([0, 1.9, 0.12], [3, 3.2, 0.16], {
				layer: "planks",
				color: [0.72, 0.66, 0.6],
			});
			for (const x of [-1.6, 0, 1.6])
				b.box([x, 1.9, 0.2], [0.2, 3.3, 0.16], OAK_DARK);
			b.box([0, 3.6, 0.2], [3.5, 0.24, 0.24], OAK_DARK);
			b.box([0, 0.3, 1], [3, 0.2, 2.2], PLANKS, { turn: [0.32, 0, 0] });
		});
		// Loading beam at the gable.
		b.at(w / 2, 0, 0, Math.PI / 2, () => {
			b.box([0, 5.4, 0.1], [1.3, 1.5, 0.12], part.DARK);
			b.box([0, 6.9, 0.6], [0.22, 0.22, 1.6], OAK_DARK);
			b.bar([0, 4.6, 1.2], [0, 6.9, 1.2], 0.03, 4, part.LINEN);
			part.sack(b, 0, 1.1, 4);
		});
	});
	const z = s / 2 - 1.4;
	for (const x of [-0.42, -0.34, -0.38])
		part.barrel(b, x * s, z + (x + 0.38) * 9);
	part.crate(b, s * 0.36, z, 1);
	part.crate(b, s * 0.27, z + 0.3, 0.8, -0.3);
	part.crate(b, s * 0.35, z - 1.2, 0.8, 0.5);
	for (const x of [-0.22, -0.18, -0.25]) part.sack(b, x * s, z + 0.4 + x);
};

const tavern: Architect = (b, s, extras) => {
	const k = s / 12;
	burnRidge(extras, [-0.6 * k, 9.5, -2.2 * k], 8.6 * k);
	extras.fires.push([3.2 * k, 6, 2.2 * k]);
	b.at(-0.6 * k, 0, -2.2 * k, 0, () => {
		const w = 8.6 * k;
		const d = 5 * k;
		hall(b, {
			width: w,
			depth: d,
			plinth: 0.7,
			wall: 5.6,
			rise: 3.9,
			overhang: 0.32,
			roof: part.TILE,
			walls: PLASTER,
			framed: true,
			jetty: 0.35,
		});
		b.at(0, 0, d / 2, 0, () => {
			doorAt(b, -0.6, 0.4, 1.3, 2.1);
			for (const x of [-0.36, 0.2, 0.36]) windowAt(b, x * w, 1.9);
		});
		b.at(0, 0, d / 2 + 0.35, 0, () => {
			for (const x of [-0.38, -0.13, 0.13, 0.38]) windowAt(b, x * w, 4.4);
		});
		part.chimney(b, -w * 0.32, -d * 0.1, 10, 1.1);
		extras.smoke.push([-w * 0.32 - 0.6 * k, 10.3, -d * 0.1 - 2.2 * k]);
	});
	// Wing towards the yard.
	b.at(3.2 * k, 0, 1.5 * k, Math.PI / 2, () => {
		hall(b, {
			width: 4.4 * k,
			depth: 3.8 * k,
			plinth: 0.6,
			wall: 3.2,
			rise: 2.8,
			overhang: 0.3,
			roof: part.TILE,
			walls: PLASTER,
			framed: true,
		});
	});
	// Sign with a jug, tables, benches and barrels.
	b.at(-3.4 * k, 0, s * 0.36, 0, () => {
		b.box([0, 1.6, 0], [0.18, 4, 0.18], OAK_DARK);
		b.box([0.6, 3.4, 0], [1.3, 0.12, 0.12], OAK_DARK);
		b.box([0.75, 2.8, 0], [0.9, 0.95, 0.08], {
			layer: "plain",
			color: [0.72, 0.52, 0.2],
		});
		b.box([0.72, 2.75, 0], [0.36, 0.5, 0.12], {
			layer: "plain",
			color: [0.25, 0.17, 0.1],
		});
	});
	for (const [x, z] of [
		[-1.7, 2.4],
		[-0.2, 4],
	] as const) {
		b.at(x * k, 0, z * k, 0.15, () => {
			b.box([0, 0.78, 0], [2, 0.1, 0.8], PLANKS);
			for (const side of [-1, 1]) {
				b.box([side * 0.8, 0.38, 0], [0.12, 0.8, 0.6], OAK);
				b.box([0, 0.45, side * 0.85], [2, 0.08, 0.3], PLANKS);
				b.box([0, 0.2, side * 0.85], [1.5, 0.45, 0.1], OAK);
			}
		});
	}
	for (const [x, z] of [
		[0.6, 0.9],
		[-3.8, 0.7],
		[-4.5, 1],
	] as const)
		part.barrel(b, x * k, z * k);
};

const barracks: Architect = (b, s, extras) => {
	const k = s / 12;
	const e = s / 2;
	burnRidge(extras, [0, 8.3, -2.6 * k], 10 * k);
	b.at(0, 0, -2.6 * k, 0, () => {
		const w = 10 * k;
		const d = 5 * k;
		hall(b, {
			width: w,
			depth: d,
			plinth: 1,
			wall: 4.6,
			rise: 3.7,
			overhang: 0.32,
			roof: part.SHINGLE,
			walls: RUBBLE,
			framed: false,
		});
		b.at(0, 0, d / 2, 0, () => {
			doorAt(b, 0, 0.4, 1.7, 2.4);
			for (const x of [-0.38, -0.2, 0.2, 0.38]) part.arrowSlit(b, x * w, 2.6);
			for (const x of [-0.29, 0.29]) {
				b.box([x * w, 2.9, 0.1], [0.95, 2.4, 0.08], part.HOUSE_CLOTH);
				b.box([x * w, 4.15, 0.14], [1.2, 0.1, 0.1], OAK_DARK);
				const z = -2.6 * k + d / 2 + 0.18;
				extras.crests.push({ x: x * w, y: 3.2, z, width: 0.78 });
			}
		});
		for (const x of [-1, 1]) {
			b.box([(x * w) / 2, 2.4, d / 2], [0.8, 4.8, 0.8], RUBBLE, { taper: 0.8 });
		}
		part.chimney(b, -w * 0.3, 0, 8.6, 0.9);
		extras.smoke.push([-w * 0.3, 8.9, -2.6 * k]);
	});
	// Drill yard: sparring posts, weapon rack, targets.
	part.fence(b, -e + 0.5, e - 0.5, -1.4, e - 0.5);
	part.fence(b, 1.4, e - 0.5, e - 0.5, e - 0.5);
	part.fence(b, -e + 0.5, e - 0.5, -e + 0.5, 0);
	part.fence(b, e - 0.5, e - 0.5, e - 0.5, 0);
	for (const x of [-3.4, -1.9]) {
		b.at(x * k, 0, 2.8 * k, 0.2, () => {
			b.box([0, 0.9, 0], [0.24, 2, 0.24], OAK);
			b.box([0, 1.4, 0], [1.2, 0.14, 0.14], OAK);
			b.box([0, 1.2, 0.02], [0.52, 0.8, 0.4], part.LINEN);
		});
	}
	b.at(e - 2.1, 0, 1.4 * k, 0, () => {
		for (const x of [-1.2, 1.2]) b.box([x, 0.7, 0], [0.14, 1.6, 0.14], OAK);
		for (const y of [0.55, 1.3]) b.box([0, y, 0], [2.6, 0.1, 0.12], OAK);
		for (let i = 0; i < 5; i++) {
			const x = -0.9 + i * 0.45;
			b.bar([x, 0, 0.35], [x, 2.6, -0.05], 0.03, 4, OAK);
			b.box([x, 2.68, -0.06], [0.09, 0.3, 0.04], part.IRON);
		}
	});
	b.at(3.4 * k, 0, 4 * k, -0.5, () => {
		b.bar([0, 1.2, -0.18], [0, 1.2, 0.18], 0.62, 12, part.THATCH);
		b.bar([0, 1.2, 0.17], [0, 1.2, 0.2], 0.2, 8, {
			layer: "plain",
			color: [0.62, 0.2, 0.15],
		});
		for (const x of [-0.45, 0.45])
			b.box([x, 0.55, -0.15], [0.1, 1.4, 0.1], OAK, { turn: [0.15, 0, 0] });
	});
	flagPole(b, e - 1.2, -0.5, e - 1.2, 6.2, extras);
};

/** The door lies above the sloping foot; in need its wooden stair is thrown down. */
function towerStair(b: ModelBuilder, x: number): void {
	const level = 2.5;
	const run = 2.9;
	const deck = 1.5;
	const edge = 0.7;
	archedDoor(b, x, level, 1, 1.95);
	b.box([x, level - 0.07, deck / 2], [2 * edge, 0.14, deck], PLANKS);
	for (const side of [-1, 1]) {
		b.box(
			[x + side * (edge - 0.1), level / 2 - 0.4, deck - 0.12],
			[0.16, level + 0.7, 0.16],
			OAK_DARK,
			{ open: true },
		);
		b.box(
			[x + side * (edge - 0.06), level + 0.5, deck - 0.08],
			[0.1, 1.05, 0.1],
			OAK_DARK,
		);
	}
	b.box([x, level + 1, deck - 0.08], [2 * edge, 0.1, 0.1], OAK_DARK);
	// Goes up towards the door, against the direction of x.
	b.at(x + edge + run, 0, deck - 0.55, Math.PI, () =>
		woodenStair(b, run, level, 0.95),
	);
}

const tower: Architect = (b, s, extras) => {
	const k = s / 8;
	const w = 4.6 * k;
	const h = 11.2;
	b.box([0, 0, 0], [w + 0.9, 2.8, w + 0.9], RUBBLE, { taper: 0.88 });
	b.box([0, h / 2, 0], [w, h, w], RUBBLE, { open: true });
	b.box([0, h * 0.5, 0], [w + 0.2, 0.22, w + 0.2], part.RUBBLE_DARK);
	b.box([0, h - 0.2, 0], [w + 0.7, 0.5, w + 0.7], part.RUBBLE_DARK);
	eachWall(b, w + 0.7, w + 0.7, (length) => part.battlement(b, length, h, 0.4));
	eachWall(b, w, w, (_, side) => {
		part.arrowSlit(b, 0, h * 0.68);
		part.arrowSlit(b, w * 0.2, h * 0.3);
		if (side === 0) {
			b.box([-w * 0.14, h * 0.82, 0.12], [1.1, 2, 0.08], part.HOUSE_CLOTH);
			extras.crests.push({
				x: -w * 0.14,
				y: h * 0.84,
				z: w / 2 + 0.2,
				width: 0.88,
			});
			towerStair(b, -w * 0.22);
		}
	});
	// Roofed platform for the guards.
	for (const [x, z] of [
		[-1, -1],
		[1, -1],
		[-1, 1],
		[1, 1],
	] as const) {
		b.box([x * w * 0.36, h + 1.4, z * w * 0.36], [0.2, 2.8, 0.2], OAK);
	}
	part.pyramidRoof(b, w * 0.98, w * 0.98, h + 2.7, 2.2, part.SHINGLE);
	flagPole(b, 0, h + 4.6, 0, 2.8, extras);
	// On the roof and on the platform below it, not on the merlons.
	const inside = w * 0.24;
	extras.fires.push(
		[0.5, h + 4.2, 0.5],
		[inside, h + 0.1, inside],
		[-inside, h + 0.1, inside],
	);
};

/** Rinds of cheese from young to ripe. */
const RINDS: readonly Surface[] = [
	{ layer: "plain", color: [0.86, 0.68, 0.4] },
	{ layer: "plain", color: [0.76, 0.57, 0.31] },
	{ layer: "plain", color: [0.92, 0.77, 0.5] },
];

function loaf(b: ModelBuilder, [x, y, z]: Vec3, r: number, age: number): void {
	b.round([x, y, z], 0.17, r, r * 0.97, 9, RINDS[age % 3] as Surface);
}

const MILK: Surface = { layer: "plain", color: [0.88, 0.84, 0.74] };
const WATER: Surface = { layer: "plain", color: [0.2, 0.27, 0.31] };

function pail(b: ModelBuilder, [x, y, z]: Vec3, content: Surface): void {
	b.round([x, y, z], 0.34, 0.17, 0.21, 8, PLANKS, content);
	b.round([x, y + 0.2, z], 0.05, 0.2, 0.21, 8, part.IRON, null);
}

/** Thatched milk house, beside it the open roof under which the cheese ripens. */
const dairy: Architect = (b, s, extras) => {
	const k = s / 12;
	const [length, d] = [5.8 * k, 4.8 * k];
	b.at(-2 * k, 0, -1.5 * k, 0, () => {
		hall(b, {
			width: length,
			depth: d,
			plinth: 0.9,
			wall: 2.5,
			rise: 3.2,
			roof: part.THATCH,
			walls: RUBBLE,
			framed: false,
			thickness: 0.3,
		});
		b.at(0, 0, d / 2, 0, () => {
			doorAt(b, 0, 0, 1.1, 1.95);
			windowAt(b, -1.9 * k, 1.5, 0.5, 0.5);
			windowAt(b, 1.9 * k, 1.5, 0.5, 0.5);
		});
	});
	burnRidge(extras, [-2 * k, 5.75, -1.5 * k], length);

	b.at(3.1 * k, 0, -1.3 * k, 0, () => {
		b.box([0, -0.4, 0], [4.3 * k, 1.1, 3.9 * k], part.COBBLE, { open: true });
		const [x, front, back] = [1.85 * k, 1.75 * k, -1.7 * k];
		for (const side of [-1, 1]) {
			b.box([side * x, 1.2, front], [0.2, 2.2, 0.2], OAK);
			b.box([side * x, 1.5, back], [0.2, 2.9, 0.2], OAK);
			b.bar(
				[side * x, 1.6, front],
				[side * (x - 0.6), 2.25, front],
				0.07,
				4,
				OAK,
			);
		}
		b.box([0, 2.3, front], [2 * x + 0.3, 0.18, 0.18], OAK);
		const [low, high] = [2.25 * k, -2.1 * k];
		const slope = Math.atan2(1.15, low - high);
		b.box(
			[0, 2.88, (low + high) / 2],
			[4.5 * k, 0.16, Math.hypot(1.15, low - high)],
			part.SHINGLE,
			{ turn: [slope, 0, 0] },
		);
		b.box([0, 1.5, back], [2 * x, 2.7, 0.1], PLANKS);
		// Higher shelves stand further back, so every row can be seen.
		for (const [row, [y, z]] of [
			[0.62, 0.75],
			[1.32, 0.25],
		].entries() as ArrayIterator<[number, [number, number]]>) {
			b.box([0, y, z * k], [3.5 * k, 0.07, 0.7], PLANKS);
			for (const side of [-1, 1]) {
				b.box([side * 1.6 * k, y / 2 + 0.05, z * k], [0.1, y, 0.6], OAK);
			}
			for (let i = 0; i < 6; i++) {
				loaf(b, [(i - 2.5) * 0.57 * k, y + 0.035, z * k], 0.26, i + row);
			}
		}
	});

	b.at(1.7 * k, 0, 3 * k, -0.05, () => {
		part.tableAt(b, 2.5, false);
		for (let i = 0; i < 3; i++) loaf(b, [(i - 1.2) * 0.62, 0.83, 0], 0.28, 2);
		loaf(b, [-0.45, 1, 0], 0.26, 0);
		pail(b, [0.95, 0.83, 0.05], MILK);
	});
	// The churn with its staff.
	b.round([-0.2 * k, 0, 2.6 * k], 0.85, 0.28, 0.2, 9, PLANKS);
	for (const y of [0.12, 0.62]) {
		b.round([-0.2 * k, y, 2.6 * k], 0.06, 0.28, 0.27, 9, part.IRON, null);
	}
	b.bar([-0.2 * k, 0.8, 2.6 * k], [-0.2 * k, 1.5, 2.6 * k], 0.03, 5, OAK);
	pail(b, [-1.1 * k, 0, 3.2 * k], MILK);
	pail(b, [-1.7 * k, 0, 2.9 * k], part.DARK);
	part.barrel(b, -4.6 * k, 1.8 * k);
	part.barrel(b, -3.8 * k, 2.1 * k);
	const e = 5.6 * k;
	part.fence(b, -e, 0.8 * k, -e, 4.6 * k);
	part.fence(b, -e, 4.6 * k, -2.2 * k, 5.2 * k);
};

/** Ring of masonry between two radii: top, outside and inside. */
function stoneRing(
	b: ModelBuilder,
	[inner, outer]: readonly [number, number],
	[low, high]: readonly [number, number],
	surface: Surface,
): void {
	const segments = 16;
	const at = (i: number, r: number, y: number): Vec3 => {
		const angle = (i / segments) * 2 * Math.PI;
		return [Math.sin(angle) * r, y, Math.cos(angle) * r];
	};
	const wide = (2 * Math.PI * outer) / segments;
	for (let i = 0; i < segments; i++) {
		const [u0, u1] = [i * wide, (i + 1) * wide];
		const face = (points: Vec3[], depth: number) =>
			b.polygon(points, surface, [
				[u0, 0],
				[u1, 0],
				[u1, depth],
				[u0, depth],
			]);
		face(
			[
				at(i, outer, high),
				at(i + 1, outer, high),
				at(i + 1, inner, high),
				at(i, inner, high),
			],
			outer - inner,
		);
		face(
			[
				at(i, outer, low),
				at(i + 1, outer, low),
				at(i + 1, outer, high),
				at(i, outer, high),
			],
			high - low,
		);
		face(
			[
				at(i + 1, inner, low),
				at(i, inner, low),
				at(i, inner, high),
				at(i + 1, inner, high),
			],
			high - low,
		);
	}
}

/** Walled ring under a shingle roof, with winch and pail, on a paved place. */
const well: Architect = (b, s, extras) => {
	const g = (1.5 * s) / 8;
	const random = createRandom(9);
	// Stones laid in circles, each a little different.
	for (let row = 0; row < 4; row++) {
		const radius = 1.32 + row * 0.38;
		const count = Math.round((radius * 2 * Math.PI) / 0.5);
		for (let i = 0; i < count; i++) {
			const angle = ((i + (row % 2) / 2) / count) * 2 * Math.PI;
			const tone = 0.8 + random() * 0.3;
			b.box(
				[Math.sin(angle) * radius * g, -0.12, Math.cos(angle) * radius * g],
				[0.45 * g, 0.4 + random() * 0.05, 0.33 * g],
				{ layer: "plain", color: [0.62 * tone, 0.59 * tone, 0.52 * tone] },
				{ turn: [0, angle, 0], open: true },
			);
		}
	}
	const rim = 0.88 * g;
	stoneRing(b, [0.74 * g, 1.1 * g], [-0.8, rim], RUBBLE);
	stoneRing(b, [0.69 * g, 1.17 * g], [rim, rim + 0.14 * g], part.RUBBLE_DARK);
	b.round([0, rim - 0.75 * g, 0], 0.05, 0.74 * g, 0.74 * g, 16, WATER);

	const post = 1.3 * g;
	for (const side of [-1, 1]) {
		b.box([side * post, 1.2 * g, 0], [0.19 * g, 3 * g, 0.19 * g], OAK);
		for (const z of [-0.7, 0.7]) {
			b.bar(
				[side * post, 2.05 * g, 0],
				[side * post, 2.62 * g, z * g],
				0.05 * g,
				4,
				OAK,
			);
		}
	}
	const axle = 1.65 * g;
	b.bar([-post, axle, 0], [post + 0.25 * g, axle, 0], 0.11 * g, 8, OAK_DARK);
	b.bar([-0.28 * g, axle, 0], [0.28 * g, axle, 0], 0.16 * g, 9, part.LINEN);
	const crank = post + 0.25 * g;
	b.bar([crank, axle, 0], [crank, axle - 0.4 * g, 0.2 * g], 0.04 * g, 5, OAK);
	b.bar([0, 1.1 * g, 0.13 * g], [0, axle, 0.13 * g], 0.025 * g, 4, part.LINEN);
	b.round([0, 0.82 * g, 0.13 * g], 0.32 * g, 0.15 * g, 0.19 * g, 9, PLANKS);
	const roof = {
		width: 2 * post + 0.3 * g,
		depth: 1.9 * g,
		eaves: 2.62 * g,
		rise: 0.95 * g,
		surface: part.SHINGLE_WARM,
		overhang: 0.28 * g,
	};
	part.gableRoof(b, roof);
	b.box([0, roof.eaves, 0], [roof.width, 0.14 * g, 0.14 * g], OAK);
	burnRidge(extras, [0, roof.eaves + roof.rise, 0], roof.width);

	// Trough for the cattle, pails that somebody has just set down.
	b.at(1.95 * g, 0, 1.4 * g, -0.6, () => {
		b.box([0, 0.2 * g, 0], [0.62 * g, 0.7 * g, 1.6 * g], RUBBLE);
		b.box([0, 0.56 * g, 0], [0.74 * g, 0.1 * g, 1.7 * g], part.RUBBLE_DARK);
		b.box([0, 0.6 * g, 0], [0.42 * g, 0.03 * g, 1.36 * g], WATER);
	});
	pail(b, [-1.25 * g, 0.08, 1.35 * g], WATER);
	pail(b, [-0.9 * g, 0.08, 1.6 * g], part.DARK);
};

/** Dyed ribbons of the pole; none of them claims to be the cloth of a house. */
const RIBBONS: readonly Surface[] = [
	part.HOUSE_CLOTH,
	{ layer: "cloth", color: [0.7, 0.58, 0.33] },
	part.LINEN,
	{ layer: "cloth", color: [0.42, 0.5, 0.3] },
];
const BREAD: Surface = { layer: "plain", color: [0.62, 0.42, 0.22] };
const CLAY: Surface = { layer: "plain", color: [0.52, 0.38, 0.27] };

/** A strip of cloth along points, seen from both sides. */
function ribbon(b: ModelBuilder, line: readonly Vec3[], surface: Surface) {
	const half = 0.1;
	for (let i = 0; i < line.length - 1; i++) {
		const [x0, y0, z0] = line[i] as Vec3;
		const [x1, y1, z1] = line[i + 1] as Vec3;
		const out = Math.atan2(x0, z0);
		const [dx, dz] = [Math.cos(out) * half, -Math.sin(out) * half];
		const corners: Vec3[] = [
			[x1 - dx, y1, z1 - dz],
			[x1 + dx, y1, z1 + dz],
			[x0 + dx, y0, z0 + dz],
			[x0 - dx, y0, z0 - dz],
		];
		const uv = [
			[0, y1],
			[0.2, y1],
			[0.2, y0],
			[0, y0],
		] as const;
		b.polygon(corners, surface, uv);
		b.polygon([...corners].reverse(), surface, [...uv].reverse());
	}
}

/** Pole with wreaths and ribbons, laid tables around it, banners of the house. */
const green: Architect = (b, s, extras) => {
	const k = s / 16;
	const random = createRandom(27);
	b.round([0, -0.6, 0], 8.2, 0.15, 0.09, 8, OAK);
	for (let i = 0; i < 9; i++) {
		const angle = i * 0.7;
		const far = 0.34 + random() * 0.16;
		b.box(
			[Math.sin(angle) * far, 0.06, Math.cos(angle) * far],
			[0.36, 0.34 + random() * 0.14, 0.3],
			RUBBLE,
			{ turn: [0, angle, 0], open: true },
		);
	}
	const leaves = (x: number, y: number, z: number, r: number) => {
		const tone = 0.8 + random() * 0.45;
		const surface: Surface = {
			layer: "earth",
			color: [0.3 * tone, 0.38 * tone, 0.17 * tone],
		};
		const ring = (up: number, wide: number) => ({
			y: y + up * r,
			x,
			z,
			rx: wide * r,
			rz: wide * r,
			surface,
		});
		b.lathe([ring(-0.7, 0.5), ring(0, 1), ring(0.7, 0.5)], 5);
	};
	for (const [y, radius, count, size] of [
		[6, 0.95, 22, 0.21],
		[6.95, 0.5, 13, 0.17],
	] as const) {
		for (let i = 0; i < count; i++) {
			const angle = (i / count) * 2 * Math.PI;
			const far = radius + (random() - 0.5) * 0.14;
			const up = y + (random() - 0.5) * 0.14;
			leaves(Math.sin(angle) * far, up, Math.cos(angle) * far, size);
		}
		for (let i = 0; i < 4; i++) {
			const angle = (i * Math.PI) / 2 + 0.4;
			const [x, z] = [Math.sin(angle) * radius, Math.cos(angle) * radius];
			b.bar([x, y, z], [0, y + 0.55, 0], 0.025, 3, part.LINEN);
		}
	}
	for (const [x, y, z] of [
		[0, 7.75, 0],
		[0.13, 7.55, 0.05],
		[-0.1, 7.55, -0.1],
	] as const) {
		leaves(x, y, z, 0.2);
	}
	// They hang from the lower wreath and swing out in the wind.
	for (let i = 0; i < 8; i++) {
		const angle = (i / 8) * 2 * Math.PI + 0.2;
		const line = Array.from({ length: 7 }, (_, step): Vec3 => {
			const down = step / 6;
			const far =
				0.95 + 0.95 * down ** 1.6 + 0.1 * Math.sin(down * 7 + i) * down;
			const turn = angle + 0.1 * Math.sin(down * 5 + i * 2);
			return [Math.sin(turn) * far, 5.95 - down * 3.7, Math.cos(turn) * far];
		});
		ribbon(b, line, RIBBONS[i % RIBBONS.length] as Surface);
	}

	const laid = (x: number, z: number, turn: number) => {
		b.at(x * k, 0, z * k, turn, () => {
			part.tableAt(b, 2.8);
			for (const at of [-0.95, 0.12, 0.95]) {
				b.round([at, 0.83, 0.14], 0.19, 0.08, 0.06, 7, CLAY);
			}
			b.lathe(
				[
					{ y: 0.84, x: -0.4, z: -0.06, rx: 0.2, rz: 0.13, surface: BREAD },
					{ y: 0.94, x: -0.4, z: -0.06, rx: 0.22, rz: 0.14, surface: BREAD },
					{ y: 1, x: -0.4, z: -0.06, rx: 0.1, rz: 0.06, surface: BREAD },
				],
				8,
			);
			loaf(b, [0.52, 0.83, -0.12], 0.21, 0);
		});
		extras.fires.push([x * k, 0.9, z * k]);
	};
	laid(-4.3, 1.4, 0.35);
	laid(-2.2, 4.8, 0.12);
	laid(3.3, 4, -0.25);
	laid(-3.4, -3.4, 0.12);
	// An awning of striped cloth over the last one.
	b.at(-3.4 * k, 0, -3.4 * k, 0.12, () => {
		const [half, front, back] = [2, 1.25, -1.25];
		for (const side of [-1, 1]) {
			b.bar(
				[side * 1.85, -0.4, front],
				[side * 1.85, 2.5, front],
				0.07,
				5,
				OAK,
			);
			b.bar([side * 1.85, -0.4, back], [side * 1.85, 3, back], 0.07, 5, OAK);
		}
		const stripes = 6;
		const wide = (2 * half) / stripes;
		const slope = Math.atan2(0.5, front - back);
		const depth = Math.hypot(0.5, front - back) + 0.2;
		for (let i = 0; i < stripes; i++) {
			const surface = i % 2 === 0 ? part.HOUSE_CLOTH : part.LINEN;
			const x = -half + (i + 0.5) * wide;
			b.box([x, 2.78, 0], [wide, 0.04, depth], surface, {
				turn: [slope, 0, 0],
			});
			b.box([x, 2.38, front + 0.1], [wide, 0.3, 0.03], surface);
		}
	});

	b.at(4.9 * k, 0, -0.8 * k, 0.5, () => {
		for (const side of [-0.4, 0.4]) {
			b.box([0, 0.16, side], [0.8, 0.36, 0.14], OAK);
		}
		b.bar([0, 0.68, -0.52], [0, 0.68, 0.52], 0.4, 10, PLANKS);
		for (const z of [-0.36, 0.36]) {
			b.bar([0, 0.68, z - 0.04], [0, 0.68, z + 0.04], 0.42, 10, part.IRON);
		}
	});
	part.barrel(b, 5.9 * k, 0.5 * k);
	flagPole(b, 0.6 * k, -0.4, -5.4 * k, 5.4, extras);
	flagPole(b, 5.7 * k, -0.4, -4 * k, 5.4, extras);
};

const ARCHITECTS: Record<StandingKind, Architect> = {
	castle,
	house,
	woodcutter,
	quarry,
	ironMine,
	fisher,
	garden,
	storehouse,
	tavern,
	barracks,
	tower,
	dairy,
	well,
	green,
	...WORK_ARCHITECTS,
	scriptorium,
	camp,
};

/** A fire burns there as long as they stand, also without people at work. */
export const HEARTHS: readonly StandingKind[] = ["house", "castle", "camp"];

/** Tents are only pitched. */
export const hasScaffold = (kind: StandingKind): boolean => kind !== "camp";

/** Kinds whose buildings differ by `variant`. */
export const VARIANTS: Partial<Record<StandingKind, number>> = {
	house: HOUSES.length,
};

export function buildingModel(
	kind: StandingKind,
	size: number,
	variant: number,
): BuildingModel {
	const builder = new ModelBuilder();
	const extras: Extras = {
		flags: [],
		crests: [],
		smoke: [],
		fires: [],
	};
	ARCHITECTS[kind](builder, size * METERS_PER_TILE, extras, variant);
	const mesh = builder.build();
	let height = 0;
	for (let i = 1; i < mesh.positions.length; i += 3) {
		height = Math.max(height, mesh.positions[i] as number);
	}
	return { mesh, height, ...extras };
}
