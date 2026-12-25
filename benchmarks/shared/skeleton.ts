/**
 * Skeleton, walk clips and baked bone texture: research document, sections 6.1 and 8.3.
 * All bones only turn around the x axis. Figures face -z.
 */

export type Vec3 = readonly [x: number, y: number, z: number];

export interface Bone {
	name: string;
	/** Index of the parent, -1 for the root. Parents come first. */
	parent: number;
	/** Joint position in the rest pose, in metres. */
	pivot: Vec3;
}

export const ANIMATION = {
	clips: 6,
	framesPerClip: 24,
	clipFps: 24,
	/** Rendered images per second of animation time, never real time. */
	imageFps: 60,
	/** Hip swing per clip in degrees. */
	amplitudes: [0, 10, 20, 30, 40, 45],
} as const;

type Entry = [name: string, parent: string | null, pivot: Vec3];

const ENTRIES: Entry[] = [
	["hips", null, [0, 0.95, 0]],
	["belt", "hips", [0, 1.02, 0]],
	["spine", "hips", [0, 1.06, 0]],
	["chest", "spine", [0, 1.28, 0]],
	["neck", "chest", [0, 1.48, 0]],
	["head", "neck", [0, 1.545, 0]],
	["helmet", "head", [0, 1.67, 0]],
	["thigh-right", "hips", [0.1, 0.95, 0]],
	["shin-right", "thigh-right", [0.1, 0.5, 0]],
	["foot-right", "shin-right", [0.1, 0.05, 0]],
	["toe-right", "foot-right", [0.1, 0.03, -0.12]],
	["thigh-left", "hips", [-0.1, 0.95, 0]],
	["shin-left", "thigh-left", [-0.1, 0.5, 0]],
	["foot-left", "shin-left", [-0.1, 0.05, 0]],
	["toe-left", "foot-left", [-0.1, 0.03, -0.12]],
	["clavicle-right", "chest", [0.06, 1.43, 0]],
	["upper-arm-right", "clavicle-right", [0.2, 1.41, 0]],
	["forearm-right", "upper-arm-right", [0.245, 1.14, 0.02]],
	["hand-right", "forearm-right", [0.26, 0.9, -0.04]],
	["clavicle-left", "chest", [-0.06, 1.43, 0]],
	["upper-arm-left", "clavicle-left", [-0.2, 1.41, 0]],
	["forearm-left", "upper-arm-left", [-0.245, 1.14, 0.02]],
	["hand-left", "forearm-left", [-0.21, 1.06, -0.2]],
	["shield", "hand-left", [-0.21, 1.06, -0.24]],
];

export const BONES: readonly Bone[] = ENTRIES.map(([name, parent, pivot]) => ({
	name,
	parent: ENTRIES.findIndex((entry) => entry[0] === parent),
	pivot,
}));

export const BONE_COUNT = BONES.length;
/** Matrix behind the bones, for unused influences. */
export const IDENTITY_MATRIX_INDEX = BONE_COUNT;

export function boneIndex(name: string): number {
	const index = BONES.findIndex((bone) => bone.name === name);
	if (index < 0) throw new Error(`Unknown bone "${name}"`);
	return index;
}

/** RGBA32F, nearest filtering, one row per clip frame, four texels (columns) per matrix. */
export interface BoneTexture {
	width: number;
	height: number;
	data: Float32Array<ArrayBuffer>;
}

/** Column-major matrix that turns by `angle` around x and moves `pivot` to `position`. */
export function writeSkinMatrix(
	target: Float32Array,
	offset: number,
	angle: number,
	pivot: Vec3,
	position: Vec3,
): void {
	const c = Math.cos(angle);
	const s = Math.sin(angle);
	target.fill(0, offset, offset + 16);
	target[offset] = 1;
	target[offset + 5] = c;
	target[offset + 6] = s;
	target[offset + 9] = -s;
	target[offset + 10] = c;
	target[offset + 12] = position[0] - pivot[0];
	target[offset + 13] = position[1] - (c * pivot[1] - s * pivot[2]);
	target[offset + 14] = position[2] - (s * pivot[1] + c * pivot[2]);
	target[offset + 15] = 1;
}

