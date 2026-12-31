/**
 * Skeleton, clips and the baked bone texture. Figures look to +z, their right side is -x.
 * In the rest pose both arms hang down.
 */

import { type HorseClip, swayOf } from "./horse-skeleton";
import type { Vec3 } from "./model-builder";
import { smoothstep } from "./noise";

export interface Bone {
	name: string;
	/** Index of the parent, -1 for the root. Parents come first. */
	parent: number;
	/** Joint in the rest pose, in metres. */
	pivot: Vec3;
}

const ENTRIES: readonly (readonly [string, string | null, Vec3])[] = [
	["hips", null, [0, 0.95, 0]],
	["chest", "hips", [0, 1.1, 0]],
	["head", "chest", [0, 1.52, 0]],
	["upper-arm-right", "chest", [-0.2, 1.42, 0]],
	["forearm-right", "upper-arm-right", [-0.24, 1.14, 0]],
	["hand-right", "forearm-right", [-0.25, 0.87, 0.02]],
	["upper-arm-left", "chest", [0.2, 1.42, 0]],
	["forearm-left", "upper-arm-left", [0.24, 1.14, 0]],
	["hand-left", "forearm-left", [0.25, 0.87, 0.02]],
	["thigh-right", "hips", [-0.1, 0.93, 0]],
	["shin-right", "thigh-right", [-0.1, 0.5, 0]],
	["foot-right", "shin-right", [-0.1, 0.06, 0]],
	["thigh-left", "hips", [0.1, 0.93, 0]],
	["shin-left", "thigh-left", [0.1, 0.5, 0]],
	["foot-left", "shin-left", [0.1, 0.06, 0]],
];

export const BONES: readonly Bone[] = ENTRIES.map(([name, parent, pivot]) => ({
	name,
	parent: ENTRIES.findIndex((entry) => entry[0] === parent),
	pivot,
}));

export function boneIndex(name: string): number {
	const index = BONES.findIndex((bone) => bone.name === name);
	if (index < 0) throw new Error(`Unknown bone "${name}"`);
	return index;
}

export const CLIP_FRAMES = 24;

/** Row block of each clip in the bone texture. */
export const CLIPS = {
	stand: 0,
	walk: 1,
	work: 2,
	carry: 3,
	carryStand: 4,
	spearStand: 5,
	spearWalk: 6,
	spearFight: 7,
	bowStand: 8,
	bowWalk: 9,
	shoot: 10,
	swordStand: 11,
	swordWalk: 12,
	swordFight: 13,
	fall: 14,
	shieldStand: 15,
	shieldWalk: 16,
	shieldFight: 17,
	axeStand: 18,
	axeWalk: 19,
	axeFight: 20,
	rideStand: 21,
	rideWalk: 22,
	rideTrot: 23,
	rideCanter: 24,
	rideFight: 25,
	rideFall: 26,
	spearSet: 27,
} as const;
export type Clip = keyof typeof CLIPS;

/** Turns in radians around x, y, z of the parent. */
type Pose = Record<string, [number, number, number]> & {
	/** Shift of the hips in metres. */
	shift?: [number, number, number];
};

const TURN = 2 * Math.PI;

/** Arm as forward swing, elbow bend and turn outwards; the item keeps `item` upright. */
function arm(
	pose: Pose,
	side: "right" | "left",
	swing: number,
	bend: number,
	out = 0.08,
	/** Tilt of the held item against the vertical, forwards positive. */
	item = 0,
): void {
	const sign = side === "right" ? -1 : 1;
	pose[`upper-arm-${side}`] = [-swing, 0, sign * out];
	pose[`forearm-${side}`] = [-bend, 0, 0];
	const chest = pose.chest?.[0] ?? 0;
	const hips = pose.hips?.[0] ?? 0;
	pose[`hand-${side}`] = [swing + bend - chest - hips + item, 0, 0];
}

