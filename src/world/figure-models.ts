/** Men on foot in three levels of detail, and the goods that carriers bear. */

import type { Ware } from "../sim/protocol";
import {
	type LatheRing,
	ModelBuilder,
	type ModelMesh,
	type Surface,
	type Vec3,
} from "./model-builder";
import { BONES, boneIndex } from "./skeleton";

export const FIGURE_KINDS = [
	"civilian",
	"spearman",
	"archer",
	"footKnight",
	"sapper",
	"shieldBearer",
	"mountedKnight",
] as const;
export type FigureKind = (typeof FIGURE_KINDS)[number];

export interface FigureLevel {
	name: "near" | "mid" | "far";
	segments: number;
	rings: number;
	/** Bones per vertex. */
	influences: 1 | 2;
	/** Least height of a man on the screen in pixels. */
	pixels: number;
}

export const FIGURE_LEVELS: readonly FigureLevel[] = [
	{
		name: "near",
		segments: 11,
		rings: 7,
		influences: 2,
		pixels: 52,
	},
	{ name: "mid", segments: 7, rings: 4, influences: 2, pixels: 24 },
	{
		name: "far",
		segments: 4,
		rings: 2,
		influences: 1,
		pixels: 0,
	},
];

/** Level for a man of this height, when so many are drawn already in each level. */
export function figureLevelOf(
	pixels: number,
	drawn: ArrayLike<number>,
	limits: ArrayLike<number>,
): number {
	let level = 0;
	while (
		level < FIGURE_LEVELS.length - 1 &&
		(pixels < (FIGURE_LEVELS[level]?.pixels ?? 0) ||
			(drawn[level] as number) >= (limits[level] as number))
	) {
		level++;
	}
	return level;
}

export interface SkinnedMesh extends ModelMesh {
	/** 4 floats per vertex: matrix index in the bone texture. */
	boneIndices: Float32Array<ArrayBuffer>;
	/** 4 floats per vertex, sum 1. */
	boneWeights: Float32Array<ArrayBuffer>;
	influences: 1 | 2;
}

const MAIL: Surface = { layer: "mail", color: [0.92, 0.95, 1] };
const STEEL: Surface = { layer: "plain", color: [0.6, 0.64, 0.68] };
const BLADE: Surface = { layer: "plain", color: [0.78, 0.81, 0.85] };
const SKIN: Surface = { layer: "plain", color: [0.78, 0.6, 0.48] };
const DYED: Surface = { layer: "cloth", house: true };
const DYED_DARK: Surface = {
	layer: "cloth",
	house: true,
	color: [0.7, 0.7, 0.7],
};
const WOOL: Surface = { layer: "cloth", color: [0.5, 0.39, 0.27] };
const HOSE: Surface = { layer: "cloth", color: [0.4, 0.33, 0.26] };
const LINEN: Surface = { layer: "cloth", color: [0.84, 0.78, 0.63] };
const LEATHER: Surface = { layer: "plain", color: [0.33, 0.22, 0.13] };
const BOOT: Surface = { layer: "plain", color: [0.27, 0.19, 0.13] };
const WOOD: Surface = { layer: "oak", color: [1.05, 0.95, 0.85] };
const BRASS: Surface = { layer: "plain", color: [0.75, 0.58, 0.3] };
const APRON: Surface = { layer: "plain", color: [0.47, 0.32, 0.19] };
const SILVER: Surface = { layer: "plain", color: [0.86, 0.84, 0.78] };

interface Outfit {
	tunic: Surface;
	/** Lower edge of the tunic. */
	hem: number;
	sleeve: Surface;
	glove: Surface;
	leg: Surface;
	/** Upper leg, if clothed otherwise. */
	thigh?: Surface;
	head: (b: Body) => void;
	gear: (b: Body) => void;
}

/** Radii and centre of one ring: y, radius across, radius in depth, x, z. */
type RingShape = readonly [
	y: number,
	rx: number,
	rz: number,
	x: number,
	z: number,
];

/** Collects parts and remembers which bone each vertex follows. */
class Body {
	readonly solid = new ModelBuilder(false);
	private readonly indices: number[] = [];
	private readonly weights: number[] = [];

	constructor(readonly level: FigureLevel) {}

