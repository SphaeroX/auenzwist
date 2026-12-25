/** Choice of the engine as pure functions: research document, section 7. */

import { ENGINES, type EngineName, type GraphicsPath } from "../shared/params";
import {
	gridShares,
	isGridInconclusive,
	mean,
	percentile,
} from "../shared/statistics";

/** Laptop goal for the bottleneck time in ms. */
export const GOAL_MS = 16.7;
export const RUNS_PER_CELL = 3;
/** A winner is at least 10 % lower. */
const WIN_RATIO = 0.9;
/** Frame time may exceed the expected one by 15 % before the bottleneck counts as missed. */
const CROSS_CHECK = 1.15;
const DRIFT_LIMIT = 0.05;
/** Share of images that makes a frame time common. */
const COMMON_SHARE = 0.1;
/** Common frame times may be 5 % off a multiple of the refresh interval. */
const GRID_TOLERANCE = 0.05;
const PACKAGE_BYTES = 100_000;
/** Absorbs rounding in products such as 0.9 * 10. */
const EPSILON = 1e-9;

export interface Spread {
	median: number;
	min: number;
	max: number;
}

/** One engine in one cell. One list entry per valid run. */
export interface EngineCell {
	/** Frame times, series H. */
	dtMs: readonly (readonly number[])[];
	/** Median CPU time of each run, series H. */
	cpuMs: readonly number[];
	/** Median GPU span of each run, series G. `null` if the probe gave nothing. */
	gpuMs: readonly (number | null)[];
	/** See `isProbeCredible`. `null` while the needed runs are missing. */
	probeCredible: boolean | null;
	/** The engine did not start in any attempt. */
	failedToStart: boolean;
}

export type CellData = Record<EngineName, EngineCell>;
export type Metric = "bottleneck" | "frame-time";

export interface CellComparison {
	metric: Metric;
	values: Record<EngineName, Spread>;
	/** Grid rule: frame times say nothing about the difference. */
	inconclusive: boolean;
}

export type CellOutcome = EngineName | "tie" | "dropped" | "incomplete";

export interface CellResult {
	outcome: CellOutcome;
	metric: Metric | null;
	/** Cell the outcome is based on. */
	figures: 800 | 2000;
	values: Record<EngineName, Spread> | null;
	/** Goal at 800 figures, `null` if it was not measured. */
	goal: Record<EngineName, boolean | null>;
}

export function spread(values: readonly number[]): Spread {
	return {
		median: percentile(values, 50, { allowZero: true }),
		min: Math.min(...values),
		max: Math.max(...values),
	};
}

/** `null` while a run is missing. */
export function isProbeCredible(
	gpu200: readonly (number | null)[],
	gpu2000: readonly (number | null)[],
): boolean | null {
	if (gpu200.length === 0 || gpu2000.length === 0) return null;
	const small = gpu200.filter((value) => value !== null);
	const large = gpu2000.filter((value) => value !== null);
	if (small.length < gpu200.length || large.length < gpu2000.length) {
		return false;
	}
	return spread(large).median > spread(small).median;
}

export function driftExceeded(before: number, after: number): boolean {
	return Math.abs(after - before) / before > DRIFT_LIMIT + EPSILON;
}

/** Smallest frame time that at least 10 % of the images share, within 10 %. */
export function smallestCommonStep(dtMs: readonly number[]): number {
	const sorted = Float64Array.from(dtMs).sort();
	const needed = Math.max(1, Math.ceil(sorted.length * COMMON_SHARE));
	let end = 0;
	for (let start = 0; start < sorted.length; start++) {
		// The window covers +-10 % around its middle.
		const limit = ((sorted[start] as number) * 1.1) / 0.9;
		while (end < sorted.length && (sorted[end] as number) <= limit) end++;
		if (end - start >= needed) return mean(sorted.subarray(start, end));
	}
	return mean(sorted);
}

