import { describe, expect, it } from "vitest";
import { BUILDINGS, METERS_PER_TILE } from "../../src/sim/protocol";
import { buildingModel } from "../../src/world/building-models";
import {
	FIGURE_KINDS,
	FIGURE_LEVELS,
	figureModel,
} from "../../src/world/figure-models";
import type { ModelMesh } from "../../src/world/model-builder";
import {
	BONES,
	CLIP_FRAMES,
	CLIPS,
	createBoneTexture,
	skinPoint,
} from "../../src/world/skeleton";

function check(mesh: ModelMesh): void {
	const count = mesh.positions.length / 3;
	expect(mesh.normals.length).toBe(count * 3);
	expect(mesh.colors.length).toBe(count * 4);
	expect(mesh.details.length).toBe(count * 4);
	expect(Math.max(...mesh.indices)).toBeLessThan(count);
	expect(mesh.positions.every(Number.isFinite)).toBe(true);
	for (let i = 0; i < mesh.normals.length; i += 3) {
		const length = Math.hypot(
			mesh.normals[i] ?? 0,
			mesh.normals[i + 1] ?? 0,
			mesh.normals[i + 2] ?? 0,
		);
		expect(Math.abs(length - 1)).toBeLessThan(1e-3);
	}
}

/** Share of triangles whose winding agrees with their normals. */
function windingAgreement(mesh: ModelMesh): number {
	let good = 0;
	const at = (v: number, axis: number) => mesh.positions[v * 3 + axis] ?? 0;
	for (let t = 0; t < mesh.indices.length; t += 3) {
		const [a, b, c] = [
			mesh.indices[t] ?? 0,
			mesh.indices[t + 1] ?? 0,
			mesh.indices[t + 2] ?? 0,
		];
		const u = [0, 1, 2].map((k) => at(b, k) - at(a, k)) as number[];
		const v = [0, 1, 2].map((k) => at(c, k) - at(a, k)) as number[];
		const [ux = 0, uy = 0, uz = 0] = u;
		const [vx = 0, vy = 0, vz = 0] = v;
		const dot =
			(uy * vz - uz * vy) * (mesh.normals[a * 3] ?? 0) +
			(uz * vx - ux * vz) * (mesh.normals[a * 3 + 1] ?? 0) +
			(ux * vy - uy * vx) * (mesh.normals[a * 3 + 2] ?? 0);
		if (dot > -1e-9) good++;
	}
	return good / (mesh.indices.length / 3);
}

describe("building models", () => {
	it.each(BUILDINGS)("%s is a sound mesh on its plot", (kind) => {
		for (const size of [2, 3, 5]) {
			const model = buildingModel(kind, size, 0);
			check(model.mesh);
			expect(windingAgreement(model.mesh)).toBeGreaterThan(0.999);
			// Only the jetty of the fisher reaches beyond the plot.
			const reach = (size * METERS_PER_TILE) / 2 + 0.6;
			const beyond = [];
			for (let i = 0; i < model.mesh.positions.length; i += 3) {
				const x = model.mesh.positions[i] ?? 0;
				const z = model.mesh.positions[i + 2] ?? 0;
				if (Math.abs(x) > reach || z < -reach) beyond.push([x, z]);
				if (kind !== "fisher" && z > reach) beyond.push([x, z]);
			}
			expect(beyond).toEqual([]);
			expect(model.height).toBeGreaterThan(1.5);
			expect(model.mesh.indices.length / 3).toBeLessThan(9000);
		}
	});

	it("shows the house color on the castle", () => {
		const { mesh, flags } = buildingModel("castle", 5, 0);
		expect(flags.length).toBeGreaterThan(0);
		const tinted = mesh.details.filter((_, i) => i % 4 === 3);
		expect(Math.max(...tinted)).toBe(1);
	});

	it("gives every kind its own outline", () => {
		const seen = new Set(
			BUILDINGS.map((kind) => {
				const { mesh, height } = buildingModel(kind, 3, 0);
				return `${mesh.indices.length}/${height.toFixed(2)}`;
			}),
		);
		expect(seen.size).toBe(BUILDINGS.length);
	});
});

describe("figure models", () => {
	it.each(FIGURE_KINDS)("%s stays within the budget of each level", (kind) => {
		const counts = FIGURE_LEVELS.map((level) => {
			const mesh = figureModel(kind, level.name);
			check(mesh);
			expect(windingAgreement(mesh)).toBeGreaterThan(0.95);
			const bones = mesh.boneIndices;
			expect(Math.max(...bones)).toBeLessThanOrEqual(BONES.length);
			return mesh.indices.length / 3;
		});
		expect(counts[0]).toBeLessThanOrEqual(6000);
		expect(counts[1]).toBeLessThanOrEqual(1500);
		expect(counts[2]).toBeLessThanOrEqual(300);
	});
});

describe("animation", () => {
	const texture = createBoneTexture();
	const row = (clip: keyof typeof CLIPS, frame: number) =>
		CLIPS[clip] * CLIP_FRAMES + frame;
	const bone = (name: string) => BONES.findIndex((b) => b.name === name);
	const point = (clip: keyof typeof CLIPS, frame: number, name: string) => {
		const pivot = BONES[bone(name)]?.pivot ?? [0, 0, 0];
		return skinPoint(texture, row(clip, frame), bone(name), pivot);
	};

	it("has one row per frame of every clip", () => {
		expect(texture.height).toBe(Object.keys(CLIPS).length * CLIP_FRAMES);
		expect(texture.data.length).toBe(texture.width * texture.height * 4);
		expect(texture.data.every(Number.isFinite)).toBe(true);
	});

	it("moves the feet in opposite directions while walking", () => {
		const forwards = CLIP_FRAMES / 4;
		const right = point("walk", forwards, "foot-right")[2];
		const left = point("walk", forwards, "foot-left")[2];
		expect(Math.abs(right - left)).toBeGreaterThan(0.4);
		expect(right * left).toBeLessThan(0);
	});

	it("keeps the feet near the ground when standing", () => {
		for (const name of ["foot-right", "foot-left"]) {
			expect(Math.abs(point("stand", 5, name)[1] - 0.05)).toBeLessThan(0.05);
		}
	});

	it("lays a fallen man down", () => {
		expect(point("fall", CLIP_FRAMES - 1, "head")[1]).toBeLessThan(0.45);
		expect(point("fall", 0, "head")[1]).toBeGreaterThan(1.3);
	});

	it("stretches the bow arm when shooting", () => {
		const hand = point("shoot", 12, "hand-left");
		expect(hand[1]).toBeGreaterThan(1.2);
	});
});
