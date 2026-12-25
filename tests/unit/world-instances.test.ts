import { describe, expect, it } from "vitest";
import { CameraRig } from "../../src/world/camera-rig";
import { InstanceList, writePlacement } from "../../src/world/instance-list";
import { cullScatter, Scatter } from "../../src/world/scatter";

describe("instance list", () => {
	it("keeps its buffers while the capacity is enough", () => {
		const list = new InstanceList({ matrix: 16, tint: 4 }, 8);
		const { matrix } = list.data;
		for (let image = 0; image < 3; image++) {
			list.begin();
			for (let i = 0; i < 8; i++) expect(list.add()).toBe(i);
		}
		expect(list.count).toBe(8);
		expect(list.data.matrix).toBe(matrix);
		expect(list.grown).toBe(false);
	});

	it("grows without losing what is already written", () => {
		const list = new InstanceList({ matrix: 16, tint: 4 }, 2);
		list.begin();
		for (let i = 0; i < 5; i++) {
			const slot = list.add();
			list.data.tint[slot * 4] = i + 1;
		}
		expect(list.grown).toBe(true);
		expect(list.data.tint[0]).toBe(1);
		expect(list.data.tint[16]).toBe(5);
	});

	it("writes a turned, scaled and moved matrix", () => {
		const target = new Float32Array(16);
		// Turned so that the front (+z) looks east (+x).
		writePlacement(target, 0, 1, 0, 2, 10, 20, 30);
		const [x, y, z] = [0, 1, 1];
		const at = (axis: number) =>
			(target[axis] ?? 0) * x +
			(target[4 + axis] ?? 0) * y +
			(target[8 + axis] ?? 0) * z +
			(target[12 + axis] ?? 0);
		expect([at(0), at(1), at(2)]).toEqual([12, 22, 30]);
	});
});

describe("scatter", () => {
	const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
	rig.setViewport(1600, 900);
	rig.lookAt(48, 48, true);

	it("splits by distance and leaves out what is not in view", () => {
		const scatter = new Scatter(3);
		scatter.add(192, 0, 192, 0, 1, [1, 1, 1]);
		scatter.add(192, 0, 150, 0, 1, [1, 1, 1]);
		scatter.add(-5000, 0, 192, 0, 1, [1, 1, 1]);
		const near = new InstanceList({ matrix: 16, tint: 4 }, 4);
		const far = new InstanceList({ matrix: 16, tint: 4 }, 4);
		const [px, py, pz] = rig.eye.position;
		const limit =
			(Math.hypot(192 - (px ?? 0), py ?? 0, 192 - (pz ?? 0)) +
				Math.hypot(192 - (px ?? 0), py ?? 0, 150 - (pz ?? 0))) /
			2;
		cullScatter(scatter, rig.eye, limit, near, far);
		expect([near.count, far.count]).toEqual([1, 1]);
	});

	it("clears the view on the target from tall things", () => {
		const scatter = new Scatter(3);
		scatter.add(192, 0, 192, 0, 1, [1, 1, 1]);
		const { eye } = rig;
		const list = new InstanceList({ matrix: 16, tint: 4 }, 4);
		const scaleWith = (clear: number) => {
			list.begin();
			cullScatter(scatter, eye, 1e9, list, list, 0, clear);
			return list.count === 0 ? 0 : (list.data.matrix[5] as number);
		};
		expect(scaleWith(0)).toBe(1);
		expect(scaleWith(eye.distance * 0.5)).toBe(1);
		expect(scaleWith(eye.distance * 0.9)).toBeGreaterThan(0);
		expect(scaleWith(eye.distance * 0.9)).toBeLessThan(1);
		expect(scaleWith(eye.distance * 1.1)).toBe(0);
	});

	it("leaves out hidden entries", () => {
		const scatter = new Scatter(3);
		scatter.add(192, 0, 192, 0, 1, [1, 1, 1]);
		scatter.hidden[0] = 1;
		const near = new InstanceList({ matrix: 16, tint: 4 }, 4);
		cullScatter(scatter, rig.eye, 1e9, near, near);
		expect(near.count).toBe(0);
	});
});