/**
 * True if the smallest common frame time is a multiple of the refresh interval. Compares per
 * multiple instead of using `smallestCommonStep`, whose window of +-10 % would mix
 * neighbouring multiples from the fifth one on.
 */
export function followsRefresh(
	dtMs: readonly number[],
	refreshMs: number,
): boolean {
	const common = Object.entries(gridShares(dtMs, refreshMs))
		.filter(([, share]) => share >= COMMON_SHARE)
		.map(([multiple]) => Number(multiple));
	// Widely spread times say nothing about the rate.
	if (common.length === 0) return true;
	const smallest = Math.min(...common);
	if (smallest === 0) return false;
	const times = dtMs.filter((dt) => Math.round(dt / refreshMs) === smallest);
	const ratio = mean(times) / (smallest * refreshMs);
	return Math.abs(ratio - 1) <= GRID_TOLERANCE + EPSILON;
}

const frameTimes = (cell: EngineCell): Spread => spread(cell.dtMs.map(mean));

/** Larger of CPU and GPU time, with the spread of the one that decides. */
export function bottleneck(cell: EngineCell): Spread | null {
	const gpu = cell.gpuMs.filter((value) => value !== null);
	if (cell.cpuMs.length === 0 || gpu.length === 0) return null;
	if (gpu.length < cell.gpuMs.length || cell.probeCredible !== true)
		return null;
	const cpuTimes = spread(cell.cpuMs);
	const gpuTimes = spread(gpu);
	return gpuTimes.median >= cpuTimes.median ? gpuTimes : cpuTimes;
}

/** True if the bottleneck time explains the frame time. */
function passesCrossCheck(
	bottleneckMs: number,
	frameMs: number,
	refreshMs: number,
): boolean {
	const steps = Math.max(1, Math.ceil(bottleneckMs / refreshMs - EPSILON));
	return frameMs <= CROSS_CHECK * steps * refreshMs + EPSILON;
}

/** Picks the metric of a cell. Both engines need runs. */
export function compareCell(
	cell: CellData,
	refreshMs: number,
	force?: Metric,
): CellComparison {
	const frames = {
		three: frameTimes(cell.three),
		babylon: frameTimes(cell.babylon),
	};
	const three = bottleneck(cell.three);
	const babylon = bottleneck(cell.babylon);
	if (
		force !== "frame-time" &&
		three &&
		babylon &&
		passesCrossCheck(three.median, frames.three.median, refreshMs) &&
		passesCrossCheck(babylon.median, frames.babylon.median, refreshMs)
	) {
		return {
			metric: "bottleneck",
			values: { three, babylon },
			inconclusive: false,
		};
	}
	return {
		metric: "frame-time",
		values: frames,
		inconclusive: isGridInconclusive(
			cell.three.dtMs.flat(),
			cell.babylon.dtMs.flat(),
			refreshMs,
		),
	};
}

/** Engine that is at least 10 % lower, by medians alone. */
function clearlyLower({
	values,
	inconclusive,
}: CellComparison): EngineName | null {
	if (inconclusive) return null;
	const { three, babylon } = values;
	if (three.median <= WIN_RATIO * babylon.median + EPSILON) return "three";
	if (babylon.median <= WIN_RATIO * three.median + EPSILON) return "babylon";
	return null;
}

function cellWinner(comparison: CellComparison): EngineName | "tie" {
	const winner = clearlyLower(comparison);
	if (!winner) return "tie";
	const loser = winner === "three" ? "babylon" : "three";
	const { values } = comparison;
	return values[winner].max < values[loser].min ? winner : "tie";
}

function isComplete(cell: EngineCell): boolean {
	return (
		cell.dtMs.length >= RUNS_PER_CELL &&
		cell.gpuMs.length >= RUNS_PER_CELL &&
		cell.probeCredible !== null
	);
}

