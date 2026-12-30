/** Colors by which both houses are told apart. */

import {
	type House,
	type Houses,
	HUMAN,
	STANDARD_HOUSES,
} from "../sim/protocol";
import { mix, smoothstep } from "./noise";

type Cloth = readonly [number, number, number];

/** Dyed cloth: as on the crests from near, lighter from afar so that it still tells the houses apart. */
const HOUSE_CLOTH: Record<House, { near: Cloth; far: Cloth }> = {
	// Not lighter but stronger from afar: a light green would vanish on the meadows.
	garbenau: {
		near: [0x34 / 255, 0x4d / 255, 0x24 / 255],
		far: [0.17, 0.36, 0.15],
	},
	sturmhut: {
		near: [0x5e / 255, 0x21 / 255, 0x1b / 255],
		far: [0.6, 0.18, 0.14],
	},
	binsenfurt: {
		near: [0x26 / 255, 0x3a / 255, 0x50 / 255],
		far: [0.2, 0.33, 0.52],
	},
	// Bleached cloth: the undyed one of the residents is yellow, and mail is darker and blue.
	quendelstein: { near: [0.8, 0.8, 0.8], far: [0.89, 0.9, 0.92] },
};

/** Undyed and plant-dyed cloth of the residents. */
export const PLAIN_CLOTH: readonly (readonly [number, number, number])[] = [
	[0.85, 0.74, 0.54],
	[0.64, 0.6, 0.4],
	[0.72, 0.47, 0.3],
	[0.52, 0.6, 0.42],
	[0.92, 0.86, 0.72],
];

/** `distance` of the eye in metres. */
export function clothOf(
	owner: number,
	distance: number,
	{ own, foe }: Houses = STANDARD_HOUSES,
): Cloth {
	const { near, far } = HOUSE_CLOTH[owner === HUMAN ? own : foe];
	const share = smoothstep(70, 210, distance);
	return [
		mix(near[0], far[0], share),
		mix(near[1], far[1], share),
		mix(near[2], far[2], share),
	];
}

/** Painted wood of the shields on the walls. */
const SHIELDS: Record<House, Cloth> = {
	garbenau: [0.17, 0.27, 0.11],
	sturmhut: [0.42, 0.1, 0.08],
	binsenfurt: [0.1, 0.2, 0.36],
	quendelstein: [0.72, 0.7, 0.65],
};

export const shieldOf = (owner: number, { own, foe }: Houses): Cloth =>
	SHIELDS[owner === HUMAN ? own : foe];
