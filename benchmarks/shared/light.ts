/** Sun, sky and the fixed shadow volume: research document, section 6.1. */

import { type ColorSpace, convertColor, convertRgb, type Rgb } from "./color";
import type { Vec3 } from "./skeleton";
import { TERRAIN } from "./terrain";

export interface ShadowVolume {
	/** Orthographic light camera, looking at the origin along `-toSun`, up vector +y. */
	position: Vec3;
	target: Vec3;
	/** Axes of the shadow map in world space. The volume is symmetric around them. */
	right: Vec3;
	up: Vec3;
	halfWidth: number;
	halfHeight: number;
	near: number;
	far: number;
	/** Shift along the light direction that hides self-shadowing, in metres. */
	biasMeters: number;
	/** `biasMeters / (far - near)`. Positive means less shadow; each engine sets its own sign. */
	depthBias: number;
}

/**
 * Diffuse light reflected by a surface, without any factor of pi:
 * `albedo * (sun * max(0, dot(n, toSun)) * lit + mix(ground, sky, dot(n, up) * 0.5 + 0.5))`.
 * Strengths are part of the colors. All colors are in the color space of the scene.
 */
export interface SceneLight {
	/** Unit vector from the scene towards the sun. */
	toSun: Vec3;
	sun: Rgb;
	sky: Rgb;
	ground: Rgb;
	shadow: ShadowVolume;
}

/** Highest point the shadow volume has to contain, roofs included. */
const CEILING = 24;
const SUN_STRENGTH = 0.85;
const SKY_STRENGTH = 0.45;
const BIAS_METERS = 0.25;

export function clearColor(space: ColorSpace): Rgb {
	return convertColor("#c3d3e0", space);
}

function dimmed(hex: string, strength: number, space: ColorSpace): Rgb {
	const [r, g, b] = convertColor(hex, "srgb");
	return convertRgb([r * strength, g * strength, b * strength], space);
}

export function createLight(space: ColorSpace): SceneLight {
	const length = Math.hypot(0.5, 1, 0.3);
	const sun: Vec3 = [0.5 / length, 1 / length, 0.3 / length];
	const flat = Math.hypot(sun[0], sun[2]);
	// right = normalize(cross(+y, sun)), up = cross(sun, right)
	const right: Vec3 = [sun[2] / flat, 0, -sun[0] / flat];
	const up: Vec3 = [
		sun[1] * right[2],
		sun[2] * right[0] - sun[0] * right[2],
		-sun[1] * right[0],
	];

	const reach = (axis: Vec3): [low: number, high: number] => {
		const side = (TERRAIN.size / 2) * (Math.abs(axis[0]) + Math.abs(axis[2]));
		const floor = -TERRAIN.amplitude * axis[1];
		const ceiling = CEILING * axis[1];
		return [Math.min(floor, ceiling) - side, Math.max(floor, ceiling) + side];
	};
	const margin = 1;
	const half = (axis: Vec3): number =>
		Math.max(...reach(axis).map(Math.abs)) + margin;
	const [lowest, highest] = reach(sun);
	const distance = highest + 2 * margin;
	const near = margin;
	const far = distance - lowest + margin;
	return {
		toSun: sun,
		sun: dimmed("#fff3e1", SUN_STRENGTH, space),
		sky: dimmed("#d4e7ff", SKY_STRENGTH, space),
		ground: dimmed("#ada68e", SKY_STRENGTH, space),
		shadow: {
			position: [sun[0] * distance, sun[1] * distance, sun[2] * distance],
			target: [0, 0, 0],
			right,
			up,
			halfWidth: half(right),
			halfHeight: half(up),
			near,
			far,
			biasMeters: BIAS_METERS,
			depthBias: BIAS_METERS / (far - near),
		},
	};
}
