/**
 * Skeleton and gaits of the horse. It looks to +z, its right side is -x. The hooves lead: in
 * each gait they stand still on the ground while the body goes on, the joints above follow.
 */

import type { Vec3 } from "./model-builder";
import { smoothstep } from "./noise";
import { type BoneTexture, CLIP_FRAMES, type Clip } from "./skeleton";

const LEGS = ["fore-right", "fore-left", "hind-right", "hind-left"] as const;
export type HorseLeg = (typeof LEGS)[number];

/** Joints of a leg from top to bottom: the bones begin there. */
const FORE = {
	upper: [0.135, 1.3, 0.38],
	cannon: [0.14, 0.505, 0.435],
	pastern: [0.14, 0.165, 0.405],
	hoof: [0.14, 0.085, 0.445],
} as const satisfies Record<string, Vec3>;
const HIND = {
	thigh: [0.15, 1.25, -0.52],
	gaskin: [0.165, 0.96, -0.36],
	cannon: [0.145, 0.565, -0.72],
	pastern: [0.145, 0.17, -0.665],
	hoof: [0.145, 0.085, -0.615],
} as const satisfies Record<string, Vec3>;

const isFore = (leg: HorseLeg) => leg.startsWith("fore");
const mirrored = (leg: HorseLeg, [x, y, z]: Vec3): Vec3 =>
	leg.endsWith("right") ? [-x, y, z] : [x, y, z];

const LEG_BONES = LEGS.flatMap((leg) =>
	Object.entries(isFore(leg) ? FORE : HIND)
		// The hoof turns with the pastern.
		.filter(([name]) => name !== "hoof")
		.map(([name, pivot]) => ({
			name: name === "pastern" ? `hoof-${leg}` : `${name}-${leg}`,
			pivot: mirrored(leg, pivot),
		})),
);
export const HORSE_BONES: readonly { name: string; pivot: Vec3 }[] = [
	{ name: "body", pivot: [0, 1.15, 0] },
	{ name: "neck", pivot: [0, 1.36, 0.56] },
	{ name: "head", pivot: [0, 1.94, 1.0] },
	...LEG_BONES,
];

export function horseBone(name: string): number {
	const index = HORSE_BONES.findIndex((bone) => bone.name === name);
	if (index < 0) throw new Error(`Unknown bone "${name}"`);
	return index;
}

/** Middle of the sole in the rest pose. */
export function hoofPoint(leg: HorseLeg): Vec3 {
	const [x, , z] = isFore(leg) ? FORE.hoof : HIND.hoof;
	return mirrored(leg, [x, 0, z]);
}

export const HORSE_CLIPS = {
	stand: 0,
	walk: 1,
	trot: 2,
	canter: 3,
	fight: 4,
	fall: 5,
} as const;
export type HorseClip = keyof typeof HORSE_CLIPS;
export type Gait = "walk" | "trot" | "canter";

interface GaitData {
	/** Metres per cycle. */
	stride: number;
	/** Share of the cycle that a hoof stands on the ground. */
	duty: number;
	/** How high the hooves are lifted, in metres. */
	lift: number;
	/** When each hoof lands, in the order of `LEGS`. */
	lands: readonly [number, number, number, number];
}

export const GAITS: Readonly<Record<Gait, GaitData>> = {
	// Four beats: hind left, fore left, hind right, fore right.
	walk: { stride: 1.65, duty: 0.6, lift: 0.13, lands: [0.75, 0.25, 0.5, 0] },
	// Two beats on the diagonals.
	trot: { stride: 2.4, duty: 0.4, lift: 0.2, lands: [0.5, 0, 0, 0.5] },
	// Three beats and a moment in the air.
	canter: {
		stride: 3.5,
		duty: 0.29,
		lift: 0.27,
		lands: [0.52, 0.27, 0.25, 0],
	},
};

const TURN = 2 * Math.PI;

/** Movement of the trunk; the rider shares it. */
export interface Sway {
	/** Metres upwards. */
	rise: number;
	/** Radians, nose down positive. */
	pitch: number;
}

export function swayOf(clip: HorseClip, t: number): Sway {
	switch (clip) {
		case "walk":
			return {
				rise: -0.035 + 0.012 * Math.cos(2 * TURN * t),
				pitch: 0.012 * Math.sin(2 * TURN * t),
			};
		case "trot":
			// Lowest when a pair of legs carries, highest between two pairs.
			return { rise: -0.03 - 0.035 * Math.cos(2 * TURN * (t - 0.2)), pitch: 0 };
		case "canter":
			// The forehand rises when the hind leg lands and sinks on the leading one.
			return {
				rise: -0.03 - 0.05 * Math.cos(TURN * (t - 0.42)),
				pitch: -0.075 * Math.cos(TURN * (t - 0.05)),
			};
		case "fight":
			return {
				rise: -0.01 + 0.01 * Math.sin(TURN * t),
				pitch: -0.03 * Math.max(0, Math.sin(TURN * t)),
			};
		default:
			return { rise: 0, pitch: 0 };
	}
}

