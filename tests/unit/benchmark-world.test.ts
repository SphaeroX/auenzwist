import { describe, expect, it } from "vitest";
import {
	BUILDING_TYPES,
	createBuildings,
	freeBuildingSites,
} from "../../benchmarks/shared/buildings";
import { convertColor, srgbToLinear } from "../../benchmarks/shared/color";
import { createLight } from "../../benchmarks/shared/light";
import type { StaticMesh } from "../../benchmarks/shared/mesh";
import { createTerrain, terrainHeight } from "../../benchmarks/shared/terrain";

function expectValidMesh(mesh: StaticMesh): void {
	const vertices = mesh.positions.length / 3;
	expect(mesh.normals).toHaveLength(vertices * 3);
	expect(mesh.colors).toHaveLength(vertices * 4);
	expect(Math.max(...mesh.indices.subarray(0, 60_000))).toBeLessThan(vertices);
	for (let i = 0; i < vertices; i++) {
		expect(Math.hypot(...mesh.normals.subarray(i * 3, i * 3 + 3))).toBeCloseTo(
			1,
			5,
		);
	}
	expect(mesh.colors.every((value) => value >= 0 && value <= 1)).toBe(true);
}

/** Smallest dot product between a triangle's winding normal and its vertex normals. */
function windingAgreement(mesh: StaticMesh): number {
	let lowest = 1;
	const p = (i: number, axis: number): number =>
		mesh.positions[(mesh.indices[i] as number) * 3 + axis] as number;
	for (let t = 0; t < mesh.indices.length; t += 3) {
		const a = [0, 1, 2].map((k) => p(t + 1, k) - p(t, k)) as number[];
		const b = [0, 1, 2].map((k) => p(t + 2, k) - p(t, k)) as number[];
		const [ax, ay, az] = a as [number, number, number];
		const [bx, by, bz] = b as [number, number, number];
		const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
		const length = Math.hypot(...n);
		const v = (mesh.indices[t] as number) * 3;
		const dot = n.reduce(
			(sum, value, k) =>
				sum + (value / length) * (mesh.normals[v + k] as number),
			0,
		);
		lowest = Math.min(lowest, dot);
	}
	return lowest;
}

describe("terrain", () => {
	it("follows the documented height formula", () => {
		expect(terrainHeight(0, 0)).toBe(0);
		expect(terrainHeight(16, 0)).toBeCloseTo(1.5, 12);
		expect(terrainHeight(-16, 0)).toBeCloseTo(-1.5, 12);
		expect(terrainHeight(16, 24)).toBeCloseTo(0, 12);
		expect(terrainHeight(16, 48)).toBeCloseTo(-1.5, 12);
	});

	it("covers 256 x 256 m with 32,768 triangles", () => {
		const terrain = createTerrain("srgb");
		expect(terrain.indices).toHaveLength(32_768 * 3);
		expect(terrain.positions).toHaveLength(129 * 129 * 3);
		const xs = terrain.positions.filter((_, i) => i % 3 === 0);
		const zs = terrain.positions.filter((_, i) => i % 3 === 2);
		for (const values of [xs, zs]) {
			expect(values.reduce((a, b) => Math.min(a, b))).toBe(-128);
			expect(values.reduce((a, b) => Math.max(a, b))).toBe(128);
		}
		expectValidMesh(terrain);
		expect(windingAgreement(terrain)).toBeGreaterThan(0.9);
	});
});

