/** The field camp in the world: three tents, a fire and the banner of its house. */
import { describe, expect, it } from "vitest";
import {
	buildingModel,
	HEARTHS,
	hasScaffold,
} from "../../src/world/building-models";
import { layerIndex } from "../../src/world/surface-layers";

const SIZE = 2;
const model = () => buildingModel("camp", SIZE, 0);

/** Every triangle with the surface it is made of. */
function triangles() {
	const { positions: p, normals: n, details, indices } = model().mesh;
	return Array.from({ length: indices.length / 3 }, (_, i) => {
		const corners = [0, 1, 2].map((k) => indices[i * 3 + k] ?? 0);
		const middle = [0, 1, 2].map(
			(axis) =>
				corners.reduce((sum, at) => sum + (p[at * 3 + axis] ?? 0), 0) / 3,
		) as [number, number, number];
		const [first = 0] = corners;
		const normal = [0, 1, 2].map((axis) => n[first * 3 + axis] ?? 0) as [
			number,
			number,
			number,
		];
		const layer = details[first * 4 + 2];
		const isHouse = details[first * 4 + 3] === 1;
		return { middle, normal, layer, isHouse };
	});
}

describe("the field camp", () => {
	it("is a sound mesh on its plot", () => {
		const { mesh, height } = model();
		const { positions, normals, indices } = mesh;
		expect(positions.every(Number.isFinite)).toBe(true);
		expect(indices.length / 3).toBeLessThan(3000);
		expect(height).toBeGreaterThan(5);
		const reach = SIZE * 2 + 0.6;
		for (let i = 0; i < positions.length; i += 3) {
			const [x = 0, , z = 0] = positions.subarray(i, i + 3);
			expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(reach);
			const [nx = 0, ny = 0, nz = 0] = normals.subarray(i, i + 3);
			expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 3);
		}
	});

	it("has three tents whose cloth looks outwards, with bands in the colours of the house", () => {
		const cloth = triangles().filter(
			({ layer, middle }) => layer === layerIndex("cloth") && middle[1] > 0,
		);
		const slopes = cloth.filter(({ normal: [, y] }) => y > 0.2 && y < 0.9);
		expect(slopes.length).toBeGreaterThanOrEqual(3 * 2 * 2);
		expect(cloth.every(({ normal: [, y] }) => y > -0.1)).toBe(true);
		const bands = new Set(
			slopes
				.filter(({ isHouse }) => isHouse)
				.map(({ normal }) => normal.map((one) => one.toFixed(2)).join()),
		);
		// Two sides of each tent, and no two tents stand alike.
		expect(bands.size).toBe(6);
	});

	it("flies one banner above the tents and smokes from its fire", () => {
		const { flags, smoke, height } = model();
		expect(flags).toHaveLength(1);
		expect(flags[0]?.[1]).toBeGreaterThan(height - 0.5);
		expect(smoke).toHaveLength(1);
		expect(smoke[0]?.[1]).toBeLessThan(2);
		expect(HEARTHS).toContain("camp");
	});

	it("rises without a scaffold, as the only one", () => {
		expect(hasScaffold("camp")).toBe(false);
		expect(hasScaffold("scriptorium")).toBe(true);
		expect(hasScaffold("house")).toBe(true);
	});
});
