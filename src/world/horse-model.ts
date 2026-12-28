/**
 * War horse in the cloth of its house, in the levels of detail of the figures. Looks to +z.
 * Proportions as in `docs/design/render-source/figures/fig_horse.mjs`.
 */

import {
	FIGURE_LEVELS,
	type FigureLevel,
	type SkinnedMesh,
} from "./figure-models";
import { HORSE_BONES, horseBone } from "./horse-skeleton";
import { type LoftRing, ModelBuilder, type Surface } from "./model-builder";

const COAT: Surface = { layer: "plain", color: [0.37, 0.22, 0.13] };
const DARK: Surface = { layer: "plain", color: [0.13, 0.1, 0.085] };
const HOOF: Surface = { layer: "plain", color: [0.24, 0.2, 0.16] };
const SOCK: Surface = { layer: "plain", color: [0.72, 0.68, 0.62] };
const LEATHER: Surface = { layer: "plain", color: [0.27, 0.17, 0.1] };
const CLOTH: Surface = { layer: "cloth", house: true };
const TRIM: Surface = { layer: "cloth", color: [0.86, 0.82, 0.7] };

/** Bone, a second one and its share. */
type Hold = readonly [bone: string, second?: string, share?: number];
type HeldRing = LoftRing & { hold: Hold };

class HorseBody {
	readonly solid = new ModelBuilder(false);
	private readonly indices: number[] = [];
	private readonly weights: number[] = [];

	constructor(readonly level: FigureLevel) {}

	get far(): boolean {
		return this.level.name === "far";
	}
	get near(): boolean {
		return this.level.name === "near";
	}

	private hold([bone, second, share = 0]: Hold, count: number): void {
		const none = HORSE_BONES.length;
		const isBlended = second !== undefined && this.level.influences === 2;
		// With one bone only the stronger one counts.
		const main = !isBlended && second && share > 0.5 ? second : bone;
		for (let i = 0; i < count; i++) {
			this.indices.push(
				horseBone(main),
				isBlended ? horseBone(second) : none,
				none,
				none,
			);
			this.weights.push(isBlended ? 1 - share : 1, isBlended ? share : 0, 0, 0);
		}
	}

	rigid(bone: string, build: (solid: ModelBuilder) => void): void {
		const from = this.solid.vertexCount;
		build(this.solid);
		this.hold([bone], this.solid.vertexCount - from);
	}