function legs(pose: Pose, phase: number, reach: number): void {
	for (const [side, shift] of [
		["right", 0],
		["left", 0.5],
	] as const) {
		const angle = TURN * (phase + shift);
		const swing = reach * Math.sin(angle);
		const knee = reach * 1.1 * Math.max(0, Math.cos(angle)) + 0.06;
		pose[`thigh-${side}`] = [-swing, 0, 0];
		pose[`shin-${side}`] = [knee, 0, 0];
		pose[`foot-${side}`] = [swing * 0.5 - knee * 0.5, 0, 0];
	}
	pose.shift = [0, -0.03 + 0.03 * Math.cos(2 * TURN * phase), 0];
	pose.hips = [0.04, 0.1 * Math.sin(TURN * phase), 0];
	pose.chest = [0.03, -0.16 * Math.sin(TURN * phase), 0];
}

function braced(pose: Pose): void {
	pose["thigh-right"] = [0.28, 0, -0.1];
	pose["shin-right"] = [0.12, 0, 0];
	pose["foot-right"] = [-0.4, 0, 0];
	pose["thigh-left"] = [-0.42, 0, 0.06];
	pose["shin-left"] = [0.4, 0, 0];
	pose["foot-left"] = [0.02, 0, 0];
	pose.shift = [0, -0.05, 0];
}

/** Shield before the body, edge under the eyes. */
function guard(pose: Pose, lift = 0): void {
	arm(pose, "left", 0.72 + lift, 1.05 - lift * 0.4, -0.18, -0.06);
}

/** Height of the hips above the saddle of a standing horse. */
const SADDLE = 1.64;
const SEAT = -0.1;

/** Legs around the horse, left hand at the reins, the lance as `couch` tells. */
function ride(horse: HorseClip, t: number, couch = 0): Pose {
	const pose: Pose = {};
	const { rise, pitch } = swayOf(horse, t);
	// He sits on the back that rises and tips, and gives way in the hips.
	const [y, z] = [SADDLE - 1.15, SEAT];
	pose.shift = [
		0,
		1.15 + rise + y * Math.cos(pitch) - z * Math.sin(pitch) - 0.95,
		y * Math.sin(pitch) + z * Math.cos(pitch),
	];
	const lean = horse === "canter" ? 0.16 : horse === "trot" ? 0.06 : 0;
	pose.hips = [pitch * 0.5 - 0.04, 0, 0];
	pose.chest = [lean - pitch * 0.5 + 0.1 * couch, -0.2 * couch, 0];
	pose.head = [-lean * 0.7, 0, 0];
	for (const side of ["right", "left"] as const) {
		const sign = side === "right" ? -1 : 1;
		pose[`thigh-${side}`] = [-0.72, 0, sign * 0.72];
		pose[`shin-${side}`] = [0.78, 0, -sign * 0.55];
		pose[`foot-${side}`] = [-0.12, sign * 0.15, 0];
	}
	arm(pose, "left", 0.42, 0.95, 0.02);
	arm(
		pose,
		"right",
		0.12 - 0.35 * couch,
		0.95 + 0.25 * couch,
		0.2,
		0.22 + 1.28 * couch,
	);
	return pose;
}