	get near(): boolean {
		return this.level.name === "near";
	}
	get far(): boolean {
		return this.level.name === "far";
	}

	private bind(
		from: number,
		weigh: (vertex: number) => readonly [number, number, number],
	): void {
		for (let vertex = from; vertex < this.solid.vertexCount; vertex++) {
			const [bone, second, weight] = weigh(vertex);
			const blended = this.level.influences === 2 && weight > 0;
			this.indices.push(
				bone,
				blended ? second : BONES.length,
				BONES.length,
				BONES.length,
			);
			this.weights.push(blended ? 1 - weight : 1, blended ? weight : 0, 0, 0);
		}
	}

	/** Solid that follows one bone. */
	rigid(bone: string, build: (solid: ModelBuilder) => void): void {
		const from = this.solid.vertexCount;
		build(this.solid);
		const index = boneIndex(bone);
		this.bind(from, () => [index, index, 0]);
	}

	/** Soft body part that bends with the bones at its ends. */
	limb(
		bone: string,
		shapes: readonly RingShape[],
		surfaceAt: (y: number) => Surface,
		ends: {
			low?: string;
			high?: string;
			front?: Surface;
			frontFrom?: number;
		} = {},
	): void {
		const from = this.solid.vertexCount;
		const low = (shapes[0] as RingShape)[0];
		const high = (shapes[shapes.length - 1] as RingShape)[0];
		const count = Math.max(2, Math.min(this.level.rings, this.near ? 9 : 5));
		const rings: LatheRing[] = [];
		for (let j = 0; j < count; j++) {
			const y = low + ((high - low) * j) / (count - 1);
			const above = Math.max(
				1,
				shapes.findIndex((shape) => shape[0] >= y - 1e-6),
			);
			const a = shapes[above - 1] as RingShape;
			const b = shapes[above] as RingShape;
			const t = (y - a[0]) / (b[0] - a[0]);
			const at = (i: 1 | 2 | 3 | 4): number => a[i] + (b[i] - a[i]) * t;
			const front =
				ends.front && y >= (ends.frontFrom ?? low) ? ends.front : undefined;
			rings.push({
				y,
				rx: at(1),
				rz: at(2),
				x: at(3),
				z: at(4),
				surface: surfaceAt(y),
				...(front && { front }),
			});
		}
		this.solid.lathe(rings, this.level.segments);
		const own = boneIndex(bone);
		const { segments } = this.level;
		this.bind(from, (vertex) => {
			const ring = Math.min(
				count - 1,
				Math.max(0, Math.floor((vertex - from - 1) / segments)),
			);
			const u = ring / (count - 1);
			const name = u < 0.5 ? ends.low : ends.high;
			const weight = 0.5 * Math.max(0, 1 - Math.min(u, 1 - u) / 0.34);
			return name ? [own, boneIndex(name), weight] : [own, own, 0];
		});
	}

	build(): SkinnedMesh {
		return {
			...this.solid.build(),
			boneIndices: Float32Array.from(this.indices),
			boneWeights: Float32Array.from(this.weights),
			influences: this.level.influences,
		};
	}
}