describe("buildings", () => {
	const buildings = createBuildings("srgb");

	it("leaves 385 sites free", () => {
		expect(freeBuildingSites()).toHaveLength(385);
	});

	it("places 50 instances of each of the 6 types", () => {
		expect(BUILDING_TYPES).toHaveLength(6);
		expect(buildings.map((type) => type.count)).toEqual(Array(6).fill(50));
		for (const type of buildings) {
			expect(type.matrices).toHaveLength(50 * 16);
			expect(type.mesh.indices).toHaveLength(600 * 3);
			expectValidMesh(type.mesh);
			expect(windingAgreement(type.mesh)).toBeGreaterThan(0.999);
		}
	});

	it("uses 300 different sites, clear of the camera and the figures", () => {
		const sites = new Set<string>();
		for (const { matrices } of buildings) {
			for (let i = 0; i < 50; i++) {
				const x = matrices[i * 16 + 12] as number;
				const y = matrices[i * 16 + 13] as number;
				const z = matrices[i * 16 + 14] as number;
				sites.add(`${x}/${z}`);
				expect(x % 12).toBeCloseTo(0, 9);
				expect(z % 12).toBeCloseTo(0, 9);
				expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(120);
				expect(y).toBeCloseTo(terrainHeight(x, z), 5);
				const distance = Math.hypot(x, z - 100);
				const angle = (Math.atan2(Math.abs(x), 100 - z) * 180) / Math.PI;
				expect(distance).toBeGreaterThanOrEqual(14);
				expect(distance > 104 || angle >= 40).toBe(true);
			}
		}
		expect(sites.size).toBe(300);
	});

	it("fits every type into its 12 m site and its bounding sphere", () => {
		for (const { mesh, boundingCenter, boundingRadius } of buildings) {
			for (let i = 0; i < mesh.positions.length; i += 3) {
				const [x, y, z] = mesh.positions.subarray(i, i + 3) as unknown as [
					number,
					number,
					number,
				];
				expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(6);
				expect(
					Math.hypot(
						x - boundingCenter[0],
						y - boundingCenter[1],
						z - boundingCenter[2],
					),
				).toBeLessThanOrEqual(boundingRadius + 1e-4);
			}
		}
	});

	it("is repeatable byte for byte", () => {
		expect(createBuildings("srgb")).toEqual(buildings);
	});
});

describe("light", () => {
	const light = createLight("srgb");

	it("shines from (0.5, 1, 0.3)", () => {
		const length = Math.hypot(0.5, 1, 0.3);
		expect(light.toSun[0]).toBeCloseTo(0.5 / length, 12);
		expect(light.toSun[1]).toBeCloseTo(1 / length, 12);
		expect(light.toSun[2]).toBeCloseTo(0.3 / length, 12);
	});

	it("covers the whole terrain and all buildings with the shadow volume", () => {
		const { position, right, up, halfWidth, halfHeight, near, far } =
			light.shadow;
		const top = Math.max(
			...createBuildings("srgb").map(
				(type) => type.boundingCenter[1] + type.boundingRadius,
			),
		);
		for (const x of [-128, 128]) {
			for (const y of [-1.5, top + 1.5]) {
				for (const z of [-128, 128]) {
					const rel = [x - position[0], y - position[1], z - position[2]];
					const dot = (v: readonly number[]): number =>
						rel.reduce((sum, value, i) => sum + value * (v[i] as number), 0);
					expect(Math.abs(dot(right))).toBeLessThanOrEqual(halfWidth);
					expect(Math.abs(dot(up))).toBeLessThanOrEqual(halfHeight);
					expect(-dot(light.toSun)).toBeGreaterThanOrEqual(near);
					expect(-dot(light.toSun)).toBeLessThanOrEqual(far);
				}
			}
		}
	});
});

describe("color space", () => {
	it("decodes sRGB by the standard curve", () => {
		// IEC 61966-2-1: threshold 0.04045, mid grey 0.5 is 0.214041 linear.
		expect(srgbToLinear(0)).toBe(0);
		expect(srgbToLinear(1)).toBeCloseTo(1, 12);
		expect(srgbToLinear(0.04045)).toBeCloseTo(0.0031308, 7);
		expect(srgbToLinear(0.5)).toBeCloseTo(0.214041, 6);
	});

	it("converts hex colors only when linear values are asked for", () => {
		expect(convertColor("#ff8000", "srgb")).toEqual([1, 128 / 255, 0]);
		expect(convertColor("#ff8000", "linear")[1]).toBeCloseTo(0.215861, 6);
	});
});
