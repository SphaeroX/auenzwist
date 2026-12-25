/** Result file of one run: research document, section 6.6. Not measurable is always `null`. */

import type { ActiveProperties } from "./adapter";
import type { BenchmarkParams } from "./params";
import {
	gridShares,
	mean,
	meanFps,
	onePercentLowFps,
	percentile,
} from "./statistics";

export const RESULT_SCHEMA = 1;
/** Below this number of images the one percent low is not reported. */
export const MIN_FRAMES = 300;
/** Share of images that need a GPU sample. With fewer the median is not trusted. */
const MIN_GPU_SHARE = 0.75;

export interface DeviceInfo {
	name: string;
	browser: string;
	os: string;
	gpu: string;
	refreshMsBefore: number | null;
	refreshMsAfter: number | null;
	/** Load per GPU in percent, keyed by adapter LUID. */
	gpuLoad: Record<string, number> | null;
	/** Android thermal status. */
	thermalBefore: number | null;
	thermalAfter: number | null;
	battery: {
		levelBefore: number;
		levelAfter: number;
		celsiusBefore: number;
		celsiusAfter: number;
	} | null;
}

export interface SceneInfo {
	near: number;
	mid: number;
	far: number;
	trianglesExpected: number;
	/** Measured by the adapter, all passes. */
	drawCalls: number;
}

export interface LoadInfo {
	start: "first" | "repeat";
	firstFrameMs: number | null;
	totalMs: number | null;
}

export interface MemoryInfo {
	gpuCalculatedBytes: number | null;
	jsBytes: number | null;
	pssBytes: number | null;
}

export interface FrameSeries {
	dtMs: number[];
	/** Shared preparation plus draw call of the engine. */
	cpuMs: number[];
	/** Shared preparation alone. */
	prepareMs: number[];
	/** One entry per image, `null` where the sample was lost. */
	gpuSpanMs: (number | null)[] | null;
	gpuSumMs: (number | null)[] | null;
}

export interface FrameSummary {
	frames: number;
	meanFps: number | null;
	low1Fps: number | null;
	dtMean: number | null;
	/** Share of images per multiple of the refresh interval. */
	dtMultiples: Record<number, number> | null;
	dtP50: number | null;
	dtP95: number | null;
	dtP99: number | null;
	cpuP50: number | null;
	gpuP50: number | null;
}

export interface ResultInput {
	run: string;
	/** ISO 8601, UTC. */
	time: string;
	params: BenchmarkParams;
	device: DeviceInfo;
	/** `null` if the engine did not start. */
	active: ActiveProperties | null;
	scene: SceneInfo;
	load: LoadInfo;
	memory: MemoryInfo;
	frames: FrameSeries;
	/** Reasons why the run does not count. */
	errors: string[];
}

export interface BenchmarkResult extends ResultInput {
	schema: typeof RESULT_SCHEMA;
	summary: FrameSummary;
	valid: boolean;
}

export function summarizeFrames(
	frames: FrameSeries,
	refreshMs: number | null,
): FrameSummary {
	const { dtMs, cpuMs } = frames;
	const spans = frames.gpuSpanMs ?? [];
	const gpu = spans.filter((value) => value !== null);
	const enoughGpu =
		gpu.length > 0 && gpu.length >= MIN_GPU_SHARE * spans.length;
	const some = dtMs.length > 0;
	return {
		frames: dtMs.length,
		meanFps: some ? meanFps(dtMs) : null,
		low1Fps: dtMs.length >= MIN_FRAMES ? onePercentLowFps(dtMs) : null,
		dtMean: some ? mean(dtMs) : null,
		dtMultiples:
			some && refreshMs !== null ? gridShares(dtMs, refreshMs) : null,
		dtP50: some ? percentile(dtMs, 50) : null,
		dtP95: some ? percentile(dtMs, 95) : null,
		dtP99: some ? percentile(dtMs, 99) : null,
		cpuP50:
			cpuMs.length > 0 ? percentile(cpuMs, 50, { allowZero: true }) : null,
		gpuP50: enoughGpu ? percentile(gpu, 50, { allowZero: true }) : null,
	};
}

export function createResult(input: ResultInput): BenchmarkResult {
	const errors = [...input.errors];
	if (errors.length === 0 && input.frames.dtMs.length === 0) {
		errors.push("No frames measured");
	}
	return {
		schema: RESULT_SCHEMA,
		run: input.run,
		time: input.time,
		params: input.params,
		device: input.device,
		active: input.active,
		scene: input.scene,
		load: input.load,
		memory: input.memory,
		frames: input.frames,
		summary: summarizeFrames(input.frames, input.device.refreshMsBefore),
		valid: errors.length === 0,
		errors,
	};
}
