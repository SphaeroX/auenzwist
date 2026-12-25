import { describe, expect, it } from "vitest";
import {
	ANIMATION,
	animationFrame,
	BONE_COUNT,
	BONES,
	createBoneTexture,
	IDENTITY_MATRIX_INDEX,
	skinPoint,
	writeAnimationSettings,
	writeSkinMatrix,
} from "../../benchmarks/shared/skeleton";

type Vec3 = readonly [number, number, number];

const texture = createBoneTexture();

/** Reads one matrix the way the vertex shader does: four texels, one per column. */
function skin(row: number, matrix: number, [x, y, z]: Vec3): Vec3 {
	const at = (column: number, component: number): number =>
		texture.data[
			(row * texture.width + matrix * 4 + column) * 4 + component
		] as number;
	const component = (c: number): number =>
		at(0, c) * x + at(1, c) * y + at(2, c) * z + at(3, c);
	return [component(0), component(1), component(2)];
}

function expectPoint(actual: Vec3, expected: Vec3, tolerance = 1e-5): void {
	for (let axis = 0; axis < 3; axis++) {
		expect(
			Math.abs((actual[axis] as number) - (expected[axis] as number)),
		).toBeLessThanOrEqual(tolerance);
	}
}

const bone = (name: string): number => {
	const index = BONES.findIndex((entry) => entry.name === name);
	expect(index).toBeGreaterThanOrEqual(0);
	return index;
};

// Reference values: docs/research/Task_03-engine-measurement.md, section 8.3.
const kneeRest: Vec3 = [0.1, 0.5, 0];
const footRest: Vec3 = [0.1, 0.05, 0];
const poses: [k: number, knee: Vec3, foot: Vec3][] = [
	[0, [0.1, 0.5, 0], [0.1, 0.05, 0]],
	[2, [0.1, 0.515333, -0.116469], [0.1, 0.07685, -0.217623]],
	[6, [0.1, 0.560289, -0.225], [0.1, 0.125622, -0.341469]],
	[12, [0.1, 0.5, 0], [0.1, 0.110289, 0.225]],
	[18, [0.1, 0.560289, 0.225], [0.1, 0.242091, 0.543198]],
];

describe("bone texture", () => {
	it("has one row per clip frame and four texels per matrix", () => {
		expect(BONE_COUNT).toBe(24);
		expect(BONES).toHaveLength(24);
		expect(IDENTITY_MATRIX_INDEX).toBe(24);
		expect([texture.width, texture.height]).toEqual([100, 144]);
		expect(texture.data).toBeInstanceOf(Float32Array);
		expect(texture.data.byteLength).toBe(230_400);
	});

	it.each(poses)(
		"poses the first leg of clip 3 at frame %i",
		(k, knee, foot) => {
			const row = 3 * 24 + k;
			expectPoint(skin(row, bone("thigh-right"), kneeRest), knee);
			expectPoint(skin(row, bone("shin-right"), kneeRest), knee);
			expectPoint(skin(row, bone("shin-right"), footRest), foot);
		},
	);

	// Section 6.1: hip swing per clip. Knee at frame 6: y = 0.95 - 0.45 cos A, z = -0.45 sin A.
	it.each(
		[0, 10, 20, 30, 40, 45].map((degrees, clip) => [clip, degrees] as const),
	)("swings the hip of clip %i by %i degrees", (clip, degrees) => {
		const angle = (degrees * Math.PI) / 180;
		expectPoint(skin(clip * 24 + 6, bone("thigh-right"), kneeRest), [
			0.1,
			0.95 - 0.45 * Math.cos(angle),
			-0.45 * Math.sin(angle),
		]);
	});

	it("shifts the second leg by 12 frames", () => {
		for (const [k, , foot] of poses) {
			const row = 3 * 24 + ((k + 12) % 24);
			expectPoint(skin(row, bone("shin-left"), [-0.1, 0.05, 0]), [
				-0.1,
				foot[1],
				foot[2],
			]);
		}
	});

	it("swings the hand against the foot of the same side", () => {
		const hand = BONES[bone("hand-right")]?.pivot as Vec3;
		expect(skin(3 * 24 + 18, bone("hand-right"), hand)[2]).toBeLessThan(-0.1);
		expect(skin(3 * 24 + 6, bone("hand-right"), hand)[2]).toBeGreaterThan(0.05);
	});

	it("places an instance after skinning", () => {
		const [x, y, z] = skin(3 * 24 + 6, bone("shin-right"), footRest);
		// 90 degrees around y, then a shift by (10, 0, 5).
		expectPoint([z + 10, y, -x + 5], [9.658531, 0.125622, 4.9]);
	});

	it("keeps clip 0 in the rest pose", () => {
		for (let k = 0; k < 24; k++) {
			for (const [index, { pivot }] of BONES.entries()) {
				const [x, y, z] = pivot;
				expectPoint(skin(k, index, [x + 0.1, y, z]), [x + 0.1, y, z], 1e-6);
				expectPoint(skin(k, index, [x, y + 1, z]), [x, y + 1, z], 1e-6);
			}
		}
	});

	it("stores an exact identity matrix in every row", () => {
		for (let row = 0; row < 144; row++) {
			expect(skin(row, 24, [1, 2, 3])).toEqual([1, 2, 3]);
		}
	});

	it("blends two influences linearly", () => {
		// Point (0, -1, 0), half at 0 and half at 90 degrees around x.
		const pair = { width: 8, height: 1, data: new Float32Array(32) };
		writeSkinMatrix(pair.data, 0, 0, [0, 0, 0], [0, 0, 0]);
		writeSkinMatrix(pair.data, 16, Math.PI / 2, [0, 0, 0], [0, 0, 0]);
		const blended = skinPoint(pair, 0, [0, 1], [0.5, 0.5], [0, -1, 0]);
		expectPoint(blended, [0, -0.5, -0.5]);
		expect(Math.hypot(...blended)).toBeCloseTo(Math.SQRT1_2, 5);
	});

	it("lists parents before their children", () => {
		for (const [index, { parent }] of BONES.entries()) {
			expect(parent).toBeLessThan(index);
		}
	});

	it("is repeatable byte for byte", () => {
		expect(createBoneTexture().data).toEqual(texture.data);
	});
});

describe("frame selection", () => {
	it("selects the documented row", () => {
		expect(animationFrame(20, 15)).toBe(2);
		const settings = new Float32Array(4);
		writeAnimationSettings(settings, 0, 3, 20, 15);
		expect(ANIMATION.framesPerClip * 3 + 2).toBe(74);
		expect([...settings]).toEqual([72, 95, 2.5, 0]);
	});

	it("advances 24 frames per 60 images and wraps", () => {
		expect([0, 2, 3, 5, 59, 60].map((i) => animationFrame(0, i))).toEqual([
			0, 0, 1, 2, 23, 0,
		]);
	});
});
