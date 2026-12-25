import { describe, expect, it } from "vitest";
import { METERS_PER_TILE } from "../../src/sim/protocol";
import { buildingModel } from "../../src/world/building-models";
import type { ModelMesh, Vec3 } from "../../src/world/model-builder";

/** The castle of the present rules: 4 x 4 tiles. */
const SIZE = 4;
const HALF = (SIZE * METERS_PER_TILE) / 2;
const { mesh, height, fires, flags } = buildingModel("castle", SIZE, 0);

/** Distance to the nearest triangle along the unit vector `ray`, or infinity. */
function hit({ positions: p, indices }: ModelMesh, from: Vec3, ray: Vec3) {
	let nearest = Number.POSITIVE_INFINITY;
	const corner = (i: number): Vec3 => {
		const at = (indices[i] ?? 0) * 3;
		return [p[at] ?? 0, p[at + 1] ?? 0, p[at + 2] ?? 0];
	};
	const minus = (a: Vec3, b: Vec3): Vec3 => [
		a[0] - b[0],
		a[1] - b[1],
		a[2] - b[2],
	];
	const cross = (a: Vec3, b: Vec3): Vec3 => [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0],
	];
	const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
	for (let t = 0; t < indices.length; t += 3) {
		const a = corner(t);
		const u = minus(corner(t + 1), a);
		const v = minus(corner(t + 2), a);
		const h = cross(ray, v);
		const det = dot(u, h);
		if (Math.abs(det) < 1e-9) continue;
		const s = minus(from, a);
		const q = cross(s, u);
		const [f, g] = [dot(s, h) / det, dot(ray, q) / det];
		const far = dot(v, q) / det;
		if (f >= 0 && g >= 0 && f + g <= 1 && far > 0) {
			nearest = Math.min(nearest, far);
		}
	}
	return nearest;
}

describe("castle on 4 x 4 tiles", () => {
	it("stands beside houses as a full-sized building, not as a toy", () => {
		const house = buildingModel("house", 2, 0);
		expect(height).toBeGreaterThan(house.height * 1.8);
		expect(height).toBeLessThan(24);
		expect(mesh.indices.length / 3).toBeLessThan(9000);
	});

	it("keeps its walls on the plot, so that no soldier stands in them", () => {
		for (let i = 0; i < mesh.positions.length; i += 3) {
			expect(Math.abs(mesh.positions[i] ?? 0)).toBeLessThan(HALF + 0.3);
			expect(Math.abs(mesh.positions[i + 2] ?? 0)).toBeLessThan(HALF + 0.3);
		}
	});

	it("lets carriers with loads walk upright through the gate into the yard", () => {
		for (const x of [-0.8, 0, 0.8]) {
			for (const y of [0.4, 1.2, 2]) {
				const far = hit(mesh, [x, y, HALF + 3], [0, 0, -1]);
				// They unload one tile behind the wall.
				expect(far, `${x}/${y}`).toBeGreaterThan(3 + METERS_PER_TILE + 0.3);
			}
		}
	});

	it("hides the unloading men from the front and from above", () => {
		const place: Vec3 = [0, 1, HALF - METERS_PER_TILE];
		// Along the line of sight of the camera, which looks down from the south.
		for (const pitch of [25, 35, 45]) {
			const angle = (pitch * Math.PI) / 180;
			const ray: Vec3 = [0, Math.sin(angle), Math.cos(angle)];
			expect(hit(mesh, place, ray), `${pitch}`).toBeLessThan(20);
		}
	});

	it("is closed all around but for the gate", () => {
		for (let degree = 0; degree < 360; degree += 5) {
			if (Math.min(degree, 360 - degree) < 15) continue;
			const angle = (degree * Math.PI) / 180;
			const [x, z] = [Math.sin(angle), Math.cos(angle)];
			const from: Vec3 = [x * HALF * 2, 3, z * HALF * 2];
			const far = hit(mesh, from, [-x, 0, -z]);
			expect(far, `${degree} degrees`).toBeLessThan(HALF * 1.5);
		}
	});

	it("carries flags and burns on roofs instead of in the air", () => {
		expect(flags.length).toBeGreaterThanOrEqual(2);
		expect(fires.length).toBeGreaterThanOrEqual(3);
		for (const [x, y, z] of fires) {
			const below = hit(mesh, [x, y + 0.5, z], [0, -1, 0]);
			expect(below, `${x}/${z}`).toBeLessThan(2);
			expect(y).toBeGreaterThan(2);
		}
	});
});

describe("flags", () => {
	it("hang on their poles", () => {
		for (const size of [4, 6, 8]) {
			const model = buildingModel("castle", size, 0);
			const { positions: p } = model.mesh;
			for (const [x, y, z] of model.flags) {
				let nearest = Number.POSITIVE_INFINITY;
				for (let i = 0; i < p.length; i += 3) {
					const away = Math.hypot(
						(p[i] ?? 0) - x,
						(p[i + 1] ?? 0) - y,
						(p[i + 2] ?? 0) - z,
					);
					nearest = Math.min(nearest, away);
				}
				expect(nearest, `size ${size}: ${x}/${z}`).toBeLessThan(0.4);
			}
		}
	});
});

describe("fires", () => {
	it("belong to the castle of every size", () => {
		for (const size of [4, 6, 8]) {
			const model = buildingModel("castle", size, 0);
			expect(model.fires.length).toBeGreaterThanOrEqual(3);
			for (const [x, y, z] of model.fires) {
				const below = hit(model.mesh, [x, y + 0.5, z], [0, -1, 0]);
				expect(below, `size ${size}: ${x}/${z}`).toBeLessThan(2);
			}
		}
	});
});
