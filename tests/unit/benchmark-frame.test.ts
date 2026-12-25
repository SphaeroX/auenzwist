import { getHeapStatistics } from "node:v8";
import { describe, expect, it } from "vitest";
import {
	CAMERA,
	createCamera,
	updateCamera,
} from "../../benchmarks/shared/camera";
import {
	createFrameState,
	type FrameState,
} from "../../benchmarks/shared/frame-state";
import {
	createPlacement,
	HOUSE_COUNT,
	houseTint,
	type Placement,
	rowSlots,
	SWAY_METERS,
} from "../../benchmarks/shared/placement";
import { terrainHeight } from "../../benchmarks/shared/terrain";

const counts = [200, 800, 2000] as const;
const LAPTOP = 1600 / 900;
const PHONE = 1600 / 720;

/** Independent reference for the position of a figure in an image. */
function referencePosition(placement: Placement, i: number, image: number) {
	const yaw = placement.yaw[i] as number;
	const phase = placement.phase[i] as number;
	const shift = 0.2 * Math.sin(2 * Math.PI * (image / 60 + phase / 24));
	return {
		x: (placement.x[i] as number) - Math.sin(yaw) * shift,
		y: placement.y[i] as number,
		z: (placement.z[i] as number) - Math.cos(yaw) * shift,
	};
}

/** Plain projection with the documented camera, without any shared code. */
function referenceProject(
	point: { x: number; y: number; z: number },
	image: number,
	aspect: number,
	fovDegrees = 45,
) {
	const yaw = ((4 * Math.PI) / 180) * Math.sin((2 * Math.PI * image) / 600);
	const pitch = (26 * Math.PI) / 180;
	const [dx, dy, dz] = [point.x, point.y - 14, point.z - 100];
	// Undo the pan, then the tilt.
	const x = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
	const z = Math.sin(yaw) * dx + Math.cos(yaw) * dz;
	const up = Math.cos(pitch) * dy - Math.sin(pitch) * z;
	const depth = -(Math.sin(pitch) * dy + Math.cos(pitch) * z);
	const scale = 1 / Math.tan((fovDegrees * Math.PI) / 360);
	return {
		x: (x * scale) / aspect / depth,
		y: (up * scale) / depth,
		depth,
	};
}

const slots = (frame: FrameState): string[][] =>
	frame.levels.map(({ matrices, count }) =>
		Array.from(
			{ length: count },
			(_, slot) => `${matrices[slot * 16 + 12]}/${matrices[slot * 16 + 14]}`,
		).sort(),
	);

describe("figure placement", () => {
	it("follows the row formula", () => {
		// floor(2 * 0.48869 * d / 1.5) + 1 for d = 18, 19.5 and 96 m
		expect([rowSlots(18), rowSlots(19.5), rowSlots(96)]).toEqual([12, 13, 63]);
	});

	it.each(counts)("fills rows from the front with %i figures", (n) => {
		const placement = createPlacement(n);
		expect(placement.count).toBe(n);
		let expectedRow = 0;
		let used = 0;
		for (let i = 0; i < n; i++) {
			const x = placement.x[i] as number;
			const z = placement.z[i] as number;
			const d = 18 + 1.5 * expectedRow;
			expect(Math.hypot(x, 100 - z)).toBeCloseTo(d, 9);
			const angle = (Math.atan2(x, 100 - z) * 180) / Math.PI;
			expect(Math.abs(angle)).toBeLessThanOrEqual(28 + 1e-9);
			expect(placement.y[i]).toBeCloseTo(terrainHeight(x, z), 12);
			used++;
			if (used === Math.floor((2 * 0.48869 * d) / 1.5) + 1) {
				expectedRow++;
				used = 0;
			}
		}
	});

	it("uses every clip, phase and house", () => {
		const placement = createPlacement(2000);
		expect(new Set(placement.clip).size).toBe(6);
		expect(new Set(placement.phase).size).toBe(24);
		expect(new Set(placement.house).size).toBe(HOUSE_COUNT);
		expect(placement.yaw.every((v) => v >= 0 && v < 2 * Math.PI)).toBe(true);
	});

	it("keeps the first figures when more are added", () => {
		const few = createPlacement(200);
		const many = createPlacement(2000);
		expect(many.x.subarray(0, 200)).toEqual(few.x);
		expect(many.yaw.subarray(0, 200)).toEqual(few.yaw);
	});

	it("is repeatable byte for byte", () => {
		expect(createPlacement(800)).toEqual(createPlacement(800));
	});
});

