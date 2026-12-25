import { describe, expect, it } from "vitest";
import { METERS_PER_TILE } from "../../src/sim/protocol";
import { buildingModel } from "../../src/world/building-models";
import type { ModelMesh, Vec3 } from "../../src/world/model-builder";

const SIZES = [6, 7, 8];
const castle = (size: number) => buildingModel("castle", size, 0);

/** Distance to the first triangle on the way, in lengths of `ray`, or `null`. */
function hit(mesh: ModelMesh, from: Vec3, ray: Vec3): number | null {
	const { positions: p, indices } = mesh;
	const [dx, dy, dz] = ray;
	let nearest: number | null = null;
	for (let t = 0; t < indices.length; t += 3) {
		const [a, b, c] = [0, 1, 2].map((k) => (indices[t + k] ?? 0) * 3) as [
			number,
			number,
			number,
		];
		const at = (i: number, axis: number) => p[i + axis] ?? 0;
		const [ux, uy, uz] = [0, 1, 2].map((k) => at(b, k) - at(a, k)) as [
			number,
			number,
			number,
		];
		const [vx, vy, vz] = [0, 1, 2].map((k) => at(c, k) - at(a, k)) as [
			number,
			number,
			number,
		];
		const [hx, hy, hz] = [
			dy * vz - dz * vy,
			dz * vx - dx * vz,
			dx * vy - dy * vx,
		];
		const det = ux * hx + uy * hy + uz * hz;
		if (Math.abs(det) < 1e-9) continue;
		const [sx, sy, sz] = [0, 1, 2].map(
			(k) => (from[k] as number) - at(a, k),
		) as [number, number, number];
		const u = (sx * hx + sy * hy + sz * hz) / det;
		if (u < 0 || u > 1) continue;
		const [qx, qy, qz] = [
			sy * uz - sz * uy,
			sz * ux - sx * uz,
			sx * uy - sy * ux,
		];
		const v = (dx * qx + dy * qy + dz * qz) / det;
		if (v < 0 || u + v > 1) continue;
		const far = (vx * qx + vy * qy + vz * qz) / det;
		if (far > 0 && (nearest === null || far < nearest)) nearest = far;
	}
	return nearest;
}

describe("castle model", () => {
	it.each(SIZES)("fits its plot of %i tiles and its budget", (size) => {
		const { mesh, flags, smoke } = castle(size);
		expect(mesh.indices.length / 3).toBeLessThan(14_000);
		// Indices have 16 bits.
		expect(mesh.positions.length / 3).toBeLessThan(65_536);
		const half = (size * METERS_PER_TILE) / 2;
		for (let i = 0; i < mesh.positions.length; i += 3) {
			expect(Math.abs(mesh.positions[i] ?? 0)).toBeLessThan(half + 0.6);
			expect(Math.abs(mesh.positions[i + 2] ?? 0)).toBeLessThan(half + 0.6);
		}
		expect(flags.length).toBeGreaterThanOrEqual(3);
		expect(smoke.length).toBeGreaterThan(0);
	});

	it.each([2, 3, 4, 5])("can be built on only %i tiles", (size) => {
		const { mesh, height } = castle(size);
		expect(mesh.positions.every(Number.isFinite)).toBe(true);
		expect(height).toBeGreaterThan(4);
	});

	it("has the height of the design on the full plot", () => {
		const { height } = castle(8);
		expect(height).toBeGreaterThan(19);
		expect(height).toBeLessThan(26);
	});

	it.each(SIZES)("is closed all around but for the gate, size %i", (size) => {
		const { mesh } = castle(size);
		const half = (size * METERS_PER_TILE) / 2;
		for (let degree = 0; degree < 360; degree += 5) {
			const angle = (degree * Math.PI) / 180;
			const [x, z] = [Math.sin(angle), Math.cos(angle)];
			// From outside towards the middle: the ring stands in the outer third.
			const far = hit(mesh, [x * half * 1.6, 3, z * half * 1.6], [-x, 0, -z]);
			const gate = Math.min(degree, 360 - degree) < 10;
			if (gate) continue;
			expect(far, `${degree} degrees`).not.toBeNull();
			expect(far, `${degree} degrees`).toBeLessThan(half * 1.02);
		}
	});

	it.each(SIZES)("lets a man walk in through the gate, size %i", (size) => {
		const { mesh } = castle(size);
		const half = (size * METERS_PER_TILE) / 2;
		for (const x of [-0.8, 0, 0.8]) {
			for (const y of [0.5, 1.7]) {
				const far = hit(mesh, [x, y, half + 3], [0, 0, -1]);
				// The first wall behind the gate stands beyond the front court.
				expect(far ?? half * 2).toBeGreaterThan(half * 0.75 + 3);
			}
		}
	});

	it("shows a grate in the arch and the shield above it", () => {
		const { mesh } = castle(8);
		const grate = hit(mesh, [0, 3.3, 19], [0, 0, -1]);
		expect(grate).not.toBeNull();
		expect(grate).toBeLessThan(8);
		const dyed = [];
		for (let i = 0; i < mesh.positions.length / 3; i++) {
			const [x = 0, y = 0, z = 0] = mesh.positions.slice(i * 3, i * 3 + 3);
			if (mesh.details[i * 4 + 3] === 1 && Math.abs(x) < 1.5 && z > 12) {
				dyed.push(y);
			}
		}
		expect(dyed.length).toBeGreaterThan(0);
		expect(Math.min(...dyed)).toBeGreaterThan(4);
	});

	it.each(SIZES)("leaves the yard open to the sky, size %i", (size) => {
		const { mesh } = castle(size);
		const k = size / 8;
		for (const [x, z] of [
			[0, 6],
			[0, 9],
			[-1, 0],
			[4, 5],
			[-4, 1.5],
		] as const) {
			const far = hit(mesh, [x * k, 40, z * k], [0, -1, 0]);
			expect(40 - (far ?? 40), `${x}/${z}`).toBeLessThan(2.6);
		}
	});
});
