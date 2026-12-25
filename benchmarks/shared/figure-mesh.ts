/**
 * Foot soldier with kettle hat, tunic and shield as 15 closed parts: research document,
 * section 6.1. Proportions follow the WorldFigures sheet of the design system. Every part is
 * a deformed sphere: two poles and a stack of elliptical rings in between.
 */

import { type ColorSpace, convertColor } from "./color";
import { computeNormals, type SkinnedMesh } from "./mesh";
import { boneIndex, IDENTITY_MATRIX_INDEX, type Vec3 } from "./skeleton";

export type FigureLevelName = "near" | "mid" | "far";

export interface FigureLevel {
	name: FigureLevelName;
	segments: number;
	layers: number;
	influences: 1 | 2;
	/** Most figures shown in this level at once. */
	limit: number;
}

export const FIGURE_LEVELS: readonly FigureLevel[] = [
	{ name: "near", segments: 20, layers: 11, influences: 2, limit: 40 },
	{ name: "mid", segments: 10, layers: 6, influences: 2, limit: 160 },
	{
		name: "far",
		segments: 5,
		layers: 3,
		influences: 1,
		limit: Number.POSITIVE_INFINITY,
	},
];

/** Sphere around a figure in any pose, centred above its origin. */
export const FIGURE_BOUNDS = { centerY: 0.9, radius: 1.1 } as const;

const STEEL = "#7f8a90";
const MAIL = "#6d767b";
const SKIN = "#c39a7c";
const TUNIC = "#7d746c";
const TUNIC_HEM = "#635b54";
const LEATHER = "#4f3722";
const HOSE = "#57493c";
const BOOT = "#463325";
const SHIELD_FIELD = "#b8b0a2";
const WOOD = "#80603f";

interface Ring {
	/** Position in the stack, 0 for the first ring and 1 for the last. */
	u: number;
	center: Vec3;
	radii: readonly [across: number, depth: number];
	color: string;
	/** Color of the side that faces forwards, if different. */
	front?: string;
}

interface Part {
	name: string;
	/** Direction from the first to the last pole. */
	axis: "up" | "forward";
	first: Vec3;
	last: Vec3;
	rings: readonly Ring[];
	bone: string;
	/** Bones the ends bend with. */
	firstBone?: string;
	lastBone?: string;
	/** Bends the sides of the part backwards, in metres. */
	curve?: number;
	/** The hem follows both thighs. */
	skirt?: boolean;
}

const ring = (
	u: number,
	center: Vec3,
	radii: readonly [number, number],
	color: string,
	front?: string,
): Ring =>
	front ? { u, center, radii, color, front } : { u, center, radii, color };

const flip = ([x, y, z]: Vec3): Vec3 => [-x, y, z];

/** Copies a part from the right to the left side. */
function mirrored(part: Part): Part {
	const left = (name: string): string => name.replace("-right", "-left");
	return {
		...part,
		name: left(part.name),
		bone: left(part.bone),
		first: flip(part.first),
		last: flip(part.last),
		rings: part.rings.map((r) => ({ ...r, center: flip(r.center) })),
		...(part.firstBone && { firstBone: left(part.firstBone) }),
		...(part.lastBone && { lastBone: left(part.lastBone) }),
	};
}

const UPPER_ARM: Part = {
	name: "upper-arm-right",
	axis: "up",
	first: [0.248, 1.09, 0.022],
	last: [0.17, 1.465, 0],
	bone: "upper-arm-right",
	firstBone: "forearm-right",
	lastBone: "clavicle-right",
	rings: [
		ring(0, [0.246, 1.12, 0.02], [0.045, 0.047], TUNIC),
		ring(0.5, [0.226, 1.28, 0.008], [0.054, 0.057], TUNIC),
		ring(0.8, [0.2, 1.39, 0], [0.06, 0.068], TUNIC),
		ring(1, [0.18, 1.45, 0], [0.036, 0.045], TUNIC),
	],
};