const POSES: Record<Clip, (t: number) => Pose> = {
	stand(t) {
		const pose: Pose = {};
		pose.chest = [0.015 * Math.sin(TURN * t), 0, 0];
		pose.head = [0, 0.22 * Math.sin(TURN * t), 0];
		arm(pose, "right", 0.05, 0.25);
		arm(pose, "left", 0.02, 0.2);
		return pose;
	},
	walk(t) {
		const pose: Pose = {};
		legs(pose, t, 0.52);
		arm(pose, "right", -0.42 * Math.sin(TURN * t), 0.35);
		arm(pose, "left", 0.42 * Math.sin(TURN * t), 0.35);
		return pose;
	},
	work(t) {
		// Slow lift, quick stroke.
		const lift =
			t < 0.6 ? smoothstep(0, 0.55, t) : 1 - smoothstep(0.6, 0.78, t);
		const pose: Pose = {};
		braced(pose);
		pose.hips = [0.1, 0, 0];
		pose.chest = [0.42 - 0.5 * lift, 0, 0];
		arm(pose, "right", 0.5 + 1.9 * lift, 0.75, -0.18, 1.7 - 2.2 * lift);
		arm(pose, "left", 0.5 + 1.9 * lift, 0.75, -0.3);
		return pose;
	},
	carry(t) {
		const pose: Pose = {};
		legs(pose, t, 0.42);
		pose.chest = [0.12, 0, 0.04];
		arm(pose, "right", 1.9, 1.5, 0.35);
		arm(pose, "left", 0.3 * Math.sin(TURN * t), 0.4);
		return pose;
	},
	carryStand() {
		const pose: Pose = {};
		pose.chest = [0.08, 0, 0.04];
		arm(pose, "right", 1.9, 1.5, 0.35);
		arm(pose, "left", 0.05, 0.3);
		return pose;
	},
	spearStand(t) {
		const pose: Pose = {};
		pose.head = [0, 0.18 * Math.sin(TURN * t), 0];
		arm(pose, "right", 0.25, 1.35, 0.3);
		arm(pose, "left", 0.02, 0.2);
		return pose;
	},
	spearWalk(t) {
		const pose: Pose = {};
		legs(pose, t, 0.5);
		arm(pose, "right", 0.25 + 0.06 * Math.sin(TURN * t), 1.35, 0.25, 0.1);
		arm(pose, "left", 0.4 * Math.sin(TURN * t), 0.35);
		return pose;
	},
	spearFight(t) {
		const thrust = smoothstep(0.35, 0.5, t) - smoothstep(0.6, 0.95, t);
		const pose: Pose = {};
		braced(pose);
		pose.hips = [0.08 + 0.12 * thrust, 0, 0];
		pose.chest = [0.1, -0.5 + 0.45 * thrust, 0];
		arm(pose, "right", -0.35 + 0.95 * thrust, 1.35 - 0.75 * thrust, 0.12, 1.5);
		arm(pose, "left", 0.95 + 0.25 * thrust, 0.75 - 0.35 * thrust, -0.25);
		return pose;
	},
	spearSet(t) {
		// On one knee, the foot of the shaft in the ground, the blade at the height of a chest.
		const pose: Pose = {};
		pose.shift = [0, -0.42, 0];
		pose.chest = [0.16 + 0.015 * Math.sin(TURN * t), -0.1, 0];
		pose.head = [-0.12, 0.08 * Math.sin(TURN * t), 0];
		pose["thigh-left"] = [-1.5, 0, 0.12];
		pose["shin-left"] = [1.5, 0, 0];
		pose["thigh-right"] = [0.05, 0, -0.08];
		pose["shin-right"] = [1.45, 0, 0];
		arm(pose, "right", 0.2, 0.2, 0.1, 1.03);
		arm(pose, "left", 0.85, 0.55, -0.3);
		return pose;
	},
	bowStand(t) {
		const pose: Pose = {};
		pose.head = [0, 0.2 * Math.sin(TURN * t), 0];
		arm(pose, "right", 0.05, 0.25);
		arm(pose, "left", 0.12, 0.5, 0.16, 0.35);
		return pose;
	},
	bowWalk(t) {
		const pose: Pose = {};
		legs(pose, t, 0.52);
		arm(pose, "right", -0.42 * Math.sin(TURN * t), 0.35);
		arm(pose, "left", 0.1 + 0.1 * Math.sin(TURN * t), 0.55, 0.16, 0.5);
		return pose;
	},
	shoot(t) {
		// Draw, hold, loose, reach for the next arrow.
		const draw = smoothstep(0.1, 0.42, t) - smoothstep(0.6, 0.64, t);
		const reach = smoothstep(0.7, 0.85, t) - smoothstep(0.9, 1, t);
		const pose: Pose = {};
		braced(pose);
		pose.chest = [0, -0.75, 0];
		pose.head = [0, 0.7, 0];
		// The chest stands sideways, so the bow arm reaches out to the left of it.
		pose["upper-arm-left"] = [-1.5, 0.72, 0];
		pose["forearm-left"] = [-0.06, 0, 0];
		pose["hand-left"] = [1.56, 0, 0];
		pose["upper-arm-right"] = [-1.45 + 1.2 * reach, 0.5 - 1.2 * draw, -0.1];
		pose["forearm-right"] = [-0.7 - 1.5 * draw, 0, 0];
		return pose;
	},
	swordStand(t) {
		const pose: Pose = {};
		pose.head = [0, 0.18 * Math.sin(TURN * t), 0];
		arm(pose, "right", 0.05, 1.2, 0.14, -0.25);
		arm(pose, "left", 0.25, 1.15, 0.12);
		return pose;
	},
	swordWalk(t) {
		const pose: Pose = {};
		legs(pose, t, 0.48);
		arm(pose, "right", -0.12 * Math.sin(TURN * t), 1.25, 0.14, -0.35);
		arm(pose, "left", 0.3, 1.1, 0.12);
		return pose;
	},
	swordFight(t) {
		const lift = smoothstep(0, 0.35, t) - smoothstep(0.42, 0.56, t);
		const pose: Pose = {};
		braced(pose);
		pose.hips = [0.08, 0, 0];
		pose.chest = [0.16 - 0.2 * lift, 0.25 - 0.6 * lift, 0];
		arm(
			pose,
			"right",
			0.75 + 1.6 * lift,
			0.5 + 0.5 * lift,
			0.15,
			1.35 - 1.9 * lift,
		);
		arm(pose, "left", 0.7, 1, 0.05);
		return pose;
	},
	fall(t) {
		const down = smoothstep(0, 0.55, t);
		const pose: Pose = {};
		pose.shift = [0, -0.8 * down, -0.35 * down];
		pose.hips = [-1.5 * down, 0.3 * down, 0];
		pose["thigh-right"] = [-0.5 * down * (1 - 0.6 * down), 0, -0.12 * down];
		pose["shin-right"] = [0.45 * down, 0, 0];
		pose["thigh-left"] = [-0.15 * down, 0, 0.14 * down];
		pose["shin-left"] = [0.1 * down, 0, 0];
		pose["upper-arm-right"] = [0, 0, -0.95 * down];
		pose["upper-arm-left"] = [0, 0, 0.8 * down];
		pose["forearm-right"] = [-0.3, 0, 0];
		pose["forearm-left"] = [-0.3, 0, 0];
		pose["hand-right"] = [0, 0, -0.6 * down];
		return pose;
	},
	shieldStand(t) {
		const pose: Pose = {};
		pose.chest = [0.06, -0.18, 0];
		pose.head = [0, 0.18 + 0.1 * Math.sin(TURN * t), 0];
		pose["thigh-left"] = [-0.22, 0, 0.04];
		pose["shin-left"] = [0.24, 0, 0];
		pose["thigh-right"] = [0.12, 0, -0.06];
		pose["foot-right"] = [-0.12, 0, 0];
		pose.shift = [0, -0.015, 0];
		guard(pose);
		arm(pose, "right", 0.1, 0.95, 0.16, -0.2);
		return pose;
	},
	shieldWalk(t) {
		const pose: Pose = {};
		legs(pose, t, 0.44);
		pose.chest = [0.1, -0.12 - 0.05 * Math.sin(TURN * t), 0];
		guard(pose, 0.03 * Math.sin(2 * TURN * t));
		arm(pose, "right", -0.1 * Math.sin(TURN * t), 1.05, 0.14, -0.25);
		return pose;
	},
	shieldFight(t) {
		const lift = smoothstep(0, 0.38, t) - smoothstep(0.46, 0.6, t);
		const push = smoothstep(0.55, 0.7, t) - smoothstep(0.78, 1, t);
		const pose: Pose = {};
		braced(pose);
		pose.hips = [0.1, 0, 0];
		pose.chest = [0.16, -0.3 + 0.4 * (1 - lift) * push, 0];
		pose.head = [0, 0.2, 0];
		guard(pose, 0.12 + 0.2 * push);
		arm(
			pose,
			"right",
			0.8 + 1.55 * lift,
			0.55 + 0.5 * lift,
			0.12,
			1.3 - 1.9 * lift,
		);
		return pose;
	},
	axeStand(t) {
		const pose: Pose = {};
		pose.head = [0, 0.2 * Math.sin(TURN * t), 0];
		arm(pose, "right", 0.35, 1.75, 0.1, -0.75);
		arm(pose, "left", 0.02, 0.25);
		return pose;
	},
	axeWalk(t) {
		const pose: Pose = {};
		legs(pose, t, 0.52);
		arm(pose, "right", 0.38 + 0.04 * Math.sin(TURN * t), 1.75, 0.1, -0.75);
		arm(pose, "left", 0.42 * Math.sin(TURN * t), 0.35);
		return pose;
	},
	axeFight(t) {
		const lift = smoothstep(0, 0.42, t) - smoothstep(0.5, 0.64, t);
		const pose: Pose = {};
		braced(pose);
		pose.hips = [0.12, 0, 0];
		pose.chest = [0.3 - 0.36 * lift, 0.3 - 0.5 * lift, 0];
		arm(
			pose,
			"right",
			0.7 + 1.7 * lift,
			0.5 + 0.7 * lift,
			-0.12,
			1.45 - 2.1 * lift,
		);
		arm(pose, "left", 0.75 + 1.5 * lift, 0.7 + 0.5 * lift, -0.42);
		return pose;
	},
	rideStand(t) {
		const pose = ride("stand", t);
		pose.head = [0, 0.2 * Math.sin(TURN * t), 0];
		return pose;
	},
	rideWalk: (t) => ride("walk", t),
	rideTrot: (t) => ride("trot", t),
	rideCanter: (t) => ride("canter", t, 1),
	rideFight(t) {
		const thrust = smoothstep(0.3, 0.46, t) - smoothstep(0.6, 0.95, t);
		const pose = ride("fight", t, 1);
		pose.chest = [0.1 + 0.22 * thrust, -0.45 + 0.5 * thrust, 0];
		arm(
			pose,
			"right",
			-0.3 + 0.95 * thrust,
			1.25 - 0.7 * thrust,
			0.16,
			1.62 + 0.1 * thrust,
		);
		return pose;
	},
	rideFall(t) {
		// Out of the saddle to his right, down beside the horse.
		const down = smoothstep(0, 0.7, t);
		const pose = ride("stand", 0);
		const [, height = 0] = pose.shift ?? [];
		pose.shift = [
			-1.15 * smoothstep(0, 0.6, t),
			height + (-0.8 - height) * down * down,
			SEAT - 0.3 * down,
		];
		pose.hips = [-1.5 * down, 0.4 * down, 0.5 * Math.sin(Math.PI * down)];
		const left = 1 - down;
		for (const side of ["right", "left"] as const) {
			const sign = side === "right" ? -1 : 1;
			pose[`thigh-${side}`] = [-0.72 * left - 0.2 * down, 0, sign * 0.6 * left];
			pose[`shin-${side}`] = [0.78 * left + 0.25 * down, 0, -sign * 0.5 * left];
			pose[`upper-arm-${side}`] = [0, 0, sign * 0.9 * down];
		}
		pose["hand-right"] = [0.2, 0, -0.6 * down];
		// The shield arm goes limp, and the shield comes to lie beside him.
		pose["upper-arm-left"] = [0.2 * down, 0, 0.55 * down];
		pose["forearm-left"] = [-0.95 * left, 0, 0];
		pose["hand-left"] = [1.37 * left, 0, 0];
		return pose;
	},
};

