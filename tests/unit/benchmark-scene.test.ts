import { describe, expect, it } from "vitest";
import {
	countVisibleBuildings,
	expectedDrawCalls,
	expectedTriangles,
	levelCounts,
} from "../../benchmarks/shared/expectations";
import { sumMemory } from "../../benchmarks/shared/memory";
import { parseParams } from "../../benchmarks/shared/params";
import {
	createSceneData,
	sceneMemory,
} from "../../benchmarks/shared/scene-data";

const params = (extra = "") => parseParams(`?engine=three&path=webgl2${extra}`);

// Reference values: docs/research/Task_03-engine-measurement.md, section 6.1.
describe("expected load", () => {
	it.each([
		[200, 480_000, 1_352_768, 9],
		[800, 660_000, 1_532_768, 10],
		[2000, 1_020_000, 1_892_768, 10],
	])("matches the table for %i figures", (n, figures, total, mainCalls) => {
		const p = params(`&n=${n}`);
		const triangles = expectedTriangles(p);
		expect(triangles.figures).toBe(figures);
		expect(triangles.main + triangles.shadow).toBe(total);
		expect(triangles.total).toBe(total);
		expect(expectedDrawCalls(p)).toEqual({
			main: mainCalls,
			shadow: 8,
			total: mainCalls + 8,
		});
	});

	it("drops the shadow pass without a shadow map", () => {
		const p = params("&shadow=0");
		expect(expectedTriangles(p).shadow).toBe(0);
		expect(expectedDrawCalls(p)).toEqual({ main: 10, shadow: 0, total: 10 });
	});

	it("lets only near figures cast shadows on request", () => {
		const p = params("&casters=near");
		// 40 * 6,000 + 300 * 600
		expect(expectedTriangles(p).shadow).toBe(420_000);
		expect(expectedDrawCalls(p).shadow).toBe(7);
	});

	it("counts single buildings by visibility", () => {
		const p = params("&buildings=single");
		expect(expectedDrawCalls(p, 120)).toEqual({
			main: 3 + 1 + 120,
			shadow: 2 + 300,
			total: 426,
		});
		// 660,000 + 32,768 + 120 * 600, shadow 480,000 + 180,000
		expect(expectedTriangles(p, 120).total).toBe(764_768 + 660_000);
	});

	it("expects nothing in the empty scene", () => {
		const p = params("&scene=empty");
		expect(expectedTriangles(p).total).toBe(0);
		expect(expectedDrawCalls(p).total).toBe(0);
		expect(levelCounts(p)).toEqual({ near: 0, mid: 0, far: 0 });
	});
});

describe("scene data", () => {
	it("matches the expected triangles with its real meshes", () => {
		const p = params();
		const data = createSceneData(p, "linear");
		data.frame.update(0);
		const triangles = (mesh: { indices: Uint16Array }): number =>
			mesh.indices.length / 3;
		let main = triangles(data.terrain);
		let shadow = 0;
		for (const { mesh, count } of data.buildings) {
			main += triangles(mesh) * count;
			shadow += triangles(mesh) * count;
		}
		for (const [i, level] of data.figures.entries()) {
			const count = data.frame.levels[i]?.count as number;
			main += triangles(level.mesh) * count;
			if (level.castsShadow) shadow += triangles(level.mesh) * count;
		}
		expect(main + shadow).toBe(1_532_768);
	});

	it("marks the shadow casters by parameter", () => {
		const casters = (query: string): boolean[] =>
			createSceneData(params(query), "srgb").figures.map(
				(level) => level.castsShadow,
			);
		expect(casters("")).toEqual([true, true, false]);
		expect(casters("&casters=near")).toEqual([true, false, false]);
		expect(casters("&shadow=0")).toEqual([false, false, false]);
	});

	it("has no room for far figures when there are only 200", () => {
		const { frame } = createSceneData(params("&n=200"), "srgb");
		expect(frame.levels.map((level) => level.capacity)).toEqual([40, 160, 0]);
	});

	it("is repeatable byte for byte", () => {
		const make = () => {
			const { frame, ...rest } = createSceneData(params(), "linear");
			frame.update(6);
			return { ...rest, levels: frame.levels };
		};
		expect(make()).toEqual(make());
	});

	it("counts visible buildings per image", () => {
		const { buildings, frame } = createSceneData(params(), "srgb");
		frame.update(0);
		const visible = countVisibleBuildings(buildings, frame.camera);
		expect(visible).toBeGreaterThan(0);
		expect(visible).toBeLessThan(300);
	});

	it("lists the memory of all shared arrays", () => {
		const data = createSceneData(params(), "srgb");
		const entries = sceneMemory(data);
		const byName = new Map(entries.map((entry) => [entry.name, entry.bytes]));
		expect(byName.get("bone texture")).toBe(230_400);
		// Static vertex: 3 + 3 + 4 floats. Skinned vertex: 8 floats more.
		expect(byName.get("terrain")).toBe(129 * 129 * 40 + 32_768 * 6);
		expect(byName.get("figure mesh near")).toBe(3_030 * 72 + 6_000 * 6);
		expect(byName.get("building meshes")).toBe(6 * (1_200 * 40 + 600 * 6));
		expect(byName.get("building matrices")).toBe(300 * 64);
		// Matrix, animation settings and tint: 24 floats per figure.
		expect(byName.get("figure instances")).toBe(800 * 96);
		expect(sumMemory(entries)).toBe(
			230_400 +
				(129 * 129 * 40 + 32_768 * 6) +
				(3_030 + 780 + 180) * 72 +
				(6_000 + 1_500 + 300) * 6 +
				6 * (1_200 * 40 + 600 * 6) +
				300 * 64 +
				800 * 96,
		);
	});
});
