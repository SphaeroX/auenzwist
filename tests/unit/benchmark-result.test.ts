import { describe, expect, it } from "vitest";
import { parseParams } from "../../benchmarks/shared/params";
import {
	createResult,
	type ResultInput,
	summarizeFrames,
} from "../../benchmarks/shared/result";

const input = (dtMs: number[]): ResultInput => ({
	run: "H-uhd-three-webgpu-800-1",
	time: "2026-12-23T18:00:00Z",
	params: parseParams("?engine=three&path=webgpu"),
	device: {
		name: "laptop-uhd",
		browser: "",
		os: "",
		gpu: "",
		refreshMsBefore: 10,
		refreshMsAfter: 10,
		gpuLoad: null,
		thermalBefore: null,
		thermalAfter: null,
		battery: null,
	},
	active: {
		engineVersion: "0.188.0",
		path: "webgpu",
		webgpuFeatureLevel: "core",
		output: "srgb",
		width: 1600,
		height: 900,
		msaa: 1,
		shadowFilter: "nearest",
		shadowSide: "front",
		shadowBias: 0,
		shaderDefines: null,
	},
	scene: {
		near: 40,
		mid: 160,
		far: 600,
		trianglesExpected: 1_532_768,
		drawCalls: 18,
	},
	load: { start: "first", firstFrameMs: 100, totalMs: 900 },
	memory: { gpuCalculatedBytes: 1, jsBytes: null, pssBytes: null },
	frames: {
		dtMs,
		cpuMs: dtMs.map(() => 2),
		prepareMs: dtMs.map(() => 0),
		gpuSpanMs: null,
		gpuSumMs: null,
	},
	errors: [],
});

// Case A of docs/research/Task_03-engine-measurement.md, section 8.1.
const caseA = [
	...Array<number>(990).fill(10),
	...Array<number>(5).fill(20),
	...Array<number>(3).fill(40),
	...Array<number>(2).fill(50),
];

describe("result file", () => {
	it("has exactly the documented fields", () => {
		const result = createResult(input(caseA));
		expect(Object.keys(result)).toEqual([
			"schema",
			"run",
			"time",
			"params",
			"device",
			"active",
			"scene",
			"load",
			"memory",
			"frames",
			"summary",
			"valid",
			"errors",
		]);
		expect(result.schema).toBe(1);
		expect(JSON.parse(JSON.stringify(result))).toEqual(result);
	});

	it("summarizes case A", () => {
		const { summary } = createResult(input(caseA));
		expect(summary.frames).toBe(1000);
		expect(summary.meanFps).toBeCloseTo(97.8474, 4);
		expect(summary.low1Fps).toBeCloseTo(31.25, 4);
		expect(summary.dtMean).toBeCloseTo(10.22, 10);
		expect([summary.dtP50, summary.dtP95, summary.dtP99]).toEqual([10, 10, 10]);
		expect(summary.dtMultiples).toEqual({
			1: 0.99,
			2: 0.005,
			4: 0.003,
			5: 0.002,
		});
		expect(summary.cpuP50).toBe(2);
		expect(summary.gpuP50).toBeNull();
	});

	it("reports null for what was not measurable", () => {
		const few = input(Array<number>(299).fill(100));
		few.device.refreshMsBefore = null;
		const { summary, valid } = createResult(few);
		expect(summary.low1Fps).toBeNull();
		expect(summary.dtMultiples).toBeNull();
		expect(valid).toBe(true);
		const enough = createResult(input(Array<number>(300).fill(100)));
		expect(enough.summary.low1Fps).toBeCloseTo(10, 10);
	});

	it("takes the median GPU span and skips missing samples", () => {
		const frames = {
			...input([10, 10, 10]).frames,
			gpuSpanMs: [3, null, 5, 4],
			gpuSumMs: [1, null, 1, 1],
		};
		expect(summarizeFrames(frames, 10).gpuP50).toBe(4);
		expect(
			summarizeFrames({ ...frames, gpuSpanMs: [null] }, 10).gpuP50,
		).toBeNull();
	});

	// Section 10: at least 75 % of the images need a sample.
	it("gives no median if too many GPU samples are lost", () => {
		const withSamples = (count: number) => {
			const frames = input(Array<number>(300).fill(10)).frames;
			const gpuSpanMs = frames.dtMs.map((_, i) => (i < count ? 3 : null));
			return summarizeFrames({ ...frames, gpuSpanMs }, 10).gpuP50;
		};
		expect(withSamples(1)).toBeNull();
		expect(withSamples(224)).toBeNull();
		expect(withSamples(225)).toBe(3);
	});

	it("is invalid with errors and then needs no frames", () => {
		const broken = { ...input([]), errors: ["wrong graphics path"] };
		const result = createResult(broken);
		expect(result.valid).toBe(false);
		expect(result.summary).toMatchObject({
			frames: 0,
			meanFps: null,
			dtMean: null,
			cpuP50: null,
		});
	});

	it("is invalid without frames even if no error was reported", () => {
		const result = createResult(input([]));
		expect(result.valid).toBe(false);
		expect(result.errors).toEqual(["No frames measured"]);
	});
});
