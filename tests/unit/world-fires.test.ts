import { describe, expect, it } from "vitest";
import { BUILDINGS } from "../../src/sim/protocol";
import { buildingModel, VARIANTS } from "../../src/world/building-models";
import type { ModelMesh } from "../../src/world/model-builder";
import { definitions } from "../support/state";

/** Highest surface at a point that is not above `limit`, in metres. */
function surfaceBelow(
	{ positions: p, indices }: ModelMesh,
	x: number,
	z: number,
	limit: number,
): number {
	let highest = 0;
	for (let t = 0; t < indices.length; t += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => {
			const at = (indices[t + k] ?? 0) * 3;
			return [p[at] ?? 0, p[at + 1] ?? 0, p[at + 2] ?? 0];
		}) as [number[], number[], number[]];
		const [ax = 0, ay = 0, az = 0] = a;
		const [bx = 0, by = 0, bz = 0] = b;
		const [cx = 0, cy = 0, cz = 0] = c;
		const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
		if (Math.abs(area) < 1e-9) continue;
		const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
		const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
		if (u < 0 || v < 0 || u + v > 1) continue;
		const y = ay + u * (by - ay) + v * (cy - ay);
		if (y <= limit) highest = Math.max(highest, y);
	}
	return highest;
}

const SIZES: Partial<Record<string, number>> = {
	castle: 8,
	garden: 3,
	storehouse: 3,
	tavern: 3,
	barracks: 3,
};
const models = definitions.buildings.flatMap(({ kind }) =>
	Array.from({ length: VARIANTS[kind] ?? 1 }, (_, variant) => ({
		kind,
		variant,
		model: buildingModel(kind, SIZES[kind] ?? 2, variant),
	})),
);

describe("fires of damaged buildings", () => {
	it("are known for every kind", () => {
		expect(new Set(models.map(({ kind }) => kind)).size).toBe(BUILDINGS.length);
		for (const { kind, model } of models) {
			expect(model.fires.length, kind).toBeGreaterThanOrEqual(3);
		}
	});

	it.each(models)("stand on $kind $variant, not in the air", ({ model }) => {
		for (const [x, y, z] of model.fires) {
			const ground = surfaceBelow(model.mesh, x, z, y + 0.4);
			expect(Math.abs(y - ground), `${x}/${y}/${z}`).toBeLessThan(0.45);
			// Something of the building, not the yard.
			expect(y, `${x}/${z}`).toBeGreaterThan(0.3);
		}
	});

	it("begin in the castle at the roofs of hall and stable, then reach the gate", () => {
		const { fires } = buildingModel("castle", 8, 0);
		const [hall, stable, gate] = fires;
		expect(hall?.[0]).toBeGreaterThan(0);
		expect(hall?.[2]).toBeLessThan(-4);
		expect(stable?.[0]).toBeLessThan(-7);
		expect(gate?.[0]).toBeCloseTo(0);
		expect(gate?.[2]).toBeGreaterThan(10);
	});
});