function man(b: Body, outfit: Outfit): void {
	const { tunic, sleeve, glove, leg, hem } = outfit;
	b.limb(
		"hips",
		[
			[hem, 0.225, 0.195, 0, 0],
			[0.85, 0.178, 0.145, 0, 0],
			[0.98, 0.158, 0.122, 0, 0],
			[1.06, 0.16, 0.122, 0, 0],
		],
		(y) => (y > 0.96 && y < 1.03 && !b.far ? LEATHER : tunic),
		{ high: "chest" },
	);
	b.limb(
		"chest",
		[
			[1.02, 0.158, 0.122, 0, 0],
			[1.2, 0.178, 0.134, 0, 0],
			[1.36, 0.205, 0.132, 0, 0],
			[1.46, 0.15, 0.105, 0, 0],
		],
		() => tunic,
		{ low: "hips" },
	);
	for (const [side, sign] of [
		["right", -1],
		["left", 1],
	] as const) {
		b.limb(
			`upper-arm-${side}`,
			[
				[1.11, 0.05, 0.052, 0.244 * sign, 0],
				[1.28, 0.06, 0.063, 0.226 * sign, 0],
				[1.43, 0.066, 0.072, 0.196 * sign, 0],
			],
			() => sleeve,
			{ low: `forearm-${side}`, high: "chest" },
		);
		b.limb(
			`forearm-${side}`,
			[
				[0.82, 0.036, 0.046, 0.252 * sign, 0.02],
				[0.94, 0.038, 0.042, 0.25 * sign, 0.012],
				[1.16, 0.05, 0.052, 0.242 * sign, 0],
			],
			(y) => (y < 0.92 ? glove : sleeve),
			{ high: `upper-arm-${side}` },
		);
		b.limb(
			`thigh-${side}`,
			[
				[0.48, 0.06, 0.066, 0.1 * sign, 0],
				[0.72, 0.076, 0.082, 0.1 * sign, 0],
				[0.92, 0.074, 0.078, 0.095 * sign, 0],
			],
			() => outfit.thigh ?? leg,
			{ low: `shin-${side}`, high: "hips" },
		);
		b.limb(
			`shin-${side}`,
			[
				[0.06, 0.045, 0.052, 0.1 * sign, -0.005],
				[0.3, 0.062, 0.07, 0.1 * sign, -0.01],
				[0.52, 0.058, 0.063, 0.1 * sign, 0],
			],
			(y) => (y < 0.33 ? BOOT : leg),
			{ high: `thigh-${side}` },
		);
		b.rigid(`foot-${side}`, (solid) =>
			solid.box([0.1 * sign, 0.045, 0.055], [0.095, 0.09, 0.27], BOOT, {
				taper: 0.75,
				open: b.far,
			}),
		);
	}
	outfit.head(b);
	outfit.gear(b);
}

function face(b: Body, cover: Surface): void {
	b.limb(
		"head",
		[
			[1.47, 0.115, 0.105, 0, 0],
			[1.56, 0.082, 0.096, 0, 0.004],
			[1.65, 0.088, 0.106, 0, 0.004],
			[1.72, 0.078, 0.092, 0, 0],
			[1.765, 0.04, 0.05, 0, -0.004],
		],
		() => cover,
		{ low: "chest", front: SKIN, frontFrom: 1.54 },
	);
}

function spear(b: Body): void {
	b.rigid("hand-right", (solid) => {
		const [x, z] = [-0.26, 0.05];
		if (b.far) {
			solid.box([x, 1.2, z], [0.045, 2.6, 0.045], WOOD, { open: true });
			solid.box([x, 2.6, z], [0.09, 0.3, 0.05], BLADE, {
				taper: 0.1,
				open: true,
			});
			return;
		}
		solid.bar([x, -0.05, z], [x, 2.45, z], 0.02, 5, WOOD);
		solid.box([x, 2.62, z], [0.085, 0.36, 0.022], BLADE, { taper: 0.08 });
		solid.box([x, 2.45, z], [0.05, 0.1, 0.05], STEEL);
	});
}

function shield(b: Body): void {
	b.rigid("hand-left", (solid) => {
		// Heater shape from boards, curved around the arm.
		const parts: readonly (readonly [number, number, number])[] = b.far
			? [
					[1.0, 0.44, 0.42],
					[0.68, 0.34, 0.26],
				]
			: [
					[1.12, 0.46, 0.18],
					[0.95, 0.45, 0.17],
					[0.79, 0.38, 0.16],
					[0.65, 0.26, 0.14],
					[0.54, 0.11, 0.1],
				];
		for (const [y, width, height] of parts) {
			solid.box([0.24, y, 0.13], [width, height, 0.03], DYED, {
				turn: [0, 0.12, 0],
			});
			if (!b.far) {
				solid.box([0.235, y, 0.11], [width + 0.03, height, 0.02], WOOD, {
					turn: [0, 0.12, 0],
				});
			}
		}
		if (!b.far) {
			// Pale charge: readable from above without a texture.
			solid.box([0.245, 0.96, 0.15], [0.09, 0.36, 0.01], SILVER, {
				turn: [0, 0.12, 0],
			});
			solid.box([0.245, 0.98, 0.152], [0.28, 0.08, 0.01], SILVER, {
				turn: [0, 0.12, 0],
			});
		}
	});
}

