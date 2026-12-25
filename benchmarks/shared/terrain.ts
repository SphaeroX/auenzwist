/** Terrain of the measurement scene: research document, section 6.1. */

import { type ColorSpace, convertRgb } from "./color";
import type { StaticMesh } from "./mesh";

export const TERRAIN = {
	/** Edge length in metres, centred on the origin. */
	size: 256,
	cells: 128,
	amplitude: 1.5,
	wavelengthX: 64,
	wavelengthZ: 96,
} as const;

const KX = (2 * Math.PI) / TERRAIN.wavelengthX;
const KZ = (2 * Math.PI) / TERRAIN.wavelengthZ;
/** Meadow in the hollows and on the ridges, encoded sRGB. */
const LOW: [number, number, number] = [0.33, 0.4, 0.21];
const HIGH: [number, number, number] = [0.52, 0.53, 0.31];

export function terrainHeight(x: number, z: number): number {
	return TERRAIN.amplitude * Math.sin(KX * x) * Math.cos(KZ * z);
}

export function createTerrain(space: ColorSpace): StaticMesh {
	const { size, cells, amplitude } = TERRAIN;
	const side = cells + 1;
	const positions = new Float32Array(side * side * 3);
	const normals = new Float32Array(side * side * 3);
	const colors = new Float32Array(side * side * 4);
	const indices = new Uint16Array(cells * cells * 6);
	let vertex = 0;
	let index = 0;
	for (let row = 0; row < side; row++) {
		for (let column = 0; column < side; column++) {
			const x = (column / cells - 0.5) * size;
			const z = (row / cells - 0.5) * size;
			const height = terrainHeight(x, z);
			positions.set([x, height, z], vertex * 3);

			const slopeX = amplitude * KX * Math.cos(KX * x) * Math.cos(KZ * z);
			const slopeZ = -amplitude * KZ * Math.sin(KX * x) * Math.sin(KZ * z);
			const length = Math.hypot(slopeX, 1, slopeZ);
			normals.set([-slopeX / length, 1 / length, -slopeZ / length], vertex * 3);

			const blend = height / amplitude / 2 + 0.5;
			const mix = (channel: 0 | 1 | 2): number =>
				LOW[channel] + (HIGH[channel] - LOW[channel]) * blend;
			colors.set(
				[...convertRgb([mix(0), mix(1), mix(2)], space), 1],
				vertex * 4,
			);

			if (row < cells && column < cells) {
				const below = vertex + side;
				indices.set(
					[vertex, below, vertex + 1, vertex + 1, below, below + 1],
					index,
				);
				index += 6;
			}
			vertex++;
		}
	}
	return { positions, normals, colors, indices };
}
