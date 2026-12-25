import { describe, expect, it } from "vitest";
import {
	type CellData,
	compareCell,
	decide,
	driftExceeded,
	type EngineCell,
	evaluateCell,
	followsRefresh,
	isProbeCredible,
	smallestCommonStep,
} from "../../benchmarks/run/decision";

// Rules and grid example: docs/research/Task_03-engine-measurement.md, 7.2, 7.3 and 8.1.
const fill = (count: number, value: number) => Array<number>(count).fill(value);

/** Three equal runs unless lists are given. */
function engine(
	dt: number | number[][],
	cpu: number | number[],
	gpu: number | null | (number | null)[],
	extra: Partial<EngineCell> = {},
): EngineCell {
	const three = <T>(value: T | T[]): T[] =>
		Array.isArray(value) ? value : [value, value, value];
	return {
		dtMs: typeof dt === "number" ? fill(3, 0).map(() => fill(100, dt)) : dt,
		cpuMs: three(cpu),
		gpuMs: three(gpu),
		probeCredible: true,
		failedToStart: false,
		...extra,
	};
}
const cell = (three: EngineCell, babylon: EngineCell): CellData => ({
	three,
	babylon,
});
const T0 = 25 / 6;
/** Never needed unless the grid rule asks for the 2000 figures. */
const unused = cell(engine(50, 1, 1), engine(50, 1, 1));

