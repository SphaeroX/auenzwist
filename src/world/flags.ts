/** Flags that tell the owner from afar, and the wind that moves them, smoke and dust. */

import type { SpriteLayers } from "./sprites";

export const WIND = [0.94, 0, 0.34] as const;
export const ACROSS_WIND = [-0.34, 0, 0.94] as const;
const UP = [0, 1, 0] as const;

/** Hangs a flag at the top of a pole. */
export function hoistFlag(
	sprites: SpriteLayers,
	owner: number,
	x: number,
	y: number,
	z: number,
	/** From the eye, in metres. */
	distance: number,
): void {
	// Flags grow a little with the distance: they tell the owner.
	const size = 1 + Math.min(0.8, distance / 260);
	sprites.flags.add(
		owner === 0 ? "cloth0" : "cloth1",
		x + WIND[0] * 1.15 * size,
		y - 0.72 * size,
		z + WIND[2] * 1.15 * size,
		WIND,
		2.3 * size,
		UP,
		1.45 * size,
		1.05,
		1.05,
		1.05,
		1,
		ACROSS_WIND,
	);
}
