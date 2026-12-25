import { describe, expect, it } from "vitest";
import { checkDrawCalls } from "../../benchmarks/run/draw-call-check";
import type { DrawCallCounts } from "../../benchmarks/shared/adapter";
import { parseParams } from "../../benchmarks/shared/params";

// Numbers from the research document, section 6.1: 800 figures, instanced buildings.
const params = parseParams("engine=babylon&path=webgpu&n=800");
const good: DrawCallCounts = {
	main: 10,
	shadow: 8,
	output: 0,
	total: 18,
	triangles: 1_532_768,
};

describe("draw call check", () => {
	it("accepts the counts of the table", () => {
		expect(checkDrawCalls(params, good)).toEqual([]);
	});

	it("allows the output pass with its one triangle", () => {
		const calls = { ...good, output: 1, total: 19, triangles: 1_532_769 };
		expect(checkDrawCalls(params, calls)).toEqual([]);
	});

	it.each<[string, Partial<DrawCallCounts>]>([
		["main", { main: 9, total: 17 }],
		["shadow", { shadow: 0, total: 10 }],
		["total", { total: 20 }],
		["triangles", { triangles: 1_532_767 }],
	])("reports a wrong %s count", (name, change) => {
		const errors = checkDrawCalls(params, { ...good, ...change });
		expect(errors.join()).toContain(name);
	});

	it("skips counts the engine cannot separate", () => {
		const calls = { ...good, main: null, shadow: null, triangles: null };
		expect(checkDrawCalls(params, calls)).toEqual([]);
	});

	it("leaves out masks, which are never measured", () => {
		const mask = parseParams("engine=three&path=webgpu&mask=figures");
		const calls = { ...good, shadow: 0, total: 10 };
		expect(checkDrawCalls(mask, calls)).toEqual([]);
	});

	it("expects one call per visible single building", () => {
		const single = parseParams(
			"engine=babylon&path=webgpu&n=800&buildings=single",
		);
		// Terrain and three figure levels, 120 of 300 buildings; all of them cast shadows.
		const calls: DrawCallCounts = {
			main: 124,
			shadow: 302,
			output: 0,
			total: 426,
			triangles: 1_532_768 - 180 * 600,
		};
		expect(checkDrawCalls(single, calls, 120)).toEqual([]);
		expect(checkDrawCalls(single, calls, 121)).not.toEqual([]);
	});
});