function pointedHelm(b: Body): void {
	face(b, MAIL);
	b.rigid("head", (solid) => {
		const n = b.far ? 5 : b.level.segments;
		solid.round([0, 1.63, 0], 0.1, 0.108, 0.1, n, STEEL, null);
		solid.round([0, 1.73, 0], 0.17, 0.1, 0, n, STEEL, null);
		if (!b.far) solid.box([0, 1.6, 0.112], [0.025, 0.12, 0.016], STEEL);
	});
}

/** Broad brim, seen first from above. */
function kettleHat(b: Body, brim: number): void {
	b.rigid("head", (solid) => {
		const n = b.far ? 6 : b.level.segments + 1;
		solid.round([0, 1.65, 0], 0.05, brim, 0.12, n, STEEL, null);
		solid.round([0, 1.7, 0], 0.12, 0.118, 0.055, n, STEEL);
	});
}

/** Axe with its edge to the front; the hand holds it near the end. */
function axe(b: Body, length: number, blade: number): void {
	b.rigid("hand-right", (solid) => {
		const [x, z] = [-0.255, 0.05];
		const top = 0.78 + length;
		if (b.far) {
			solid.box([x, 0.78 + length / 2, z], [0.045, length, 0.045], WOOD, {
				open: true,
			});
		} else {
			solid.bar([x, 0.72, z], [x, top, z], 0.019, 5, WOOD);
			solid.box([x, top - 0.07, z - 0.05], [0.035, 0.07, 0.07], STEEL);
		}
		solid.box(
			[x, top - 0.07, z + blade / 2],
			[0.03, blade, blade * 0.9],
			BLADE,
			{ turn: [0, 0, 0], taper: b.far ? 1 : 0.9 },
		);
	});
}

/** Tall shield that covers from the chin to the knee, with a boss of iron. */
function greatShield(b: Body): void {
	b.rigid("hand-left", (solid) => {
		const [x, z] = [0.2, 0.12];
		// Three boards around the arm.
		const boards = b.far
			? ([[0, 0, 0.66]] as const)
			: ([
					[-0.21, -0.035, 0.24],
					[0, 0, 0.24],
					[0.21, -0.035, 0.24],
				] as const);
		for (const [dx, dz, width] of boards) {
			const turn = [0, dx * 1.6, 0] as const;
			solid.box([x + dx, 0.88, z + dz], [width, 1.12, 0.035], DYED, { turn });
			if (b.far) continue;
			for (const y of [0.33, 1.43]) {
				solid.box([x + dx, y, z + dz], [width, 0.05, 0.05], STEEL, { turn });
			}
		}
		if (b.far) {
			solid.box([x, 0.9, z + 0.03], [0.16, 0.16, 0.05], STEEL, { open: true });
			return;
		}
		solid.box([x, 0.9, z + 0.02], [0.07, 0.98, 0.012], SILVER);
		solid.box([x, 0.9, z + 0.045], [0.17, 0.17, 0.06], STEEL, {
			turn: [0, 0, Math.PI / 4],
		});
	});
}

/** Closed helm with a cross of brass and a slit for the eyes. */
function greatHelm(b: Body): void {
	face(b, MAIL);
	b.rigid("head", (solid) => {
		const n = b.far ? 5 : b.level.segments + 1;
		solid.round([0, 1.5, 0.008], 0.17, 0.122, 0.135, n, STEEL, null);
		solid.round([0, 1.67, 0.008], 0.16, 0.135, 0.1, n, STEEL);
		if (b.far) return;
		solid.box([0, 1.673, 0.134], [0.14, 0.016, 0.012], BOOT);
		solid.box([0, 1.61, 0.137], [0.024, 0.2, 0.012], BRASS);
		solid.box([0, 1.695, 0.137], [0.13, 0.016, 0.014], BRASS);
	});
}

