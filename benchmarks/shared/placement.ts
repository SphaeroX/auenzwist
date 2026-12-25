/** Where the figures stand and what they do: research document, section 6.1. */

import { type ColorSpace, convertColor, type Rgb } from "./color";
import { createRandom, SCENE_SEED, SEED_OFFSET } from "./random";
import { ANIMATION } from "./skeleton";
import { terrainHeight } from "./terrain";

const FIRST_ROW = 18;
const SPACING = 1.5;
/** 28 degrees in radians, with the digits of the measuring plan. */
const HALF_ANGLE = 0.48869;
const CAMERA_FOOT_Z = 100;

/** Figures walk on the spot and sway this far along their heading, one cycle per second. */
export const SWAY_METERS = 0.2;

/**
 * Tint per house: Garbenau, Sturmhut, Binsenfurt, Quendelstein. Lighter than the cloth
 * colors of the design system, because the tint also multiplies steel and skin.
 */
const HOUSE_TINTS = ["#cfdcae", "#f29a8c", "#9fbde4", "#f7eedb"] as const;
export const HOUSE_COUNT = HOUSE_TINTS.length;

export function houseTint(house: number, space: ColorSpace): Rgb {
	const tint = HOUSE_TINTS[house];
	if (!tint) throw new RangeError(`Unknown house ${house}`);
	return convertColor(tint, space);
}

export interface Placement {
	count: number;
	/** Base position in metres. */
	x: Float64Array;
	y: Float64Array;
	z: Float64Array;
	/** Heading in radians around y, 0 looks along -z. */
	yaw: Float64Array;
	clip: Uint8Array;
	/** Start frame within the clip. */
	phase: Uint8Array;
	house: Uint8Array;
}

/** Number of figures in a row at distance `d` metres. */
export function rowSlots(d: number): number {
	return Math.floor((2 * HALF_ANGLE * d) / SPACING) + 1;
}

export function createPlacement(count: number): Placement {
	const sequence = (offset: number) => createRandom(SCENE_SEED + offset);
	const clips = sequence(SEED_OFFSET.clip);
	const phases = sequence(SEED_OFFSET.phase);
	const houses = sequence(SEED_OFFSET.house);
	const yaws = sequence(SEED_OFFSET.yaw);
	const placement: Placement = {
		count,
		x: new Float64Array(count),
		y: new Float64Array(count),
		z: new Float64Array(count),
		yaw: new Float64Array(count),
		clip: new Uint8Array(count),
		phase: new Uint8Array(count),
		house: new Uint8Array(count),
	};
	let distance = FIRST_ROW;
	let slots = rowSlots(distance);
	let slot = 0;
	for (let i = 0; i < count; i++) {
		if (slot === slots) {
			distance += SPACING;
			slots = rowSlots(distance);
			slot = 0;
		}
		const angle = ((slot - (slots - 1) / 2) * SPACING) / distance;
		const x = distance * Math.sin(angle);
		const z = CAMERA_FOOT_Z - distance * Math.cos(angle);
		placement.x[i] = x;
		placement.y[i] = terrainHeight(x, z);
		placement.z[i] = z;
		placement.yaw[i] = 2 * Math.PI * yaws.next();
		placement.clip[i] = Math.floor(ANIMATION.clips * clips.next());
		placement.phase[i] = Math.floor(ANIMATION.framesPerClip * phases.next());
		placement.house[i] = Math.floor(HOUSE_COUNT * houses.next());
		slot++;
	}
	return placement;
}
