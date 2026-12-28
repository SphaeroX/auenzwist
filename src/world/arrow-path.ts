/** Heights of an arrow as the simulation flies it. */

import { ARROW, type Snapshot } from "../sim/protocol";

export interface ArrowHeights {
	/** Metres above the water. */
	start: number;
	end: number;
	/** Above the straight line, half way. */
	apex: number;
}

/** The arc of the arrow `id`, which is number `index` in the list, or `null` without one. */
export function arrowHeights(
	{ war }: Snapshot,
	index: number,
	id: number,
): ArrowHeights | null {
	if (!war || index >= war.arrowCount) return null;
	const at = index * ARROW.stride;
	if (war.arrows[at + ARROW.id] !== id) return null;
	const meters = (part: number) => (war.arrows[at + part] as number) / 100;
	return {
		start: meters(ARROW.start),
		end: meters(ARROW.end),
		apex: meters(ARROW.apex),
	};
}