/** RGBA32F, one row per frame, four texels (columns) per matrix. */
export interface BoneTexture {
	width: number;
	height: number;
	data: Float32Array<ArrayBuffer>;
}

/** Row-major 3x3 for turns around z, then x, then y. */
function rotation([ax, ay, az]: readonly [number, number, number]): number[] {
	const [cx, sx] = [Math.cos(ax), Math.sin(ax)];
	const [cy, sy] = [Math.cos(ay), Math.sin(ay)];
	const [cz, sz] = [Math.cos(az), Math.sin(az)];
	return [
		cy * cz + sy * sx * sz,
		-cy * sz + sy * sx * cz,
		sy * cx,
		cx * sz,
		cx * cz,
		-sx,
		-sy * cz + cy * sx * sz,
		sy * sz + cy * sx * cz,
		cy * cx,
	];
}

function multiply(a: readonly number[], b: readonly number[]): number[] {
	const out: number[] = [];
	for (let row = 0; row < 3; row++) {
		for (let column = 0; column < 3; column++) {
			let sum = 0;
			for (let k = 0; k < 3; k++) {
				sum += (a[row * 3 + k] as number) * (b[k * 3 + column] as number);
			}
			out.push(sum);
		}
	}
	return out;
}

function apply(
	m: readonly number[],
	[x, y, z]: Vec3,
): [number, number, number] {
	const row = (r: number): number =>
		(m[r * 3] as number) * x +
		(m[r * 3 + 1] as number) * y +
		(m[r * 3 + 2] as number) * z;
	return [row(0), row(1), row(2)];
}

