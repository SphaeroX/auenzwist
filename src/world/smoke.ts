/** Smoke over damaged buildings: a column of puffs that has to be read from afar. */

import { mix, smoothstep } from "./noise";

export interface Plume {
	/** Puffs at the same time. More are denser but cost more of the picture. */
	puffs: number;
	/** Metres from the fire to where the last puff fades. */
	height: number;
	/** Metres across a new puff and an old one. */
	narrow: number;
	wide: number;
	/** Opacity of a puff at its densest. */
	strength: number;
}

export interface Puff {
	/** 0 new, 1 gone. */
	age: number;
	/** Metres above the fire and with the wind. */
	rise: number;
	drift: number;
	width: number;
	/** Brightness. */
	tone: number;
	alpha: number;
}

/** Lives of a puff per second. */
const PACE = 0.13;
/** Soot at the fire, ash above: dark against meadow and stone, pale against dark roofs. */
const SOOT = 0.13;
const ASH = 0.4;

/** `size` is the edge of the building in tiles. */
export function plumeOf(size: number, burns: boolean): Plume {
	const large = 1 + 0.15 * (size - 2);
	return {
		puffs: 12,
		height: 11 * large,
		narrow: 2 * large,
		wide: 5 * large,
		strength: burns ? 1 : 0.92,
	};
}

/** Puff number `i`; `seed` sets fires apart from each other. */
export function puffOf(
	{ puffs, height, narrow, wide, strength }: Plume,
	seconds: number,
	i: number,
	seed: number,
): Puff {
	const age = (seconds * PACE + i / puffs + seed * 0.37) % 1;
	return {
		age,
		rise: age * height,
		drift: age * age * height * 0.75,
		width: mix(narrow, wide, age),
		tone: mix(SOOT, ASH, age),
		alpha: strength * smoothstep(0, 0.1, age) * (1 - age) ** 0.8,
	};
}
