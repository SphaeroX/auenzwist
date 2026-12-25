/**
 * Colors of the measurement scene. The scene data holds one set of values, in the space the
 * engine lights in: Three.js calculates in linear light, Babylon's StandardMaterial on
 * encoded sRGB values.
 */

export type ColorSpace = "srgb" | "linear";
export type Rgb = [r: number, g: number, b: number];

export function srgbToLinear(value: number): number {
	return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Converts sRGB values in [0, 1]. */
export function convertRgb(
	color: readonly [number, number, number],
	space: ColorSpace,
): Rgb {
	if (space === "srgb") return [...color];
	return [
		srgbToLinear(color[0]),
		srgbToLinear(color[1]),
		srgbToLinear(color[2]),
	];
}

/** Converts `#rrggbb`. */
export function convertColor(hex: string, space: ColorSpace): Rgb {
	const value = Number.parseInt(hex.slice(1), 16);
	return convertRgb(
		[
			((value >> 16) & 255) / 255,
			((value >> 8) & 255) / 255,
			(value & 255) / 255,
		],
		space,
	);
}