function writePose(target: Float32Array, offset: number, pose: Pose): void {
	const turns: number[][] = [];
	const joints: [number, number, number][] = [];
	for (const [index, bone] of BONES.entries()) {
		const local = rotation(pose[bone.name] ?? [0, 0, 0]);
		const parent = BONES[bone.parent];
		let turn = local;
		let joint: [number, number, number];
		if (parent) {
			const above = turns[bone.parent] as number[];
			const origin = joints[bone.parent] as [number, number, number];
			const arm = apply(above, [
				bone.pivot[0] - parent.pivot[0],
				bone.pivot[1] - parent.pivot[1],
				bone.pivot[2] - parent.pivot[2],
			]);
			joint = [origin[0] + arm[0], origin[1] + arm[1], origin[2] + arm[2]];
			turn = multiply(above, local);
		} else {
			const [x, y, z] = pose.shift ?? [0, 0, 0];
			joint = [bone.pivot[0] + x, bone.pivot[1] + y, bone.pivot[2] + z];
		}
		turns.push(turn);
		joints.push(joint);
		const rest = apply(turn, bone.pivot);
		const at = offset + index * 16;
		for (let column = 0; column < 3; column++) {
			for (let row = 0; row < 3; row++) {
				target[at + column * 4 + row] = turn[row * 3 + column] as number;
			}
		}
		for (let axis = 0; axis < 3; axis++) {
			target[at + 12 + axis] = (joint[axis] as number) - (rest[axis] as number);
		}
		target[at + 15] = 1;
	}
	// Matrix for unused influences.
	const at = offset + BONES.length * 16;
	for (let i = 0; i < 4; i++) target[at + i * 5] = 1;
}