describe("visibility", () => {
	it.each([
		["laptop", LAPTOP],
		["phone", PHONE],
	])(
		"keeps all 2,000 figures in the image in all 600 steps on the %s",
		(_name, aspect) => {
			const placement = createPlacement(2000);
			const camera = createCamera(aspect);
			const frame = createFrameState({ placement, camera, space: "srgb" });
			let largest = 0;
			for (let image = 0; image < 600; image++) {
				frame.update(image);
				if (frame.visible !== 2000) throw new Error(`Culled in image ${image}`);
				for (let i = 0; i < 2000; i++) {
					const foot = referencePosition(placement, i, image);
					for (const height of [0, 1.79]) {
						const { x, y } = referenceProject(
							{ ...foot, y: foot.y + height },
							image,
							aspect,
						);
						largest = Math.max(largest, Math.abs(x), Math.abs(y));
					}
				}
			}
			expect(largest).toBeLessThan(1);
		},
	);

	it("agrees with the plain reference when figures leave the image", () => {
		const placement = createPlacement(2000);
		const camera = createCamera(1, { ...CAMERA, fovY: 20 });
		const frame = createFrameState({ placement, camera, space: "srgb" });
		for (const image of [0, 150, 450]) {
			frame.update(image);
			const drawn = new Set(slots(frame).flat());
			expect(frame.visible).toBe(drawn.size);
			expect(drawn.size).toBeLessThan(2000);
			let inside = 0;
			for (let i = 0; i < 2000; i++) {
				const point = referencePosition(placement, i, image);
				const middle = { ...point, y: point.y + 0.9 };
				const { x, y } = referenceProject(middle, image, 1, 20);
				const key = `${Math.fround(point.x)}/${Math.fround(point.z)}`;
				// The centre is inside: must be drawn. Far outside: must not be drawn.
				if (Math.abs(x) <= 1 && Math.abs(y) <= 1) {
					inside++;
					expect(drawn.has(key)).toBe(true);
				} else if (Math.abs(x) > 1.6 || Math.abs(y) > 1.6) {
					expect(drawn.has(key)).toBe(false);
				}
			}
			expect(inside).toBeGreaterThan(0);
		}
	});
});

describe("level selection", () => {
	it.each([
		[200, [40, 160, 0]],
		[800, [40, 160, 600]],
		[2000, [40, 160, 1800]],
	] as const)("splits %i figures by rank", (n, expected) => {
		const placement = createPlacement(n);
		const frame = createFrameState({
			placement,
			camera: createCamera(LAPTOP),
			space: "srgb",
		});
		for (const image of [0, 6, 299]) {
			frame.update(image);
			expect(frame.levels.map((level) => level.count)).toEqual(expected);
			// Reference: full sort by distance, then index.
			const ranked = Array.from({ length: n }, (_, i) => {
				const { x, y, z } = referencePosition(placement, i, image);
				return { i, x, z, d: Math.hypot(x, y - 14, z - 100) };
			}).sort((a, b) => a.d - b.d || a.i - b.i);
			const keys = ranked.map((f) => `${Math.fround(f.x)}/${Math.fround(f.z)}`);
			expect(slots(frame)).toEqual([
				keys.slice(0, 40).sort(),
				keys.slice(40, 200).sort(),
				keys.slice(200).sort(),
			]);
		}
	});

	it("breaks ties by index", () => {
		// 300 figures at the same distance, all standing on a circle around the camera foot.
		const placement = createPlacement(300);
		placement.phase.fill(0);
		placement.y.fill(0);
		for (let i = 0; i < 300; i++) {
			// Mirrored pairs have exactly equal distances.
			const pair = Math.floor(i / 2) % 3;
			placement.x[i] = (i % 2 === 0 ? 1 : -1) * (pair + 1);
			placement.z[i] = 60;
			placement.house[i] = i < 150 ? 0 : 1;
		}
		const frame = createFrameState({
			placement,
			camera: createCamera(LAPTOP),
			space: "srgb",
		});
		frame.update(0);
		// 100 figures share the smallest distance; the first 40 by index are all house 0.
		const near = frame.levels[0];
		const tint = [...houseTint(0, "srgb")].map(Math.fround);
		for (let slot = 0; slot < 40; slot++) {
			expect(Math.abs(near?.matrices[slot * 16 + 12] as number)).toBe(1);
			expect([
				...(near?.colors.subarray(slot * 4, slot * 4 + 3) ?? []),
			]).toEqual(tint);
		}
	});
});