/** Horse clip that belongs to the clip of its rider. */
export const HORSE_OF: Partial<Record<Clip, HorseClip>> = {
	rideStand: "stand",
	rideWalk: "walk",
	rideTrot: "trot",
	rideCanter: "canter",
	rideFight: "fight",
	rideFall: "fall",
};

/** Point beside the middle of the horse: height and depth. */
type Point = readonly [y: number, z: number];

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const plus = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];
const size = ([y, z]: Point) => Math.hypot(y, z);
/** Turn around x as the bones do it: from +y to +z. */
const turn = ([y, z]: Point, angle: number): Point => [
	y * Math.cos(angle) - z * Math.sin(angle),
	y * Math.sin(angle) + z * Math.cos(angle),
];
const direction = ([y, z]: Point) => Math.atan2(z, y);

/** Joint between two bones of fixed length, bent to the front or to the back. */
function bend(top: Point, end: Point, a: number, b: number, front: 1 | -1) {
	const way = minus(end, top);
	const far = size(way);
	if (far >= a + b) {
		// A stretched leg gives the last centimetres.
		return plus(top, [(way[0] * a) / (a + b), (way[1] * a) / (a + b)]);
	}
	const along = (far * far + a * a - b * b) / (2 * far);
	const aside = Math.sqrt(Math.max(0, a * a - along * along)) * front;
	const [uy, uz] = [way[0] / far, way[1] / far];
	// The way leads down, so +z lies on this side of it.
	return [
		top[0] + uy * along + uz * aside,
		top[1] + uz * along - uy * aside,
	] as const satisfies Point;
}

interface Placed {
	/** Angle around x. */
	angle: number;
	at: Point;
}

const flat = ([, y, z]: Vec3): Point => [y, z];

/** Place and turn of the bones of one leg for a sole at `sole`, tilted by `tilt`. */
function placeLeg(
	leg: HorseLeg,
	top: Point,
	sole: Point,
	tilt: number,
	fold: number,
): Placed[] {
	const rest = isFore(leg) ? FORE : HIND;
	const [, , soleZ] = hoofPoint(leg);
	const fetlock = plus(sole, turn(minus(flat(rest.pastern), [0, soleZ]), tilt));
	const between = (a: Point, b: Point, restA: Vec3, restB: Vec3): Placed => ({
		at: a,
		angle: direction(minus(b, a)) - direction(minus(flat(restB), flat(restA))),
	});
	const last: Placed = { at: fetlock, angle: tilt };
	const length = (a: Vec3, b: Vec3) => size(minus(flat(a), flat(b)));
	if (isFore(leg)) {
		const [a, b] = [
			length(FORE.upper, FORE.cannon),
			length(FORE.cannon, FORE.pastern),
		];
		const knee = bend(top, fetlock, a, b, 1);
		return [
			between(top, knee, FORE.upper, FORE.cannon),
			between(knee, fetlock, FORE.cannon, FORE.pastern),
			last,
		];
	}
	// Hock and stifle bend together, so the cannon follows the whole leg.
	const lean =
		direction(minus(fetlock, top)) -
		direction(minus(flat(HIND.pastern), flat(HIND.thigh)));
	const cannon = turn(
		minus(flat(HIND.cannon), flat(HIND.pastern)),
		Math.atan2(Math.sin(lean), Math.cos(lean)) * 0.75 + fold,
	);
	const hock = plus(fetlock, cannon);
	const [a, b] = [
		length(HIND.thigh, HIND.gaskin),
		length(HIND.gaskin, HIND.cannon),
	];
	const stifle = bend(top, hock, a, b, 1);
	return [
		between(top, stifle, HIND.thigh, HIND.gaskin),
		between(stifle, hock, HIND.gaskin, HIND.cannon),
		between(hock, fetlock, HIND.cannon, HIND.pastern),
		last,
	];
}

/** Where a hoof is in its cycle: way from its place at rest, height, tilt and fold. */
function step({ stride, duty, lift }: GaitData, phase: number) {
	const reach = (stride * duty) / 2;
	if (phase < duty) {
		return { z: reach - stride * phase, y: 0, tilt: 0, fold: 0 };
	}
	const u = (phase - duty) / (1 - duty);
	const up = Math.sin(Math.PI * u) ** 0.8;
	return {
		z: -reach + 2 * reach * smoothstep(0, 1, u),
		y: lift * up,
		// The toe leaves last and points down until the hoof lands flat.
		tilt: 1.15 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - 0.6 * u),
		fold: 0.75 * Math.sin(Math.PI * u) * (0.4 + lift * 2),
	};
}