/** Local joint angles in radians. Everything that is not listed stays at rest. */
function jointAngles(clip: number, frame: number): Map<string, number> {
	const amplitude = ((ANIMATION.amplitudes[clip] as number) * Math.PI) / 180;
	const swing = (shift: number): [upper: number, bend: number] => {
		const phase = (2 * Math.PI * (frame + shift)) / ANIMATION.framesPerClip;
		return [
			amplitude * Math.sin(phase),
			0.5 * amplitude * (1 - Math.cos(phase)),
		];
	};
	const half = ANIMATION.framesPerClip / 2;
	const [hipRight, kneeRight] = swing(0);
	const [hipLeft, kneeLeft] = swing(half);
	// Each arm runs half a cycle behind the leg on its side. Elbows bend forwards.
	const [shoulderRight, elbowRight] = swing(half);
	const [shoulderLeft, elbowLeft] = swing(0);
	return new Map([
		["thigh-right", hipRight],
		["shin-right", -kneeRight],
		["thigh-left", hipLeft],
		["shin-left", -kneeLeft],
		["upper-arm-right", shoulderRight],
		["forearm-right", elbowRight],
		["upper-arm-left", shoulderLeft],
		["forearm-left", elbowLeft],
		// The arm carries the shield, but the shield stays upright.
		["shield", -(shoulderLeft + elbowLeft)],
	]);
}

function writePose(target: Float32Array, rowStart: number, pose: number): void {
	const clip = Math.floor(pose / ANIMATION.framesPerClip);
	const local = jointAngles(clip, pose % ANIMATION.framesPerClip);
	const angles: number[] = [];
	const positions: Vec3[] = [];
	for (const [index, bone] of BONES.entries()) {
		const parent = BONES[bone.parent];
		let angle = local.get(bone.name) ?? 0;
		let position = bone.pivot;
		if (parent) {
			const parentAngle = angles[bone.parent] as number;
			const origin = positions[bone.parent] as Vec3;
			const c = Math.cos(parentAngle);
			const s = Math.sin(parentAngle);
			const y = bone.pivot[1] - parent.pivot[1];
			const z = bone.pivot[2] - parent.pivot[2];
			position = [
				origin[0] + bone.pivot[0] - parent.pivot[0],
				origin[1] + c * y - s * z,
				origin[2] + s * y + c * z,
			];
			angle += parentAngle;
		}
		angles.push(angle);
		positions.push(position);
		writeSkinMatrix(target, rowStart + index * 16, angle, bone.pivot, position);
	}
	writeSkinMatrix(
		target,
		rowStart + IDENTITY_MATRIX_INDEX * 16,
		0,
		[0, 0, 0],
		[0, 0, 0],
	);
}

export function createBoneTexture(): BoneTexture {
	const width = (BONE_COUNT + 1) * 4;
	const height = ANIMATION.clips * ANIMATION.framesPerClip;
	const data = new Float32Array(width * height * 4);
	for (let row = 0; row < height; row++) writePose(data, row * width * 4, row);
	return { width, height, data };
}

/** CPU reference of the vertex shader: weighted sum of matrices, applied to a point. */
export function skinPoint(
	texture: BoneTexture,
	row: number,
	bones: ArrayLike<number>,
	weights: ArrayLike<number>,
	point: Vec3,
): Vec3 {
	const result: [number, number, number] = [0, 0, 0];
	for (let influence = 0; influence < bones.length; influence++) {
		const offset = row * texture.width * 4 + (bones[influence] as number) * 16;
		const at = (i: number): number => texture.data[offset + i] as number;
		for (let axis = 0; axis < 3; axis++) {
			(result[axis] as number) +=
				(weights[influence] as number) *
				(at(axis) * point[0] +
					at(4 + axis) * point[1] +
					at(8 + axis) * point[2] +
					at(12 + axis));
		}
	}
	return result;
}

/** Frame within the clip for a figure phase and an image number. */
export function animationFrame(phase: number, image: number): number {
	const elapsed = Math.floor((ANIMATION.clipFps * image) / ANIMATION.imageFps);
	return (phase + elapsed) % ANIMATION.framesPerClip;
}

/**
 * Writes the per-figure settings (first row, last row, frame + 0.5, speed) in the layout
 * of `bakedVertexAnimationSettingsInstanced`. The row is `first + floor(z)`.
 */
export function writeAnimationSettings(
	target: Float32Array,
	offset: number,
	clip: number,
	phase: number,
	image: number,
): void {
	const first = clip * ANIMATION.framesPerClip;
	target[offset] = first;
	target[offset + 1] = first + ANIMATION.framesPerClip - 1;
	target[offset + 2] = animationFrame(phase, image) + 0.5;
	target[offset + 3] = 0;
}