const THIGH: Part = {
	name: "thigh-right",
	axis: "up",
	first: [0.1, 0.45, 0],
	last: [0.095, 0.95, 0],
	bone: "thigh-right",
	firstBone: "shin-right",
	lastBone: "hips",
	rings: [
		ring(0, [0.1, 0.49, 0], [0.055, 0.06], HOSE),
		ring(0.5, [0.1, 0.72, 0], [0.07, 0.076], HOSE),
		ring(1, [0.095, 0.9, 0], [0.066, 0.07], HOSE),
	],
};

const SHIN: Part = {
	name: "shin-right",
	axis: "up",
	first: [0.1, 0.05, 0],
	last: [0.1, 0.54, 0],
	bone: "shin-right",
	firstBone: "foot-right",
	lastBone: "thigh-right",
	rings: [
		ring(0, [0.1, 0.08, 0.005], [0.043, 0.048], BOOT),
		ring(0.5, [0.1, 0.28, 0.01], [0.058, 0.066], BOOT),
		ring(0.6, [0.1, 0.32, 0.01], [0.06, 0.068], BOOT),
		ring(0.67, [0.1, 0.35, 0.008], [0.051, 0.058], HOSE),
		ring(1, [0.1, 0.5, 0], [0.054, 0.058], HOSE),
	],
};

const FOOT: Part = {
	name: "foot-right",
	axis: "forward",
	first: [0.1, 0.045, 0.085],
	last: [0.1, 0.02, -0.19],
	bone: "foot-right",
	firstBone: "shin-right",
	lastBone: "toe-right",
	rings: [
		ring(0, [0.1, 0.045, 0.065], [0.038, 0.045], BOOT),
		ring(0.5, [0.1, 0.045, -0.04], [0.046, 0.045], BOOT),
		ring(1, [0.1, 0.024, -0.155], [0.034, 0.024], BOOT),
	],
};