	tube(rings: readonly HeldRing[], segments: number): void {
		this.solid.loft(rings, segments);
		for (const { hold } of rings) this.hold(hold, segments);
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

/** Ring at height y and depth z. */
function ring(
	hold: Hold,
	[x, y, z]: readonly [number, number, number],
	up: readonly [number, number],
	[rx, top, low]: readonly [number, number, number],
	surface: Surface,
	back?: Surface,
): HeldRing {
	return {
		hold,
		at: [x, y, z],
		up,
		rx,
		top,
		low,
		surface,
		...(back && { back }),
	};
}

function trunk(b: HorseBody): void {
	const across: [number, number] = [1, 0];
	const rings = (
		[
			[-0.87, 1.24, 0.1, 0.13, 0.2],
			[-0.77, 1.2, 0.21, 0.25, 0.28],
			[-0.5, 1.19, 0.29, 0.31, 0.3],
			[-0.1, 1.15, 0.29, 0.31, 0.34],
			[0.32, 1.15, 0.27, 0.34, 0.34],
			[0.56, 1.18, 0.24, 0.31, 0.32],
			[0.75, 1.14, 0.13, 0.18, 0.2],
		] as const
	).map(([z, y, ...size]) => ring(["body"], [0, y, z], across, size, CLOTH));
	b.tube(
		b.far ? rings.filter((_, i) => i % 2 === 0) : rings,
		b.near ? 16 : b.far ? 5 : 10,
	);
	// The cloth hangs down on all sides, with a pale hem.
	b.rigid("body", (solid) => {
		const hang = (y: number, rx: number, rz: number, surface: Surface) => ({
			y,
			x: 0,
			z: -0.04,
			rx,
			rz,
			surface,
		});
		const low = b.far
			? [hang(0.78, 0.35, 0.86, CLOTH)]
			: [
					// The belly closes the cloth from below.
					hang(0.97, 0.2, 0.62, COAT),
					hang(0.8, 0.31, 0.8, COAT),
					hang(0.76, 0.355, 0.87, TRIM),
					hang(0.82, 0.35, 0.865, TRIM),
					hang(0.825, 0.35, 0.865, CLOTH),
					hang(1.02, 0.335, 0.83, CLOTH),
				];
		solid.lathe(
			[...low, hang(1.3, 0.27, 0.72, CLOTH)],
			b.near ? 20 : b.far ? 6 : 10,
		);
	});
	b.tube(
		[
			ring(["body"], [0, 1.4, -0.82], [0, -1], [0.03, 0.03, 0.03], DARK),
			ring(["body"], [0, 1.24, -0.96], [0, -1], [0.055, 0.05, 0.05], DARK),
			ring(["body"], [0, 0.85, -1.02], [0, -1], [0.07, 0.05, 0.06], DARK),
			ring(["body"], [0, 0.48, -0.99], [0, -1], [0.025, 0.02, 0.02], DARK),
		],
		b.near ? 8 : b.far ? 3 : 5,
	);
	if (b.far) return;
	b.rigid("body", (solid) => {
		solid.box([0, 1.49, -0.07], [0.4, 0.07, 0.5], LEATHER, { taper: 0.8 });
		solid.box([0, 1.58, 0.2], [0.24, 0.2, 0.05], LEATHER, {
			turn: [-0.2, 0, 0],
			taper: 0.7,
		});
		solid.box([0, 1.62, -0.34], [0.36, 0.26, 0.05], LEATHER, {
			turn: [0.28, 0, 0],
			taper: 0.75,
		});
	});
}

function headAndNeck(b: HorseBody): void {
	const crest: [number, number] = [0.53, -0.85];
	const segments = b.near ? 12 : b.far ? 4 : 7;
	const neck = [
		ring(["body"], [0, 1.24, 0.42], crest, [0.2, 0.24, 0.24], CLOTH),
		ring(
			["neck", "body", 0.5],
			[0, 1.42, 0.62],
			crest,
			[0.16, 0.2, 0.21],
			CLOTH,
		),
		ring(["neck"], [0, 1.64, 0.79], crest, [0.115, 0.16, 0.16], CLOTH),
		ring(["neck"], [0, 1.65, 0.795], crest, [0.108, 0.155, 0.15], COAT, DARK),
		ring(["neck"], [0, 1.83, 0.9], crest, [0.085, 0.135, 0.12], COAT, DARK),
		ring(
			["neck", "head", 0.5],
			[0, 1.96, 0.985],
			crest,
			[0.066, 0.075, 0.09],
			COAT,
			DARK,
		),
	];
	b.tube(b.far ? neck.filter((_, i) => i !== 1 && i !== 3) : neck, segments);
	const brow: [number, number] = [0.51, 0.86];
	const face = (
		[
			[-0.03, 0.06, 0.045, 0.07],
			[0.1, 0.085, 0.06, 0.115],
			[0.24, 0.07, 0.056, 0.1],
			[0.4, 0.05, 0.05, 0.062],
			[0.53, 0.05, 0.046, 0.056],
			[0.6, 0.032, 0.03, 0.035],
		] as const
	).map(([along, ...size], i) =>
		ring(
			["head"],
			[0, 1.965 - 0.86 * along, 1.045 + 0.51 * along],
			brow,
			size,
			i > 3 ? DARK : COAT,
			b.near && i > 0 && i < 4 ? SOCK : undefined,
		),
	);
	b.tube(b.far ? [0, 1, 3, 5].flatMap((i) => face[i] ?? []) : face, segments);
	b.rigid("head", (solid) => {
		for (const side of [-1, 1]) {
			solid.box([side * 0.045, 2.05, 1.0], [0.045, 0.15, 0.03], COAT, {
				turn: [-0.15, 0, -side * 0.2],
				taper: 0.15,
				open: true,
			});
		}
		if (b.far) return;
		// Bridle across the nose and behind the cheeks.
		for (const [along, width, deep] of [
			[0.37, 0.115, 0.13],
			[0.05, 0.165, 0.18],
		] as const) {
			solid.box(
				[0, 1.965 - 0.86 * along - 0.012, 1.045 + 0.51 * along - 0.02],
				[width, 0.022, deep],
				LEATHER,
				{ turn: [0.53, 0, 0] },
			);
		}
	});
	if (!b.near) return;
	for (const side of [-1, 1]) {
		const thin = [0.006, 0.009, 0.009] as const;
		b.tube(
			[
				ring(["head"], [side * 0.055, 1.55, 1.27], [1, 0], thin, LEATHER),
				ring(["neck"], [side * 0.15, 1.6, 0.8], [1, 0], thin, LEATHER),
				ring(["body"], [side * 0.05, 1.72, 0.3], [1, 0], thin, LEATHER),
			],
			4,
		);
	}
}

function leg(b: HorseBody, end: "fore" | "hind", side: "right" | "left"): void {
	const s = side === "right" ? -1 : 1;
	const at = (name: string) => `${name}-${end}-${side}`;
	const front: [number, number] = [0, 1];
	const isFore = end === "fore";
	const low = isFore || side === "right" ? DARK : SOCK;
	const upper = isFore
		? [
				ring(
					["body", at("upper"), 0.5],
					[0.13 * s, 1.18, 0.4],
					front,
					[0.09, 0.13, 0.13],
					COAT,
				),
				ring(
					[at("upper")],
					[0.135 * s, 0.9, 0.4],
					front,
					[0.07, 0.085, 0.09],
					COAT,
				),
				ring(
					[at("upper"), at("cannon"), 0.5],
					[0.14 * s, 0.51, 0.435],
					front,
					[0.044, 0.05, 0.05],
					DARK,
				),
			]
		: [
				ring(
					["body", at("thigh"), 0.5],
					[0.13 * s, 1.2, -0.52],
					front,
					[0.12, 0.2, 0.2],
					COAT,
				),
				ring(
					[at("thigh"), at("gaskin"), 0.5],
					[0.16 * s, 0.94, -0.45],
					front,
					[0.078, 0.11, 0.12],
					COAT,
				),
				ring(
					[at("gaskin")],
					[0.15 * s, 0.75, -0.58],
					front,
					[0.058, 0.07, 0.07],
					COAT,
				),
				ring(
					[at("gaskin"), at("cannon"), 0.5],
					[0.145 * s, 0.57, -0.715],
					front,
					[0.042, 0.052, 0.06],
					DARK,
				),
			];
	const z = isFore ? 0.42 : -0.695;
	const foot = isFore ? 0.445 : -0.615;
	const x = (isFore ? 0.14 : 0.145) * s;
	const lower = [
		ring([at("cannon")], [x, 0.36, z], front, [0.03, 0.035, 0.036], DARK),
		ring(
			[at("cannon"), at("hoof"), 0.5],
			[x, 0.165, foot - 0.045],
			front,
			[0.036, 0.042, 0.046],
			low,
		),
		ring([at("hoof")], [x, 0.09, foot], front, [0.036, 0.042, 0.044], low),
	];
	const rings = [...upper, ...lower];
	b.tube(
		b.far ? rings.filter((_, i) => i !== 1 && i !== rings.length - 3) : rings,
		b.near ? 9 : b.far ? 3 : 6,
	);
	b.tube(
		[
			ring([at("hoof")], [x, 0.09, foot], front, [0.046, 0.05, 0.048], HOOF),
			ring(
				[at("hoof")],
				[x, 0, foot + 0.02],
				front,
				[0.062, 0.072, 0.058],
				HOOF,
			),
		],
		b.near ? 9 : b.far ? 3 : 5,
	);
}

export function horseModel(name: FigureLevel["name"]): SkinnedMesh {
	const level = FIGURE_LEVELS.find((one) => one.name === name) as FigureLevel;
	const body = new HorseBody(level);
	trunk(body);
	headAndNeck(body);
	for (const end of ["fore", "hind"] as const) {
		for (const side of ["right", "left"] as const) leg(body, end, side);
	}
	return body.build();
}