const OUTFITS: Record<FigureKind, Outfit> = {
	civilian: {
		tunic: DYED,
		hem: 0.56,
		sleeve: DYED_DARK,
		glove: SKIN,
		leg: HOSE,
		head(b) {
			face(b, WOOL);
			if (b.far) return;
			b.rigid("chest", (solid) =>
				solid.round(
					[0, 1.37, 0],
					0.13,
					0.215,
					0.1,
					b.level.segments,
					WOOL,
					null,
				),
			);
		},
		gear(b) {
			if (!b.near) return;
			b.rigid("hips", (solid) =>
				solid.box([-0.17, 0.88, 0.06], [0.07, 0.13, 0.1], LEATHER),
			);
		},
	},
	spearman: {
		tunic: DYED,
		hem: 0.6,
		sleeve: LINEN,
		glove: SKIN,
		leg: HOSE,
		head(b) {
			face(b, MAIL);
			// Kettle hat with a broad brim.
			b.rigid("head", (solid) => {
				const n = b.far ? 6 : b.level.segments + 1;
				solid.round([0, 1.67, 0], 0.045, 0.185, 0.115, n, STEEL, null);
				solid.round([0, 1.715, 0], 0.1, 0.112, 0.05, n, STEEL);
			});
		},
		gear: spear,
	},
	archer: {
		tunic: DYED,
		hem: 0.62,
		sleeve: DYED_DARK,
		glove: LEATHER,
		leg: HOSE,
		head(b) {
			face(b, { layer: "cloth", color: [0.6, 0.42, 0.24] });
			if (b.far) return;
			b.rigid("chest", (solid) =>
				solid.round(
					[0, 1.37, 0],
					0.13,
					0.215,
					0.1,
					b.level.segments,
					{ layer: "cloth", color: [0.6, 0.42, 0.24] },
					null,
				),
			);
		},
		gear(b) {
			b.rigid("hand-left", (solid) => {
				const x = 0.255;
				const points: Vec3[] = b.far
					? [
							[x, 0.05, -0.12],
							[x, 0.87, 0.14],
							[x, 1.7, -0.12],
						]
					: [
							[x, 0.02, -0.16],
							[x, 0.3, 0.02],
							[x, 0.62, 0.11],
							[x, 0.87, 0.13],
							[x, 1.12, 0.11],
							[x, 1.44, 0.02],
							[x, 1.72, -0.16],
						];
				for (let i = 1; i < points.length; i++) {
					solid.bar(
						points[i - 1] as Vec3,
						points[i] as Vec3,
						b.far ? 0.025 : 0.017,
						b.far ? 3 : 4,
						WOOD,
					);
				}
				if (!b.far) {
					solid.bar(
						points[0] as Vec3,
						points[points.length - 1] as Vec3,
						0.005,
						3,
						LINEN,
					);
				}
			});
			b.rigid("chest", (solid) => {
				solid.box([-0.1, 1.2, -0.18], [0.11, 0.5, 0.09], LEATHER, {
					turn: [0.12, 0, 0.35],
					open: b.far,
				});
				if (!b.far) {
					solid.box([-0.19, 1.47, -0.2], [0.09, 0.14, 0.07], LINEN, {
						turn: [0.12, 0, 0.35],
					});
				}
			});
		},
	},
	footKnight: {
		tunic: DYED,
		hem: 0.48,
		sleeve: MAIL,
		glove: MAIL,
		leg: MAIL,
		head: pointedHelm,
		gear(b) {
			b.rigid("hand-right", (solid) => {
				const [x, z] = [-0.255, 0.05];
				solid.box([x, 1.35, z], [b.far ? 0.07 : 0.05, 0.84, 0.018], BLADE, {
					taper: 0.5,
					open: true,
				});
				solid.box([x, 0.93, z], [0.2, 0.03, 0.03], STEEL);
				if (b.far) return;
				solid.box([x, 0.85, z], [0.03, 0.15, 0.03], LEATHER);
				solid.box([x, 0.76, z], [0.05, 0.045, 0.045], STEEL);
			});
			shield(b);
			if (b.near) {
				b.rigid("hips", (solid) =>
					solid.box([0.2, 0.72, -0.05], [0.045, 0.78, 0.07], LEATHER, {
						turn: [0.25, 0, 0],
					}),
				);
			}
		},
	},
	sapper: {
		tunic: DYED,
		hem: 0.62,
		sleeve: LINEN,
		glove: LEATHER,
		leg: HOSE,
		head(b) {
			face(b, LINEN);
			b.rigid("head", (solid) =>
				solid.round(
					[0, 1.7, -0.005],
					0.09,
					0.105,
					0.05,
					b.far ? 5 : b.level.segments,
					APRON,
				),
			);
		},
		gear(b) {
			axe(b, 0.95, 0.2);
			// Apron of hide, from the chest to the knees.
			b.rigid("chest", (solid) =>
				solid.box([0, 1.2, 0.13], [0.25, 0.32, 0.03], APRON, { open: b.far }),
			);
			b.rigid("hips", (solid) =>
				solid.box([0, 0.79, 0.172], [0.34, 0.56, 0.03], APRON, {
					turn: [-0.1, 0, 0],
					taper: 0.8,
					open: b.far,
				}),
			);
			// Spade across the back.
			b.rigid("chest", (solid) => {
				if (b.far) {
					solid.box([0, 1.2, -0.17], [0.05, 1.1, 0.04], WOOD, {
						turn: [0, 0, 0.6],
						open: true,
					});
				} else {
					solid.bar([-0.3, 0.76, -0.17], [0.27, 1.6, -0.17], 0.017, 5, WOOD);
				}
				solid.box([0.32, 1.67, -0.17], [0.19, 0.28, 0.025], STEEL, {
					turn: [0, 0, -0.6],
					taper: 0.75,
				});
			});
			if (!b.near) return;
			b.rigid("hips", (solid) => {
				solid.box([-0.19, 0.9, 0], [0.08, 0.14, 0.14], LEATHER);
				solid.bar([0.19, 0.72, 0.02], [0.2, 1.0, 0.02], 0.016, 5, WOOD);
				solid.box([0.195, 0.73, 0.02], [0.05, 0.07, 0.14], STEEL);
			});
		},
	},
	shieldBearer: {
		tunic: DYED,
		hem: 0.52,
		sleeve: MAIL,
		glove: LEATHER,
		leg: HOSE,
		head(b) {
			face(b, MAIL);
			kettleHat(b, 0.215);
		},
		gear(b) {
			axe(b, 0.62, 0.17);
			greatShield(b);
		},
	},
	mountedKnight: {
		tunic: DYED,
		hem: 0.74,
		sleeve: MAIL,
		glove: MAIL,
		leg: MAIL,
		thigh: DYED,
		head: greatHelm,
		gear(b) {
			b.rigid("hand-right", (solid) => {
				const [x, z] = [-0.26, 0.05];
				if (b.far) {
					solid.box([x, 1.55, z], [0.05, 3, 0.05], WOOD, { open: true });
				} else {
					solid.bar([x, 0.1, z], [x, 3.05, z], 0.022, 6, WOOD);
					solid.round([x, 1, z], 0.1, 0.075, 0.03, 7, STEEL, null);
				}
				solid.box([x, 3.18, z], [0.075, 0.3, 0.024], BLADE, { taper: 0.08 });
				// Pennon in the color of the house.
				solid.box([x, 2.83, z - 0.24], [0.012, 0.24, 0.44], DYED);
			});
			shield(b);
		},
	},
};

