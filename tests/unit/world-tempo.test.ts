import { describe, expect, it } from "vitest";
import { METERS_PER_TILE } from "../../src/sim/protocol";
import { CameraRig } from "../../src/world/camera-rig";
import { drawLate, isLate } from "../../src/world/draw-order";
import { createGround } from "../../src/world/ground";
import { InstanceList } from "../../src/world/instance-list";
import { terrainChunks } from "../../src/world/land-mesh";
import { ShadowPace } from "../../src/world/lighting";
import { QUALITY_SETTINGS } from "../../src/world/quality";
import { cullScatter, Scatter } from "../../src/world/scatter";
import { riverMap } from "./world-fixtures";

describe("instances sent to the GPU", () => {
	const list = () => new InstanceList({ matrix: 2, tint: 1 }, 2);
	const fill = (target: ReturnType<typeof list>, values: number[]) => {
		target.begin();
		for (const value of values) {
			const slot = target.add();
			target.data.matrix.fill(value, slot * 2, slot * 2 + 2);
			target.data.tint[slot] = value;
		}
	};

	it("go out once and again only after a change", () => {
		const target = list();
		fill(target, [1, 2]);
		expect(target.takeChange()).toBe(true);
		fill(target, [1, 2]);
		expect(target.takeChange()).toBe(false);
		fill(target, [1, 3]);
		expect(target.takeChange()).toBe(true);
		expect(target.takeChange()).toBe(false);
	});

	it("notices a change in the last array only", () => {
		const target = list();
		fill(target, [1, 2]);
		target.takeChange();
		target.data.tint[1] = 9;
		expect(target.takeChange()).toBe(true);
	});

	it("notices more instances, also beyond the first capacity", () => {
		const target = list();
		fill(target, [1]);
		target.takeChange();
		fill(target, [1, 2]);
		expect(target.takeChange()).toBe(true);
		fill(target, [1, 2, 3, 4, 5]);
		expect(target.takeChange()).toBe(true);
		fill(target, [1, 2, 3, 4, 5]);
		expect(target.takeChange()).toBe(false);
	});

	it("need nothing new when only the last ones are left out", () => {
		const target = list();
		fill(target, [1, 2]);
		target.takeChange();
		fill(target, [1]);
		expect(target.takeChange()).toBe(false);
		fill(target, [1, 2]);
		expect(target.takeChange()).toBe(false);
	});
});

describe("shadow picture", () => {
	it("is drawn for every image, on weak graphics for every other", () => {
		expect(QUALITY_SETTINGS.high.shadowEvery).toBe(1);
		expect(QUALITY_SETTINGS.low.shadowEvery).toBe(2);
		const draws = (every: number) => {
			const pace = new ShadowPace();
			return Array.from({ length: 6 }, () => pace.isDue(every, 40, 5, 5));
		};
		expect(draws(1)).toEqual([true, true, true, true, true, true]);
		expect(draws(2)).toEqual([true, false, true, false, true, false]);
	});

	it("never waits when the picture jumps or its size changes", () => {
		const pace = new ShadowPace();
		pace.isDue(2, 40, 0, 0);
		expect(pace.isDue(2, 44, 0, 0)).toBe(true);
		expect(pace.isDue(2, 44, 30, 0)).toBe(true);
		expect(pace.isDue(2, 44, 30.5, 0.5)).toBe(false);
		expect(pace.isDue(2, 44, 31, 1)).toBe(true);
	});

	it("does not fall behind a camera that glides", () => {
		const pace = new ShadowPace();
		let shown = 0;
		for (let x = 0; x < 40; x += 1.5) {
			if (pace.isDue(2, 40, x, 0)) shown = x;
			expect(Math.abs(x - shown)).toBeLessThan(3);
		}
	});
});

describe("ground on weak graphics", () => {
	const ground = createGround(riverMap(), 4);
	const full = terrainChunks(ground);
	const light = terrainChunks(ground, 1);
	const triangles = (chunks: typeof full) =>
		chunks.reduce((sum, { mesh }) => sum + mesh.indices.length / 3, 0);

	it("needs far fewer triangles", () => {
		expect(triangles(light)).toBeLessThan(triangles(full) * 0.6);
	});

	it("covers the same land without holes or overlaps, facing up", () => {
		for (const [i, { mesh }] of light.entries()) {
			const area = ({ positions: p, indices }: typeof mesh) => {
				let sum = 0;
				for (let t = 0; t < indices.length; t += 3) {
					const [a = 0, b = 0, c = 0] = indices.subarray(t, t + 3);
					const at = (n: number) => p[n] ?? 0;
					const twice =
						(at(b * 3 + 2) - at(a * 3 + 2)) * (at(c * 3) - at(a * 3)) -
						(at(b * 3) - at(a * 3)) * (at(c * 3 + 2) - at(a * 3 + 2));
					expect(twice).toBeGreaterThan(0);
					sum += twice / 2;
				}
				return sum;
			};
			expect(area(mesh)).toBeCloseTo(area(full[i]?.mesh ?? mesh), 1);
		}
	});

	it("stays within a few centimetres, so that feet touch it", () => {
		for (const { mesh } of light) {
			const { positions: p, indices } = mesh;
			for (let t = 0; t < indices.length; t += 3) {
				const [a = 0, b = 0, c = 0] = indices.subarray(t, t + 3);
				const middle = (axis: number) =>
					((p[a * 3 + axis] ?? 0) +
						(p[b * 3 + axis] ?? 0) +
						(p[c * 3 + axis] ?? 0)) /
					3;
				const x = middle(0) / METERS_PER_TILE;
				const y = middle(2) / METERS_PER_TILE;
				if (x < 0 || y < 0 || x > 23 || y > 23) continue;
				expect(Math.abs(middle(1) - ground.bedAt(x, y))).toBeLessThan(0.12);
			}
		}
	});

	it("keeps every point on the rim of a piece, so that no gap opens", () => {
		for (const { mesh } of light) {
			const used = new Set(mesh.indices);
			const side = Math.sqrt(mesh.positions.length / 3);
			// Only whole pieces are lightened.
			if (!Number.isInteger(side)) continue;
			for (let i = 0; i < side; i++) {
				for (const vertex of [
					i,
					side * (side - 1) + i,
					i * side,
					i * side + side - 1,
				]) {
					expect(used.has(vertex)).toBe(true);
				}
			}
		}
	});
});

describe("order of drawing", () => {
	it("puts the ground behind everything that hides it", () => {
		const names = ["ground", "house", "tree"].map((name) => ({ name }));
		const [ground, house, tree] = names as [object, object, object];
		drawLate(ground);
		const order = [ground, house, tree].sort(
			(a, b) => Number(isLate(a)) - Number(isLate(b)),
		);
		expect(order).toEqual([house, tree, ground]);
	});

	it("sorts what stands scattered from near to far", () => {
		const scatter = new Scatter(1);
		for (const z of [-60, -20, -40]) scatter.add(0, 0, z, 0, 1, [1, 1, 1]);
		const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
		rig.setViewport(1200, 675);
		rig.lookAt(0, 0, true);
		const near = new InstanceList({ matrix: 16, tint: 4 }, 4);
		const far = new InstanceList({ matrix: 16, tint: 4 }, 4);
		cullScatter(scatter, rig.eye, 0, near, far);
		const depths = [0, 1, 2].map((i) => far.data.matrix[i * 16 + 14]);
		expect(far.count).toBe(3);
		expect(depths).toEqual([-20, -40, -60]);
	});
});
