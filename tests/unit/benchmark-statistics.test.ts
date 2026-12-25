import { describe, expect, it } from "vitest";
import {
	gridShares,
	isGridInconclusive,
	mean,
	meanFps,
	onePercentLowFps,
	percentile,
} from "../../benchmarks/shared/statistics";

const repeat = (...groups: [count: number, value: number][]): number[] =>
	groups.flatMap(([count, value]) => Array<number>(count).fill(value));

// Reference values: docs/research/Task_03-engine-measurement.md, section 8.1.
const cases = [
	{
		name: "A",
		dt: repeat([990, 10], [5, 20], [3, 40], [2, 50]),
		fps: 97.8474,
		low: 31.25,
	},
	{ name: "B", dt: repeat([4, 10], [1, 60]), fps: 50, low: 16.6667 },
	{ name: "C", dt: [25], fps: 40, low: 40 },
	{ name: "D", dt: repeat([150, 16], [1, 40]), fps: 61.8852, low: 35.7143 },
	{ name: "E", dt: repeat([100, 20]), fps: 50, low: 50 },
];

describe("frame rate statistics", () => {
	it.each(cases)("computes case $name", ({ dt, fps, low }) => {
		expect(meanFps(dt)).toBeCloseTo(fps, 4);
		expect(onePercentLowFps(dt)).toBeCloseTo(low, 4);
	});

	it.each(cases)("ignores the order of case $name", ({ dt, fps, low }) => {
		const reversed = [...dt].reverse();
		expect(meanFps(reversed)).toBeCloseTo(fps, 4);
		expect(onePercentLowFps(reversed)).toBeCloseTo(low, 4);
	});

	it("does not reorder the input", () => {
		const dt = [30, 10, 20];
		onePercentLowFps(dt);
		percentile(dt, 50);
		expect(dt).toEqual([30, 10, 20]);
	});

	it.each([
		[[]],
		[[10, Number.NaN]],
		[[10, Number.POSITIVE_INFINITY]],
		[[10, -1]],
		[[10, 0]],
	])("rejects invalid frame times %j", (dt) => {
		expect(() => meanFps(dt)).toThrow(RangeError);
		expect(() => onePercentLowFps(dt)).toThrow(RangeError);
		expect(() => mean(dt)).toThrow(RangeError);
		expect(() => percentile(dt, 50)).toThrow(RangeError);
		expect(() => gridShares(dt, 10)).toThrow(RangeError);
	});
});

describe("percentile by nearest rank", () => {
	it("takes position ceil(p * N / 100), counted from 1", () => {
		const values = [50, 10, 40, 20, 30];
		expect(percentile(values, 50)).toBe(30);
		expect(percentile(values, 95)).toBe(50);
		expect(percentile(values, 20)).toBe(10);
		expect(percentile(values, 21)).toBe(20);
	});

	it("differs from the one percent low in case A", () => {
		expect(percentile(cases[0]?.dt ?? [], 99)).toBe(10);
	});

	it("accepts zero only for work times that ask for it", () => {
		expect(percentile([0, 0, 1], 50, { allowZero: true })).toBe(0);
	});

	it("rejects percentages outside (0, 100]", () => {
		for (const p of [0, -5, 101, Number.NaN]) {
			expect(() => percentile([1], p)).toThrow(RangeError);
		}
	});
});

describe("refresh grid", () => {
	const t0 = 25 / 3;
	const mixed = repeat([90, 25], [10, 100 / 3]);

	it("reports the share of frames per multiple", () => {
		expect(mean(mixed)).toBeCloseTo(25.8333, 4);
		expect(percentile(mixed, 50)).toBe(25);
		expect(gridShares(mixed, t0)).toEqual({ 3: 0.9, 4: 0.1 });
	});

	it("is inconclusive for neighbouring multiples", () => {
		const other = repeat([100, 100 / 3]);
		expect(isGridInconclusive(mixed, other, t0)).toBe(true);
		expect(isGridInconclusive(other, mixed, t0)).toBe(true);
	});

	it("is conclusive from two steps apart", () => {
		expect(isGridInconclusive(mixed, repeat([100, 125 / 3]), t0)).toBe(false);
	});

	it("is conclusive when one engine spreads below 90 percent", () => {
		const spread = repeat([89, 100 / 3], [11, 25]);
		expect(isGridInconclusive(mixed, spread, t0)).toBe(false);
	});

	it("is inconclusive when both engines reach the refresh cap", () => {
		const jittered = repeat([80, 8], [15, 8.5], [5, 13]);
		expect(isGridInconclusive(jittered, repeat([100, 25 / 3]), t0)).toBe(true);
	});

	// Section 7.2: capped up to 1.05 times the interval. The shares stay below 90 %.
	it.each([
		[1.05, true],
		[1.06, false],
	])("sets the cap at 1.05 intervals: %f", (factor, expected) => {
		const rest = (10 * factor - 0.8 * 8) / 0.2;
		const loose = repeat([80, 8], [20, rest]);
		expect(mean(loose)).toBeCloseTo(10 * factor, 10);
		expect(isGridInconclusive(loose, loose, 10)).toBe(expected);
	});

	it("rejects an invalid refresh interval", () => {
		expect(() => gridShares([10], 0)).toThrow(RangeError);
		expect(() => gridShares([10], Number.NaN)).toThrow(RangeError);
	});
});