/** Rates one path at 800 figures. `large` is the same path with 2000 figures. */
export function evaluateCell(
	cell: CellData,
	large: CellData,
	refreshMs: number,
): CellResult {
	const open: CellResult = {
		outcome: "incomplete",
		metric: null,
		figures: 800,
		values: null,
		goal: { three: null, babylon: null },
	};
	const { three, babylon } = cell;
	if (three.failedToStart && babylon.failedToStart) {
		return { ...open, outcome: "dropped" };
	}
	if (three.failedToStart || babylon.failedToStart) {
		return { ...open, outcome: three.failedToStart ? "babylon" : "three" };
	}
	if (!isComplete(three) || !isComplete(babylon)) return open;

	const small = compareCell(cell, refreshMs);
	const reaches = (engine: EngineName) =>
		small.values[engine].median <= GOAL_MS + EPSILON;
	const goal = { three: reaches("three"), babylon: reaches("babylon") };
	if (!small.inconclusive) {
		return {
			outcome: cellWinner(small),
			metric: small.metric,
			figures: 800,
			values: small.values,
			goal,
		};
	}
	if (ENGINES.some((name) => large[name].dtMs.length < RUNS_PER_CELL)) {
		return { ...open, metric: small.metric, values: small.values, goal };
	}
	const next = compareCell(large, refreshMs, "frame-time");
	return {
		outcome: cellWinner(next),
		metric: next.metric,
		figures: 2000,
		values: next.values,
		goal,
	};
}

export interface DecisionInput {
	cells: Record<GraphicsPath, CellResult>;
	/** Intel UHD, WebGL2, 2000 figures. `null` if not measured. */
	largeWebgl2: CellComparison | null;
	/** Minified and gzipped scripts. `null` if not built. */
	packageBytes: Record<EngineName, number> | null;
	/** Engines that miss a requirement of section 7.1. */
	excluded?: readonly EngineName[];
}

export type DecisionRule =
	| "required"
	| "incomplete"
	| "both-cells"
	| "goals"
	| "cells"
	| "large-webgl2"
	| "package"
	| "default";

export interface Decision {
	/** `null` if both engines are out or measurements are missing. */
	winner: EngineName | null;
	rule: DecisionRule;
}

export function decide({
	cells,
	largeWebgl2,
	packageBytes,
	excluded = [],
}: DecisionInput): Decision {
	if (excluded.length > 0) {
		const left = ENGINES.filter((engine) => !excluded.includes(engine));
		return { winner: left[0] ?? null, rule: "required" };
	}
	const results = [cells.webgpu, cells.webgl2];
	const incomplete: Decision = { winner: null, rule: "incomplete" };
	if (results.some(({ outcome }) => outcome === "incomplete")) {
		return incomplete;
	}

	const more = (
		count: (cell: CellResult, engine: EngineName) => boolean,
	): EngineName | null => {
		const total = (engine: EngineName) =>
			results.filter((cell) => count(cell, engine)).length;
		const lead = total("three") - total("babylon");
		return lead === 0 ? null : lead > 0 ? "three" : "babylon";
	};
	const both = ENGINES.find((engine) =>
		results.every(({ outcome }) => outcome === engine),
	);
	if (both) return { winner: both, rule: "both-cells" };
	const goals = more((cell, engine) => cell.goal[engine] === true);
	if (goals) return { winner: goals, rule: "goals" };
	const won = more((cell, engine) => cell.outcome === engine);
	if (won) return { winner: won, rule: "cells" };
	if (!largeWebgl2) return incomplete;
	const lower = clearlyLower(largeWebgl2);
	if (lower) return { winner: lower, rule: "large-webgl2" };
	if (!packageBytes) return incomplete;
	const difference = packageBytes.three - packageBytes.babylon;
	if (Math.abs(difference) >= PACKAGE_BYTES) {
		return { winner: difference < 0 ? "three" : "babylon", rule: "package" };
	}
	return { winner: "three", rule: "default" };
}
