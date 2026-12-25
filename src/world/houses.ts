/** Colors by which both houses are told apart. Index = player. */

import { mix, smoothstep } from "./noise";

type Cloth = readonly [number, number, number];

/** Dyed cloth as on the crests. */
const CREST_CLOTH: readonly (readonly [number, number, number])[] = [
	[0x26 / 255, 0x3a / 255, 0x50 / 255],
	[0x5e / 255, 0x21 / 255, 0x1b / 255],
];
/** Lighter, so that it still tells the houses apart from far away. */
export const HOUSE_CLOTH: readonly (readonly [number, number, number])[] = [
	[0.2, 0.33, 0.52],
	[0.6, 0.18, 0.14],
];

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
): readonly [number, number, number] {
	const near = CREST_CLOTH[owner === 0 ? 0 : 1] as Cloth;
	const far = HOUSE_CLOTH[owner === 0 ? 0 : 1] as Cloth;
	const share = smoothstep(70, 210, distance);
	return [
		mix(near[0], far[0], share),
		mix(near[1], far[1], share),
		mix(near[2], far[2], share),
	];
}