export function createBoneTexture(): BoneTexture {
	const width = (BONES.length + 1) * 4;
	const clips = Object.entries(CLIPS) as [Clip, number][];
	const height = clips.length * CLIP_FRAMES;
	const data = new Float32Array(width * height * 4);
	for (const [name, clip] of clips) {
		for (let frame = 0; frame < CLIP_FRAMES; frame++) {
			// The fall ends on its last frame, everything else runs in circles.
			const t =
				frame /
				(name === "fall" || name === "rideFall"
					? CLIP_FRAMES - 1
					: CLIP_FRAMES);
			writePose(data, (clip * CLIP_FRAMES + frame) * width * 4, POSES[name](t));
		}
	}
	return { width, height, data };
}

/** One texture below the other; narrow rows end with empty texels. */
export function joinTextures(parts: readonly BoneTexture[]): BoneTexture {
	const width = Math.max(...parts.map((part) => part.width));
	const height = parts.reduce((sum, part) => sum + part.height, 0);
	const data = new Float32Array(width * height * 4);
	let row = 0;
	for (const part of parts) {
		const length = part.width * 4;
		for (let i = 0; i < part.height; i++, row++) {
			const line = part.data.subarray(i * length, (i + 1) * length);
			data.set(line, row * width * 4);
		}
	}
	return { width, height, data };
}

/** Where a point of the rest pose lies in a row of the texture. For tests. */
export function skinPoint(
	{ width, data }: BoneTexture,
	row: number,
	bone: number,
	[x, y, z]: Vec3,
): Vec3 {
	const at = row * width * 4 + bone * 16;
	const axis = (i: number): number =>
		(data[at + i] as number) * x +
		(data[at + 4 + i] as number) * y +
		(data[at + 8 + i] as number) * z +
		(data[at + 12 + i] as number);
	return [axis(0), axis(1), axis(2)];
}