describe("cell rating", () => {
	it("takes the larger of CPU and GPU time and needs 10 %", () => {
		// t_B 8 against 10 ms, dt on the grid step above.
		const result = evaluateCell(
			cell(engine(2 * T0, 3, 8), engine(3 * T0, 10, 4)),
			unused,
			T0,
		);
		expect(result).toMatchObject({
			outcome: "three",
			metric: "bottleneck",
			figures: 800,
			goal: { three: true, babylon: true },
		});
		expect(result.values?.three).toEqual({ median: 8, min: 8, max: 8 });
		expect(result.values?.babylon).toEqual({ median: 10, min: 10, max: 10 });
	});

	it("counts exactly 10 % as won and less as a tie", () => {
		const at = (gpu: number) =>
			evaluateCell(
				cell(engine(3 * T0, 1, gpu), engine(3 * T0, 1, 10)),
				unused,
				T0,
			).outcome;
		expect(at(9)).toBe("three");
		expect(at(9.1)).toBe("tie");
	});

	it("is a tie if the spans of the deciding quantity overlap", () => {
		const a = engine(2 * T0, 1, [8, 8, 10.5]);
		const b = engine(3 * T0, 1, [10, 11, 12]);
		expect(evaluateCell(cell(a, b), unused, T0).outcome).toBe("tie");
		// Overlapping CPU spans do not matter while the GPU decides.
		const c = engine(2 * T0, [1, 5, 9], [8, 8, 9]);
		expect(evaluateCell(cell(c, b), unused, T0).outcome).toBe("three");
	});

	it("falls back to the frame time for both if one engine fails the cross-check", () => {
		// t_B 8 ms -> expected 8.333 ms, limit 9.583 ms. Three.js shows 25 ms.
		const result = evaluateCell(
			cell(engine(25, 3, 8), engine(12.5, 10, 4)),
			unused,
			T0,
		);
		expect(result).toMatchObject({
			outcome: "babylon",
			metric: "frame-time",
			goal: { three: false, babylon: true },
		});
		expect(result.values?.three.median).toBeCloseTo(25, 10);
	});

	it("applies the cross-check only above 15 %", () => {
		const metric = (dt: number) =>
			evaluateCell(cell(engine(dt, 1, 9), engine(10, 1, 9)), unused, 10).metric;
		expect(metric(11.5)).toBe("bottleneck");
		expect(metric(11.6)).toBe("frame-time");
	});

	it.each([
		["not measurable", engine(25, 3, null)],
		["not credible", engine(25, 3, 8, { probeCredible: false })],
	])("uses the frame time if the GPU probe is %s", (_, three) => {
		const result = evaluateCell(cell(three, engine(50, 3, 8)), unused, T0);
		expect(result).toMatchObject({ metric: "frame-time", outcome: "three" });
	});

	it("applies the grid rule of section 8.1", () => {
		const step = 25 / 3;
		const mixed = [...fill(90, 25), ...fill(10, 100 / 3)];
		const three = engine([mixed, mixed, mixed], 1, null);
		const next = cell(three, engine(100 / 3, 1, null));
		const farther = cell(three, engine(125 / 3, 1, null));
		expect(evaluateCell(farther, next, step)).toMatchObject({
			outcome: "three",
			figures: 800,
		});
		// Neighbouring steps: the cell with 2000 figures counts instead.
		expect(evaluateCell(next, farther, step)).toMatchObject({
			outcome: "three",
			figures: 2000,
		});
		expect(evaluateCell(next, next, step)).toMatchObject({
			outcome: "tie",
			figures: 2000,
		});
	});

	it("keeps the goal at 800 figures even if 2000 decide the cell", () => {
		const small = cell(engine(10, 1, null), engine(10, 1, null));
		const large = cell(engine(50, 1, null), engine(100, 1, null));
		expect(evaluateCell(small, large, 10)).toMatchObject({
			outcome: "three",
			figures: 2000,
			goal: { three: true, babylon: true },
		});
	});

	it("reaches the goal of section 7.3 up to 16.7 ms", () => {
		const goal = (three: EngineCell, refresh: number) =>
			evaluateCell(cell(three, engine(20, 1, 20)), unused, refresh).goal.three;
		expect(goal(engine(20, 1, 16.7), 10)).toBe(true);
		expect(goal(engine(20, 1, 16.8), 10)).toBe(false);
		// Without a GPU time the frame time counts.
		expect(goal(engine(16.7, 1, null), 1)).toBe(true);
		expect(goal(engine(16.8, 1, null), 1)).toBe(false);
	});

	it("is a tie if the spans touch", () => {
		const three = engine(2 * T0, 1, [7, 8, 10]);
		const outcome = (lowest: number) =>
			evaluateCell(cell(three, engine(3 * T0, 1, [lowest, 11, 12])), unused, T0)
				.outcome;
		expect(outcome(10)).toBe("tie");
		expect(outcome(10.1)).toBe("three");
	});

	it("uses the frame time if one GPU run gave nothing", () => {
		// Both engines pass the cross-check, so only the missing value matters.
		const metric = (gpu: (number | null)[]) =>
			compareCell(cell(engine(2 * T0, 3, gpu), engine(3 * T0, 3, 10)), T0)
				.metric;
		expect(metric([8, 8, 8])).toBe("bottleneck");
		expect(metric([8, null, 8])).toBe("frame-time");
	});

	it("compares frame times at 2000 figures after the grid rule", () => {
		const capped = cell(engine(10, 1, null), engine(10, 1, null));
		const large = cell(engine(20, 1, 19), engine(40, 1, 31));
		expect(evaluateCell(capped, large, 10)).toMatchObject({
			outcome: "three",
			metric: "frame-time",
			figures: 2000,
			values: { three: { median: 20 }, babylon: { median: 40 } },
		});
		// Both frame times pass the cross-check, and t_B alone would name a winner.
		const near = cell(engine(20, 1, 11), engine(20, 1, 19));
		expect(evaluateCell(capped, near, 10)).toMatchObject({
			outcome: "tie",
			metric: "frame-time",
		});
	});

	it("handles missing cells", () => {
		const ok = engine(25, 3, 8);
		const failed = engine([], [], [], { failedToStart: true });
		const open = engine([], [], []);
		expect(evaluateCell(cell(ok, failed), unused, T0).outcome).toBe("three");
		expect(evaluateCell(cell(failed, ok), unused, T0).outcome).toBe("babylon");
		expect(evaluateCell(cell(failed, failed), unused, T0).outcome).toBe(
			"dropped",
		);
		expect(evaluateCell(cell(ok, open), unused, T0).outcome).toBe("incomplete");
		const two = engine([fill(9, 25), fill(9, 25)], [3, 3], [8, 8]);
		expect(evaluateCell(cell(ok, two), unused, T0).outcome).toBe("incomplete");
	});

	it("does not decide on 2000 figures that were not measured", () => {
		const capped = cell(engine(10, 1, null), engine(10, 1, null));
		const open = cell(engine([], [], []), engine([], [], []));
		expect(evaluateCell(capped, open, 10).outcome).toBe("incomplete");
	});
});

