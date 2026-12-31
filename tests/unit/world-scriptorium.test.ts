/** The scriptorium in the world: only matches with research have one. */
import { describe, expect, it } from "vitest";
import { EVERY_BUILDING, RESEARCH_BUILDINGS } from "../../src/sim/protocol";
import { buildingModel } from "../../src/world/building-models";
import type { ModelMesh } from "../../src/world/model-builder";
import { layerIndex } from "../../src/world/surface-layers";
import { WARM_BUILDINGS } from "../../src/world/warm-up";

const SIZE = 2;
const model = () => buildingModel("scriptorium", SIZE, 0);

/** Heights at which a surface is used, lowest and highest. */
function heightsOf({ positions, details }: ModelMesh, layer: number) {
	const heights: number[] = [];
	for (let i = 0; i < positions.length / 3; i++) {
		if (details[i * 4 + 2] === layer) heights.push(positions[i * 3 + 1] ?? 0);
	}
	return { low: Math.min(...heights), high: Math.max(...heights) };
}

/** Highest surface below a point, as far as whole triangles tell. */
function surfaceBelow(mesh: ModelMesh, x: number, z: number, limit: number) {
	const { positions: p, indices } = mesh;
	let highest = 0;
	for (let i = 0; i < indices.length; i += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => {
			const at = (indices[i + k] ?? 0) * 3;
			return [p[at] ?? 0, p[at + 1] ?? 0, p[at + 2] ?? 0] as const;
		});
		if (!a || !b || !c) continue;
		const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
		if (Math.abs(area) < 1e-9) continue;
		const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area;
		const v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
		if (u < 0 || v < 0 || u + v > 1) continue;
		const y = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
		if (y <= limit) highest = Math.max(highest, y);
	}
	return highest;
}

describe("the scriptorium", () => {
	it("is a sound mesh on its plot", () => {
		const { mesh, height } = model();
		const { positions, normals, indices } = mesh;
		expect(positions.every(Number.isFinite)).toBe(true);
		expect(indices.length / 3).toBeLessThan(6000);
		expect(height).toBeGreaterThan(4);
		const reach = SIZE * 2 + 0.6;
		for (let i = 0; i < positions.length; i += 3) {
			const [x = 0, , z = 0] = positions.subarray(i, i + 3);
			expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(reach);
			const [nx = 0, ny = 0, nz = 0] = normals.subarray(i, i + 3);
			expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 3);
		}
	});

	it("stands on a floor of stone and is timbered above it", () => {
		const { mesh, height } = model();
		const stone = heightsOf(mesh, layerIndex("rubble"));
		const plaster = heightsOf(mesh, layerIndex("plaster"));
		expect(stone.high).toBeGreaterThan(2);
		expect(plaster.low).toBeGreaterThanOrEqual(2);
		expect(plaster.high).toBeLessThanOrEqual(height);
	});

	it("differs from every other building by its outline", () => {
		const seen = EVERY_BUILDING.map((kind) => {
			const { mesh, height } = buildingModel(kind, 3, 0);
			return `${mesh.indices.length}/${height.toFixed(2)}`;
		});
		expect(new Set(seen).size).toBe(EVERY_BUILDING.length);
	});

	it("burns on its surfaces, not in the air", () => {
		const { mesh, fires } = model();
		expect(fires.length).toBeGreaterThanOrEqual(3);
		for (const [x, y, z] of fires) {
			const surface = surfaceBelow(mesh, x, z, y + 0.4);
			expect(Math.abs(y - surface), `${x}/${y}/${z}`).toBeLessThan(0.45);
		}
	});

	it("is drawn once while loading", () => {
		for (const kind of RESEARCH_BUILDINGS) {
			expect(WARM_BUILDINGS).toContain(kind);
		}
	});
});
