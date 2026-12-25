import { describe, expect, it } from "vitest";
import {
	createFigureMesh,
	FIGURE_BOUNDS,
	FIGURE_LEVELS,
	FIGURE_PARTS,
} from "../../benchmarks/shared/figure-mesh";
import {
	createBoneTexture,
	IDENTITY_MATRIX_INDEX,
	skinPoint,
	type Vec3,
} from "../../benchmarks/shared/skeleton";

// Reference values: docs/research/Task_03-engine-measurement.md, sections 6.1 and 8.4.
const expected = [
	{ name: "near", triangles: 6_000, vertices: 3_030, influences: 2 },
	{ name: "mid", triangles: 1_500, vertices: 780, influences: 2 },
	{ name: "far", triangles: 300, vertices: 180, influences: 1 },
] as const;

describe.each(expected)("figure level $name", (reference) => {
	const mesh = createFigureMesh(reference.name, "srgb");
	const vertices = mesh.positions.length / 3;
	const point = (index: number): Vec3 =>
		[...mesh.positions.subarray(index * 3, index * 3 + 3)] as unknown as Vec3;

	it("has the documented size", () => {
		expect(mesh.indices).toHaveLength(reference.triangles * 3);
		expect(vertices).toBe(reference.vertices);
		expect(mesh.influences).toBe(reference.influences);
		expect(mesh.normals).toHaveLength(vertices * 3);
		expect(mesh.colors).toHaveLength(vertices * 4);
		expect(mesh.boneIndices).toHaveLength(vertices * 4);
		expect(mesh.boneWeights).toHaveLength(vertices * 4);
	});

	it("consists of 15 closed parts with outward winding", () => {
		expect(FIGURE_PARTS).toHaveLength(15);
		const partVertices = vertices / 15;
		const partIndices = mesh.indices.length / 15;
		expect(partIndices / 3).toBe(2 * partVertices - 4);
		for (let part = 0; part < 15; part++) {
			const edges = new Set<string>();
			let volume = 0;
			const start = part * partIndices;
			for (let t = start; t < start + partIndices; t += 3) {
				const corner = [...mesh.indices.subarray(t, t + 3)] as [
					number,
					number,
					number,
				];
				for (const index of corner) {
					expect(Math.floor(index / partVertices)).toBe(part);
				}
				for (let e = 0; e < 3; e++) {
					edges.add(`${corner[e]}>${corner[(e + 1) % 3]}`);
				}
				const [a, b, c] = corner.map(point) as [Vec3, Vec3, Vec3];
				volume +=
					(a[0] * (b[1] * c[2] - b[2] * c[1]) +
						a[1] * (b[2] * c[0] - b[0] * c[2]) +
						a[2] * (b[0] * c[1] - b[1] * c[0])) /
					6;
			}
			// Closed: every directed edge once, and its reverse exists.
			expect(edges.size).toBe(partIndices);
			for (const edge of edges) {
				expect(edges.has(edge.split(">").reverse().join(">"))).toBe(true);
			}
			expect(volume).toBeGreaterThan(0);
		}
	});

	it("stands 1.79 m tall on the ground", () => {
		const heights = mesh.positions.filter((_, i) => i % 3 === 1);
		expect(Math.min(...heights)).toBeCloseTo(0, 6);
		expect(Math.max(...heights)).toBeCloseTo(1.79, 6);
	});

	it("has unit normals and valid colors", () => {
		for (let i = 0; i < vertices; i++) {
			expect(
				Math.hypot(...mesh.normals.subarray(i * 3, i * 3 + 3)),
			).toBeCloseTo(1, 5);
		}
		expect(mesh.colors.every((value) => value >= 0 && value <= 1)).toBe(true);
	});

	it("has normalized weights on valid bones", () => {
		let blended = 0;
		for (let i = 0; i < vertices; i++) {
			const bones = mesh.boneIndices.subarray(i * 4, i * 4 + 4);
			const weights = mesh.boneWeights.subarray(i * 4, i * 4 + 4);
			expect(weights.reduce((a, b) => a + b)).toBeCloseTo(1, 6);
			expect(weights[0]).toBeGreaterThanOrEqual(0.5);
			expect(Math.max(...bones)).toBeLessThanOrEqual(IDENTITY_MATRIX_INDEX);
			for (let k = reference.influences; k < 4; k++) {
				expect(weights[k]).toBe(0);
				expect(bones[k]).toBe(IDENTITY_MATRIX_INDEX);
			}
			if ((weights[1] as number) > 0) blended++;
		}
		if (reference.influences === 2) expect(blended).toBeGreaterThan(0);
		else expect(blended).toBe(0);
	});

	it("stays inside the bounding sphere in every pose", () => {
		const texture = createBoneTexture();
		let farthest = 0;
		for (let row = 0; row < texture.height; row++) {
			for (let i = 0; i < vertices; i++) {
				const [x, y, z] = skinPoint(
					texture,
					row,
					mesh.boneIndices.subarray(i * 4, i * 4 + 2),
					mesh.boneWeights.subarray(i * 4, i * 4 + 2),
					point(i),
				);
				farthest = Math.max(
					farthest,
					Math.hypot(x, y - FIGURE_BOUNDS.centerY, z),
				);
			}
		}
		expect(farthest).toBeLessThanOrEqual(FIGURE_BOUNDS.radius);
	});

	it("is repeatable byte for byte", () => {
		expect(createFigureMesh(reference.name, "srgb")).toEqual(mesh);
	});
});

it("orders the levels from near to far with their limits", () => {
	expect(FIGURE_LEVELS.map(({ name, limit }) => [name, limit])).toEqual([
		["near", 40],
		["mid", 160],
		["far", Number.POSITIVE_INFINITY],
	]);
});