export const FIGURE_PARTS: readonly Part[] = [
	{
		name: "pelvis",
		axis: "up",
		first: [0, 0.64, 0],
		last: [0, 1.08, 0],
		bone: "hips",
		skirt: true,
		rings: [
			ring(0, [0, 0.57, 0], [0.215, 0.18], TUNIC_HEM),
			ring(0.15, [0, 0.63, 0], [0.21, 0.175], TUNIC),
			ring(0.6, [0, 0.85, 0], [0.178, 0.142], TUNIC),
			ring(0.8, [0, 0.98, 0], [0.156, 0.12], TUNIC),
			ring(0.88, [0, 1.0, 0], [0.162, 0.127], LEATHER),
			ring(0.94, [0, 1.03, 0], [0.16, 0.125], TUNIC),
			ring(1, [0, 1.045, 0], [0.152, 0.118], TUNIC),
		],
	},
	{
		name: "torso",
		axis: "up",
		first: [0, 0.99, 0],
		last: [0, 1.53, 0],
		bone: "chest",
		firstBone: "spine",
		lastBone: "neck",
		rings: [
			ring(0, [0, 1.03, 0], [0.15, 0.115], TUNIC),
			ring(0.35, [0, 1.19, 0], [0.172, 0.13], TUNIC),
			ring(0.7, [0, 1.36, 0], [0.205, 0.13], TUNIC),
			ring(0.85, [0, 1.43, 0], [0.185, 0.12], MAIL),
			ring(1, [0, 1.475, 0], [0.12, 0.095], MAIL),
		],
	},
	{
		name: "head",
		axis: "up",
		first: [0, 1.47, 0],
		last: [0, 1.755, 0],
		bone: "head",
		firstBone: "neck",
		rings: [
			ring(0, [0, 1.485, 0], [0.108, 0.1], MAIL),
			ring(0.25, [0, 1.565, -0.004], [0.076, 0.092], MAIL, SKIN),
			ring(0.6, [0, 1.635, -0.004], [0.081, 0.102], MAIL, SKIN),
			ring(1, [0, 1.71, 0], [0.076, 0.096], MAIL),
		],
	},
	UPPER_ARM,
	{
		name: "forearm-right",
		axis: "up",
		first: [0.262, 0.8, -0.065],
		last: [0.244, 1.18, 0.02],
		bone: "forearm-right",
		firstBone: "hand-right",
		lastBone: "upper-arm-right",
		rings: [
			ring(0, [0.262, 0.825, -0.06], [0.026, 0.036], LEATHER),
			ring(0.25, [0.26, 0.9, -0.042], [0.034, 0.042], LEATHER),
			ring(0.34, [0.258, 0.93, -0.036], [0.04, 0.043], TUNIC),
			ring(1, [0.246, 1.14, 0.018], [0.047, 0.049], TUNIC),
		],
	},
	mirrored(UPPER_ARM),
	{
		name: "forearm-left",
		axis: "forward",
		first: [-0.246, 1.145, 0.07],
		last: [-0.205, 1.055, -0.235],
		bone: "forearm-left",
		firstBone: "upper-arm-left",
		lastBone: "hand-left",
		rings: [
			ring(0, [-0.245, 1.14, 0.045], [0.046, 0.046], TUNIC),
			ring(0.7, [-0.22, 1.085, -0.13], [0.039, 0.039], TUNIC),
			ring(0.78, [-0.215, 1.075, -0.15], [0.034, 0.036], LEATHER),
			ring(1, [-0.208, 1.06, -0.21], [0.034, 0.038], LEATHER),
		],
	},
	THIGH,
	SHIN,
	mirrored(THIGH),
	mirrored(SHIN),
	FOOT,
	mirrored(FOOT),
	{
		name: "hat",
		axis: "up",
		first: [0, 1.7, 0],
		last: [0, 1.79, 0],
		bone: "helmet",
		rings: [
			ring(0, [0, 1.655, 0], [0.178, 0.19], STEEL),
			ring(0.12, [0, 1.664, 0], [0.176, 0.188], STEEL),
			ring(0.34, [0, 1.694, 0], [0.108, 0.124], STEEL),
			ring(0.75, [0, 1.748, 0], [0.093, 0.108], STEEL),
			ring(1, [0, 1.775, 0], [0.056, 0.066], STEEL),
		],
	},
	{
		name: "shield",
		axis: "up",
		first: [-0.17, 0.66, -0.262],
		last: [-0.17, 1.335, -0.262],
		bone: "shield",
		curve: 0.05,
		rings: [
			ring(0, [-0.17, 0.72, -0.262], [0.075, 0.014], WOOD, SHIELD_FIELD),
			ring(0.3, [-0.17, 0.9, -0.262], [0.165, 0.016], WOOD, SHIELD_FIELD),
			ring(0.65, [-0.17, 1.11, -0.262], [0.215, 0.018], WOOD, SHIELD_FIELD),
			ring(1, [-0.17, 1.325, -0.262], [0.22, 0.018], WOOD, SHIELD_FIELD),
		],
	},
];

/** Ring at stack position `u`, interpolated between the authored rings. */
function sampleRing(rings: readonly Ring[], u: number): Ring {
	const above = Math.max(
		1,
		rings.findIndex((r) => r.u >= u - 1e-9),
	);
	const a = rings[above - 1] as Ring;
	const b = rings[above] as Ring;
	const t = (u - a.u) / (b.u - a.u);
	const mix = (from: number, to: number): number => from + (to - from) * t;
	const nearest = t < 0.5 ? a : b;
	return ring(
		u,
		[
			mix(a.center[0], b.center[0]),
			mix(a.center[1], b.center[1]),
			mix(a.center[2], b.center[2]),
		],
		[mix(a.radii[0], b.radii[0]), mix(a.radii[1], b.radii[1])],
		nearest.color,
		nearest.front,
	);
}