describe("choice of the engine", () => {
	const won = (outcome: "three" | "babylon" | "tie", goal = [true, true]) => ({
		...evaluateCell(unused, unused, T0),
		outcome,
		goal: { three: goal[0] as boolean, babylon: goal[1] as boolean },
	});
	const at2000 = (three: number, babylon: number) =>
		compareCell(cell(engine(4 * T0, 1, three), engine(4 * T0, 1, babylon)), T0);
	const base = {
		cells: { webgpu: won("tie"), webgl2: won("tie") },
		largeWebgl2: at2000(15, 15),
		packageBytes: { three: 300_000, babylon: 300_000 },
	};

	it("is won by both cells", () => {
		const cells = { webgpu: won("babylon"), webgl2: won("babylon") };
		expect(decide({ ...base, cells })).toMatchObject({
			winner: "babylon",
			rule: "both-cells",
		});
	});

	it("then counts goals before cells", () => {
		const cells = {
			webgpu: won("three", [true, true]),
			webgl2: won("tie", [false, true]),
		};
		expect(decide({ ...base, cells })).toMatchObject({
			winner: "babylon",
			rule: "goals",
		});
	});

	it("then counts won cells", () => {
		const cells = { webgpu: won("babylon"), webgl2: won("tie") };
		expect(decide({ ...base, cells })).toMatchObject({
			winner: "babylon",
			rule: "cells",
		});
	});

	it("then compares 2000 figures on WebGL2", () => {
		expect(decide({ ...base, largeWebgl2: at2000(15, 13) })).toMatchObject({
			winner: "babylon",
			rule: "large-webgl2",
		});
		expect(decide({ ...base, largeWebgl2: at2000(15, 14) }).rule).not.toBe(
			"large-webgl2",
		);
	});

	it("then takes the package if it is 100 kB smaller", () => {
		const size = (babylon: number) =>
			decide({ ...base, packageBytes: { three: 300_000, babylon } });
		expect(size(200_000)).toMatchObject({ winner: "babylon", rule: "package" });
		expect(size(200_001)).toMatchObject({ winner: "three", rule: "default" });
	});

	it("names no winner while something is missing", () => {
		const cells = {
			webgpu: { ...won("tie"), outcome: "incomplete" as const },
			webgl2: won("three"),
		};
		expect(decide({ ...base, cells })).toMatchObject({
			winner: null,
			rule: "incomplete",
		});
		expect(decide({ ...base, packageBytes: null })).toMatchObject({
			winner: null,
			rule: "incomplete",
		});
	});

	it("excludes an engine that does not start on both paths", () => {
		const excluded = (engines: ("three" | "babylon")[]) =>
			decide({ ...base, excluded: engines });
		expect(excluded(["three"])).toMatchObject({
			winner: "babylon",
			rule: "required",
		});
		expect(excluded(["three", "babylon"])).toMatchObject({
			winner: null,
			rule: "required",
		});
	});
});

describe("checks between runs", () => {
	it("believes the probe only if 2000 figures cost more than 200", () => {
		expect(isProbeCredible([2], [5, 6, 7])).toBe(true);
		expect(isProbeCredible([6], [5, 6, 7])).toBe(false);
		expect(isProbeCredible([null], [5, 6, 7])).toBe(false);
		expect(isProbeCredible([], [5])).toBeNull();
	});

	it("reports drift above 5 % in both directions", () => {
		expect(driftExceeded(20, 21)).toBe(false);
		expect(driftExceeded(20, 21.1)).toBe(true);
		expect(driftExceeded(20, 18.9)).toBe(true);
	});

	// Section 6.4: a changed rate makes the run invalid. T0 is 5 ms.
	it.each([
		["on the grid", fill(300, 5), true],
		["on a multiple", fill(300, 15), true],
		[
			"on two neighbouring multiples",
			[...fill(150, 25), ...fill(150, 30)],
			true,
		],
		["between two multiples", fill(300, 7), false],
		["below the interval", fill(300, 2), false],
		["partly at another rate", [...fill(200, 10), ...fill(100, 6.9)], false],
		["with rare outliers", [...fill(280, 10), ...fill(20, 7)], true],
	])("checks the refresh interval of a run %s", (_, dt, expected) => {
		expect(followsRefresh(dt, 5)).toBe(expected);
	});

	it("finds the smallest common frame time and ignores rare ones", () => {
		const dt = [...fill(5, 4), ...fill(30, 10), ...fill(65, 20)];
		expect(smallestCommonStep(dt)).toBeCloseTo(10, 10);
		expect(smallestCommonStep([9.9, 10.1, 10, 20])).toBeCloseTo(10, 10);
	});
});
