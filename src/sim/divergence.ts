/** Finds where two runs of the same match drift apart. */
import { PARTS, type Part } from "./protocol";

/** One list of `sim_checksums`: the step, then one sum for each of `PARTS`. */
type Checksums = ArrayLike<number>;

export interface Divergence {
	tick: number;
	parts: Part[];
}

/** The first step with a difference among those that both sides have, else `null`. */
export function firstDivergence(
	own: readonly Checksums[],
	other: readonly Checksums[],
): Divergence | null {
	const theirs = new Map(other.map((sums) => [sums[0], sums]));
	let first: Divergence | null = null;
	for (const sums of own) {
		const tick = sums[0] ?? 0;
		const against = theirs.get(tick);
		if (!against || (first && first.tick <= tick)) continue;
		const parts = PARTS.filter((_, at) => sums[at + 1] !== against[at + 1]);
		if (parts.length > 0) first = { tick, parts };
	}
	return first;
}
