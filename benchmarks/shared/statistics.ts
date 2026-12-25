/** Definitions: docs/research/Task_03-engine-measurement.md, sections 2, 7.2 and 8.1. */

/** Share of frames on one multiple of the refresh interval that counts as "locked". */
const GRID_LOCK_SHARE = 0.9;
/** A mean frame time up to this multiple of the refresh interval counts as capped. */
const CAP_TOLERANCE = 1.05;

export interface PercentileOptions {
	/** Work times may round down to 0, frame times may not. */
	allowZero?: boolean;
}

function assertTimes(values: ArrayLike<number>, allowZero = false): void {
	if (values.length === 0) throw new RangeError("No times given");
	for (let i = 0; i < values.length; i++) {
		const value = values[i] as number;
		if (!Number.isFinite(value) || value < 0 || (value === 0 && !allowZero)) {
			throw new RangeError(`Invalid time ${value} at index ${i}`);
		}
	}
}

function assertRefresh(refreshMs: number): void {
	if (!Number.isFinite(refreshMs) || refreshMs <= 0) {
		throw new RangeError(`Invalid refresh interval ${refreshMs}`);
	}
}

/** Mean in the unit of the input. */
export function mean(values: ArrayLike<number>): number {
	assertTimes(values);
	let sum = 0;
	for (let i = 0; i < values.length; i++) sum += values[i] as number;
	return sum / values.length;
}

/** Mean frame rate in frames per second from frame times in ms. */
export function meanFps(dtMs: ArrayLike<number>): number {
	return 1000 / mean(dtMs);
}

/** Frame rate over the slowest 1 % of frames, at least one frame. */
export function onePercentLowFps(dtMs: ArrayLike<number>): number {
	assertTimes(dtMs);
	const sorted = Float64Array.from(dtMs).sort();
	const count = Math.max(1, Math.ceil(sorted.length / 100));
	return 1000 / mean(sorted.subarray(sorted.length - count));
}

/** Percentile by nearest rank, `p` in (0, 100]. */
export function percentile(
	values: ArrayLike<number>,
	p: number,
	options: PercentileOptions = {},
): number {
	assertTimes(values, options.allowZero);
	if (!(p > 0 && p <= 100)) throw new RangeError(`Invalid percentage ${p}`);
	const sorted = Float64Array.from(values).sort();
	return sorted[Math.ceil((p * sorted.length) / 100) - 1] as number;
}

/** Share of frames per nearest multiple of the refresh interval. */
export function gridShares(
	dtMs: ArrayLike<number>,
	refreshMs: number,
): Record<number, number> {
	assertTimes(dtMs);
	assertRefresh(refreshMs);
	const counts: Record<number, number> = {};
	for (let i = 0; i < dtMs.length; i++) {
		const multiple = Math.round((dtMs[i] as number) / refreshMs);
		counts[multiple] = (counts[multiple] ?? 0) + 1;
	}
	for (const key of Object.keys(counts)) {
		const multiple = Number(key);
		counts[multiple] = (counts[multiple] as number) / dtMs.length;
	}
	return counts;
}

function lockedMultiple(
	dtMs: ArrayLike<number>,
	refreshMs: number,
): number | null {
	for (const [multiple, share] of Object.entries(gridShares(dtMs, refreshMs))) {
		if (share >= GRID_LOCK_SHARE) return Number(multiple);
	}
	return null;
}

/**
 * True if mean frame times say nothing about the difference between two engines:
 * both are capped by the display, or both are locked at most one multiple apart.
 */
export function isGridInconclusive(
	dtA: ArrayLike<number>,
	dtB: ArrayLike<number>,
	refreshMs: number,
): boolean {
	assertRefresh(refreshMs);
	const cap = CAP_TOLERANCE * refreshMs;
	if (mean(dtA) <= cap && mean(dtB) <= cap) return true;
	const a = lockedMultiple(dtA, refreshMs);
	const b = lockedMultiple(dtB, refreshMs);
	return a !== null && b !== null && Math.abs(a - b) <= 1;
}