/** Second bone and its weight (at most 0.5) for a vertex. */
function secondInfluence(
	part: Part,
	u: number,
	x: number,
): [bone: string | undefined, weight: number] {
	if (part.skirt) {
		const hem = Math.min(1, (1 - u) * 1.8);
		const side = Math.min(1, Math.abs(x) / 0.06);
		return [x > 0 ? "thigh-right" : "thigh-left", 0.5 * hem * side];
	}
	const toEnd = Math.min(u, 1 - u) / 0.35;
	return [
		u < 0.5 ? part.firstBone : part.lastBone,
		0.5 * Math.max(0, 1 - toEnd),
	];
}

export function createFigureMesh(
	name: FigureLevelName,
	space: ColorSpace,
): SkinnedMesh {
	const level = FIGURE_LEVELS.find((entry) => entry.name === name);
	if (!level) throw new Error(`Unknown figure level "${name}"`);
	const { segments, layers, influences } = level;
	const positions: number[] = [];
	const colors: number[] = [];
	const indices: number[] = [];
	const boneIndices: number[] = [];
	const boneWeights: number[] = [];

	const addVertex = (part: Part, point: Vec3, u: number, color: string) => {
		positions.push(...point);
		colors.push(...convertColor(color, space), 1);
		const [second, weight] = secondInfluence(part, u, point[0]);
		const blended = influences === 2 && second !== undefined && weight > 0;
		boneIndices.push(
			boneIndex(part.bone),
			blended ? boneIndex(second) : IDENTITY_MATRIX_INDEX,
			IDENTITY_MATRIX_INDEX,
			IDENTITY_MATRIX_INDEX,
		);
		boneWeights.push(blended ? 1 - weight : 1, blended ? weight : 0, 0, 0);
	};

	for (const part of FIGURE_PARTS) {
		const base = positions.length / 3;
		const ringCount = layers - 1;
		const firstRing = part.rings[0] as Ring;
		const lastRing = part.rings[part.rings.length - 1] as Ring;
		addVertex(part, part.first, 0, firstRing.color);
		for (let j = 0; j < ringCount; j++) {
			const u = j / (ringCount - 1);
			const { center, radii, color, front } = sampleRing(part.rings, u);
			for (let i = 0; i < segments; i++) {
				// Starts at the front for upright parts and at the bottom for lying ones.
				const angle = (2 * Math.PI * i) / segments - Math.PI / 2;
				const across = Math.cos(angle);
				const depth = Math.sin(angle);
				const x = center[0] + radii[0] * across;
				const point: Vec3 =
					part.axis === "up"
						? [
								x,
								center[1],
								center[2] +
									radii[1] * depth +
									(part.curve ?? 0) * across * across * (radii[0] / 0.22),
							]
						: [x, center[1] + radii[1] * depth, center[2]];
				addVertex(part, point, u, front && depth < -0.3 ? front : color);
			}
		}
		addVertex(part, part.last, 1, lastRing.color);

		const at = (j: number, i: number): number =>
			base + 1 + j * segments + (i % segments);
		const top = base + 1 + ringCount * segments;
		for (let i = 0; i < segments; i++) {
			indices.push(base, at(0, i), at(0, i + 1));
			for (let j = 0; j < ringCount - 1; j++) {
				indices.push(at(j, i), at(j + 1, i), at(j, i + 1));
				indices.push(at(j, i + 1), at(j + 1, i), at(j + 1, i + 1));
			}
			indices.push(top, at(ringCount - 1, i + 1), at(ringCount - 1, i));
		}
	}

	const positionArray = Float32Array.from(positions);
	const indexArray = Uint16Array.from(indices);
	return {
		positions: positionArray,
		normals: computeNormals(positionArray, indexArray),
		colors: Float32Array.from(colors),
		indices: indexArray,
		boneIndices: Float32Array.from(boneIndices),
		boneWeights: Float32Array.from(boneWeights),
		influences,
	};
}