function pose(clip: HorseClip, t: number): Placed[] {
	const { rise, pitch } = swayOf(clip, t);
	const [body, neck, head] = HORSE_BONES;
	if (!body || !neck || !head) throw new Error("no bones");
	const middle = flat(body.pivot);
	/** Moves with the trunk. */
	const carried = (point: Point): Point =>
		plus(turn(minus(point, middle), pitch), [middle[0] + rise, middle[1]]);
	const gait =
		clip === "walk" || clip === "trot" || clip === "canter"
			? GAITS[clip]
			: null;
	const nod =
		clip === "walk"
			? 0.07 * Math.sin(2 * TURN * (t + 0.1))
			: clip === "canter"
				? 0.1 * Math.cos(TURN * (t - 0.4)) + 0.12
				: clip === "fight"
					? -0.1 + 0.12 * Math.sin(TURN * t)
					: clip === "stand"
						? 0.05 + 0.05 * Math.sin(TURN * t)
						: 0;
	const poll = carried(flat(neck.pivot));
	const nape = plus(poll, turn(minus(flat(head.pivot), flat(neck.pivot)), nod));
	const bones: Placed[] = [
		{ at: carried(middle), angle: pitch },
		{ at: poll, angle: nod },
		{ at: nape, angle: nod * 0.4 - (clip === "canter" ? 0.12 : 0) },
	];
	for (const [i, leg] of LEGS.entries()) {
		const rest = isFore(leg) ? FORE.upper : HIND.thigh;
		const [, , soleZ] = hoofPoint(leg);
		const down = clip === "fall" ? smoothstep(0, 0.4, t) : 0;
		// One hind leg rests, and in a fight a forehoof paws the ground.
		const paw =
			clip === "fight" && i === 0 ? Math.max(0, Math.sin(TURN * t)) : 0;
		const now = gait
			? step(gait, (t - (gait.lands[i] as number) + 1) % 1)
			: {
					z: 0.18 * paw + 0.1 * down * (isFore(leg) ? 1 : -1),
					y: 0.22 * paw + (0.2 + 0.1 * (i % 2)) * down,
					tilt: 0.9 * paw + 0.7 * down,
					fold: 0.3 * down,
				};
		// The shoulder blade glides along the ribs and lengthens the step.
		const glide = gait ? now.z * (isFore(leg) ? 0.24 : 0.1) : 0;
		const top = carried(plus(flat(rest), [0, glide]));
		const sole: Point = [now.y, soleZ + now.z];
		bones.push(...placeLeg(leg, top, sole, now.tilt, now.fold));
	}
	return bones;
}

/** RGBA32F as the texture of the men, with a matrix for no bone at the end. */
export function createHorseTexture(): BoneTexture {
	const width = (HORSE_BONES.length + 1) * 4;
	const clips = Object.entries(HORSE_CLIPS) as [HorseClip, number][];
	const height = clips.length * CLIP_FRAMES;
	const data = new Float32Array(width * height * 4);
	for (const [name, clip] of clips) {
		for (let frame = 0; frame < CLIP_FRAMES; frame++) {
			const isFall = name === "fall";
			const t = frame / (isFall ? CLIP_FRAMES - 1 : CLIP_FRAMES);
			// Falling, it rolls over the edge of its left hooves.
			const roll = isFall ? -1.42 * smoothstep(0.1, 0.85, t) : 0;
			const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
			const edge = isFall ? 0.3 : 0;
			const start = (clip * CLIP_FRAMES + frame) * width * 4;
			for (const [index, { at, angle }] of pose(name, t).entries()) {
				const [, y, z] = (HORSE_BONES[index] as { pivot: Vec3 }).pivot;
				const [c, s] = [Math.cos(angle), Math.sin(angle)];
				// Moved point: turned around x at its joint, then rolled around z.
				const shiftY = at[0] - (y * c - z * s);
				const shiftZ = at[1] - (y * s + z * c);
				const m = start + index * 16;
				data.set([cr, sr, 0, 0, -sr * c, cr * c, s, 0], m);
				data.set([sr * s, -cr * s, c, 0], m + 8);
				data.set(
					[edge * (1 - cr) - sr * shiftY, -edge * sr + cr * shiftY, shiftZ, 1],
					m + 12,
				);
			}
			for (let i = 0; i < 4; i++) {
				data[start + HORSE_BONES.length * 16 + i * 5] = 1;
			}
		}
	}
	return { width, height, data };
}