describe("instance data", () => {
	it("writes matrix, animation row and tint of the same figure", () => {
		const placement = createPlacement(1);
		placement.x[0] = 10;
		placement.y[0] = 0;
		placement.z[0] = 5;
		placement.yaw[0] = Math.PI / 2;
		placement.clip[0] = 3;
		placement.phase[0] = 20;
		placement.house[0] = 2;
		const camera = createCamera(LAPTOP);
		const frame = createFrameState({ placement, camera, space: "linear" });
		frame.update(15);
		const near = frame.levels[0];
		expect(near?.count).toBe(1);
		expect([...(near?.animation ?? [])]).toEqual([72, 95, 2.5, 0]);
		expect([...(near?.colors ?? [])]).toEqual(
			[...houseTint(2, "linear"), 1].map(Math.fround),
		);
		// 90 degrees around y: local (0.1, 0.125622, -0.341469) lands 0.341469 m towards -x.
		const m = near?.matrices as Float32Array;
		const at = (i: number): number => m[i] as number;
		const local = [0.1, 0.125622, -0.341469] as const;
		const world = [0, 1, 2].map(
			(axis) =>
				at(axis) * local[0] +
				at(4 + axis) * local[1] +
				at(8 + axis) * local[2] +
				at(12 + axis),
		) as [number, number, number];
		// Facing -x, so the sway moves the figure along x only.
		const sway = 0.2 * Math.sin(2 * Math.PI * (15 / 60 + 20 / 24));
		expect(SWAY_METERS).toBe(0.2);
		expect(world[0] + sway).toBeCloseTo(9.658531, 5);
		expect(world[1]).toBeCloseTo(0.125622, 5);
		expect(world[2]).toBeCloseTo(4.9, 5);
	});

	it("moves the camera with the image", () => {
		const camera = createCamera(LAPTOP);
		const reference = createCamera(LAPTOP);
		const frame = createFrameState({
			placement: createPlacement(200),
			camera,
			space: "srgb",
		});
		frame.update(150);
		updateCamera(reference, 150);
		expect(frame.camera).toBe(camera);
		expect(camera.worldMatrix).toEqual(reference.worldMatrix);
		expect(frame.image).toBe(150);
	});

	it("depends on the image number only", () => {
		const make = () =>
			createFrameState({
				placement: createPlacement(800),
				camera: createCamera(LAPTOP),
				space: "srgb",
			});
		const direct = make();
		direct.update(6);
		const stepped = make();
		for (const image of [500, 3, 6]) stepped.update(image);
		expect(stepped.levels).toEqual(direct.levels);
	});
});

describe("allocation", () => {
	it("reuses its buffers and allocates nothing per figure", () => {
		const frame = createFrameState({
			placement: createPlacement(2000),
			camera: createCamera(LAPTOP),
			space: "srgb",
		});
		const buffers = () =>
			frame.levels.flatMap((l) => [l, l.matrices, l.animation, l.colors]);
		const before = buffers();
		let image = 0;
		const run = (images: number): void => {
			for (let i = 0; i < images; i++) frame.update(image++);
		};
		const allocated = (): number =>
			(getHeapStatistics() as { total_allocated_bytes?: number })
				.total_allocated_bytes ?? 0;
		run(3000);
		const start = allocated();
		run(1000);
		const perImage = (allocated() - start) / 1000;
		expect(buffers().every((buffer, i) => buffer === before[i])).toBe(true);
		// One number object per figure would already cost 24,000 bytes per image.
		expect(perImage).toBeLessThan(1000);
	});
});