export function figureModel(
	kind: FigureKind,
	level: FigureLevel["name"],
): SkinnedMesh {
	const found = FIGURE_LEVELS.find(({ name }) => name === level) as FigureLevel;
	const body = new Body(found);
	man(body, OUTFITS[kind]);
	return body.build();
}

/** Bundle of stalks that lies along the way of its carrier. */
function sheafOn(b: ModelBuilder, [x, y, z]: Vec3, surface: Surface): void {
	b.bar([x, y, z - 0.55], [x, y, z + 0.55], 0.13, 7, surface);
	b.bar([x, y, z + 0.4], [x, y, z + 0.62], 0.19, 7, surface);
	b.bar([x, y, z - 0.03], [x, y, z + 0.03], 0.15, 7, WOOD);
}

function sackOn(b: ModelBuilder, at: Vec3, color: Vec3): void {
	b.box(
		at,
		[0.34, 0.26, 0.62],
		{ layer: "cloth", color },
		{
			taper: 0.8,
			turn: [0, 0.12, 0],
		},
	);
}

/** Goods on the right shoulder of a carrier, in the frame of the figure. */
export function loadModel(good: Ware): ModelMesh {
	const b = new ModelBuilder(false);
	const [x, y, z] = [-0.2, 1.58, -0.02];
	const builders: Record<Ware, () => void> = {
		wood() {
			for (const [dx, dy] of [
				[0, 0],
				[0.16, 0.02],
				[0.08, 0.14],
			] as const) {
				b.bar(
					[x - 0.06 + dx, y + dy, -0.75],
					[x - 0.06 + dx, y + dy + 0.08, 0.75],
					0.075,
					6,
					WOOD,
				);
			}
		},
		stone() {
			b.box(
				[x, y + 0.1, z],
				[0.42, 0.3, 0.5],
				{ layer: "plain", color: [0.78, 0.73, 0.63] },
				{ turn: [0.1, 0.2, 0] },
			);
		},
		iron() {
			for (const [dx, dy] of [
				[-0.05, 0],
				[0.06, 0],
				[0, 0.09],
			] as const) {
				b.box([x + dx, y + dy, z], [0.09, 0.08, 1], {
					layer: "plain",
					color: [0.33, 0.34, 0.36],
				});
			}
		},
		food() {
			b.round(
				[x, y - 0.04, z],
				0.26,
				0.2,
				0.27,
				9,
				{ layer: "thatch" },
				{ layer: "earth", color: [0.72, 0.6, 0.3] },
			);
			b.box(
				[x, y + 0.24, z],
				[0.3, 0.12, 0.3],
				{ layer: "earth", color: [0.5, 0.56, 0.24] },
				{ taper: 0.5 },
			);
		},
		coins() {
			b.box([x, y + 0.1, z], [0.3, 0.24, 0.42], { layer: "planks" });
			b.box([x, y + 0.24, z], [0.32, 0.05, 0.44], {
				layer: "plain",
				color: [0.72, 0.55, 0.24],
			});
		},
		grain() {
			sheafOn(b, [x, y + 0.1, 0], {
				layer: "thatch",
				color: [1.2, 1.04, 0.62],
			});
		},
		flour() {
			sackOn(b, [x, y + 0.12, z], [0.86, 0.83, 0.76]);
			b.box([x, y + 0.13, z], [0.35, 0.04, 0.2], WOOD);
		},
		flax() {
			sheafOn(b, [x, y + 0.08, 0], {
				layer: "thatch",
				color: [0.86, 0.94, 0.7],
			});
			b.bar([x, y + 0.08, -0.05], [x, y + 0.08, 0.07], 0.14, 7, {
				layer: "cloth",
				color: [0.3, 0.4, 0.62],
			});
		},
		cloth() {
			for (const [dx, dy, color] of [
				[-0.1, 0, [0.5, 0.19, 0.15]],
				[0.11, 0, [0.24, 0.33, 0.47]],
				[0, 0.16, [0.66, 0.5, 0.24]],
			] as const) {
				const dye: Surface = { layer: "cloth", color };
				b.bar(
					[x + dx, y + 0.06 + dy, -0.45],
					[x + dx, y + 0.06 + dy, 0.45],
					0.1,
					7,
					dye,
				);
			}
		},
		tools() {
			for (const [dx, tilt] of [
				[-0.08, 0.06],
				[0.08, -0.04],
			] as const) {
				b.bar(
					[x + dx, y + 0.04, -0.6],
					[x + dx + tilt, y + 0.08, 0.6],
					0.03,
					5,
					WOOD,
				);
				b.box([x + dx + tilt, y + 0.08, 0.58], [0.34, 0.07, 0.12], STEEL);
			}
		},
		arms() {
			for (const dx of [-0.1, 0, 0.1]) {
				b.bar([x + dx, y + 0.04, -1], [x + dx, y + 0.06, 0.95], 0.02, 5, WOOD);
				b.box([x + dx, y + 0.06, 1.05], [0.07, 0.03, 0.26], STEEL);
			}
			b.round([x, y + 0.1, z - 0.1], 0.06, 0.26, 0.22, 10, STEEL);
		},
		bread() {
			b.round([x, y - 0.02, z], 0.16, 0.2, 0.27, 9, { layer: "thatch" });
			for (const [dx, dz] of [
				[-0.1, 0.08],
				[0.1, 0.06],
				[0, -0.12],
			] as const) {
				b.box(
					[x + dx, y + 0.19, z + dz],
					[0.18, 0.12, 0.24],
					{ layer: "plain", color: [0.66, 0.44, 0.22] },
					{ taper: 0.6 },
				);
			}
		},
	};
	builders[good]();
	return b.build();
}
