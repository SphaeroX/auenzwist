/** Meshes of the ground and of the water surface. */

import { METERS_PER_TILE } from "../sim/protocol";
import { type Ground, MARGIN, SAMPLES_PER_TILE } from "./ground";
import { lightGrid } from "./light-grid";
import type { ModelMesh } from "./model-builder";
import type { River } from "./river";
import { LAYER_METERS, layerIndex } from "./surface-layers";

/** Cells per side of a chunk. */
const CHUNK = 64;
const CELL = METERS_PER_TILE / SAMPLES_PER_TILE;

export interface LandChunk {
	mesh: ModelMesh;
	/** Position in the picture of the whole ground. */
	uvs: Float32Array<ArrayBuffer>;
	/** Bounding sphere in metres. */
	x: number;
	y: number;
	z: number;
	radius: number;
}

const heightOf = (ground: Ground, column: number, row: number): number =>
	ground.samples[
		Math.min(ground.rows - 1, Math.max(0, row)) * ground.side +
			Math.min(ground.side - 1, Math.max(0, column))
	] as number;

/** Bends of the land that weak graphics leave out: metres in height, change of the slope. */
const LEVEL_WITHIN = 0.03;
const SLOPE_WITHIN = 0.05;

/** `lightness` above 0 saves triangles where the land is level; 1 is hardly visible. */
export function terrainChunks(ground: Ground, lightness = 0): LandChunk[] {
	const chunks: LandChunk[] = [];
	for (let top = 0; top < ground.rows - 1; top += CHUNK) {
		for (let left = 0; left < ground.side - 1; left += CHUNK) {
			chunks.push(terrainChunk(ground, left, top, lightness));
		}
	}
	return chunks;
}

function terrainChunk(
	ground: Ground,
	left: number,
	top: number,
	lightness: number,
): LandChunk {
	const columns = Math.min(CHUNK, ground.side - 1 - left);
	const rows = Math.min(CHUNK, ground.rows - 1 - top);
	const count = (columns + 1) * (rows + 1);
	const positions = new Float32Array(count * 3);
	const normals = new Float32Array(count * 3);
	const uvs = new Float32Array(count * 2);
	const details = new Float32Array(count * 4);
	const layer = layerIndex("earth");
	let low = Number.POSITIVE_INFINITY;
	let high = Number.NEGATIVE_INFINITY;
	let i = 0;
	for (let r = 0; r <= rows; r++) {
		for (let c = 0; c <= columns; c++, i++) {
			const column = left + c;
			const row = top + r;
			const x = column * CELL - MARGIN * METERS_PER_TILE;
			const z = row * CELL - MARGIN * METERS_PER_TILE;
			const y = heightOf(ground, column, row);
			low = Math.min(low, y);
			high = Math.max(high, y);
			positions.set([x, y, z], i * 3);
			const slopeX =
				heightOf(ground, column - 1, row) - heightOf(ground, column + 1, row);
			const slopeZ =
				heightOf(ground, column, row - 1) - heightOf(ground, column, row + 1);
			const length = Math.hypot(slopeX, 2 * CELL, slopeZ);
			normals.set(
				[slopeX / length, (2 * CELL) / length, slopeZ / length],
				i * 3,
			);
			uvs.set([column / (ground.side - 1), row / (ground.rows - 1)], i * 2);
			const meters = LAYER_METERS.earth;
			details.set([x / meters, z / meters, layer, 0], i * 4);
		}
	}
	const x = (left + columns / 2) * CELL - MARGIN * METERS_PER_TILE;
	const z = (top + rows / 2) * CELL - MARGIN * METERS_PER_TILE;
	const bend = (point: number, a: number, b: number): number => {
		const off = (values: Float32Array, axis: number): number =>
			Math.abs(
				(values[point * 3 + axis] as number) -
					((values[a * 3 + axis] as number) +
						(values[b * 3 + axis] as number)) /
						2,
			);
		return (
			Math.max(
				off(positions, 1) / LEVEL_WITHIN,
				off(normals, 0) / SLOPE_WITHIN,
				off(normals, 2) / SLOPE_WITHIN,
			) / lightness
		);
	};
	const isLight = lightness > 0 && columns === CHUNK && rows === CHUNK;
	return {
		mesh: {
			positions,
			normals,
			colors: new Float32Array(count * 4).fill(1),
			details,
			indices: isLight ? lightGrid(CHUNK, bend) : gridIndices(columns, rows),
		},
		uvs,
		x,
		y: (low + high) / 2,
		z,
		radius: Math.hypot(columns * CELL, high - low, rows * CELL) / 2,
	};
}

function gridIndices(columns: number, rows: number): Uint16Array<ArrayBuffer> {
	const indices = new Uint16Array(columns * rows * 6);
	let at = 0;
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const a = r * (columns + 1) + c;
			const b = a + columns + 1;
			indices.set([a, b, a + 1, a + 1, b, b + 1], at);
			at += 6;
		}
	}
	return indices;
}

/** Metres along and across the river that one repetition of the waves covers. */
const WAVES_ALONG = 30;
const WAVES_ACROSS = 9;

export interface WaterChunk {
	mesh: ModelMesh;
	/** Bounding sphere in metres. */
	x: number;
	z: number;
	radius: number;
}

/** The surface in pieces as large as those of the ground. Pieces without water are left out. */
export function waterChunks(ground: Ground, river: River): WaterChunk[] {
	const chunks: WaterChunk[] = [];
	const metres = (cells: number) => cells * CELL - MARGIN * METERS_PER_TILE;
	for (let top = 0; top < ground.rows - 1; top += CHUNK) {
		for (let left = 0; left < ground.side - 1; left += CHUNK) {
			const right = Math.min(ground.side - 1, left + CHUNK);
			const bottom = Math.min(ground.rows - 1, top + CHUNK);
			const mesh = waterPiece(ground, river, left, top, right, bottom);
			if (mesh.indices.length === 0) continue;
			chunks.push({
				mesh,
				x: metres((left + right) / 2),
				z: metres((top + bottom) / 2),
				radius: (Math.hypot(right - left, bottom - top) * CELL) / 2,
			});
		}
	}
	return chunks;
}

/** The whole surface in one mesh, for small lands. */
export function waterMesh(ground: Ground, river: River): ModelMesh {
	return waterPiece(
		ground,
		river,
		0,
		0,
		river.side * SAMPLES_PER_TILE,
		river.rows * SAMPLES_PER_TILE,
	);
}

/**
 * Cells from `left` and `top` to before `right` and `bottom`. `details` hold the wave
 * coordinates along and across, and the depth in metres.
 */
function waterPiece(
	ground: Ground,
	river: River,
	left: number,
	top: number,
	right: number,
	bottom: number,
): ModelMesh {
	const positions: number[] = [];
	const details: number[] = [];
	const indices: number[] = [];
	const vertices = new Map<number, number>();
	const vertex = (column: number, row: number): number => {
		const key = row * ground.side + column;
		const known = vertices.get(key);
		if (known !== undefined) return known;
		const x = column / SAMPLES_PER_TILE - MARGIN;
		const y = row / SAMPLES_PER_TILE - MARGIN;
		positions.push(x * METERS_PER_TILE, 0, y * METERS_PER_TILE);
		details.push(
			(river.along(x, y) * METERS_PER_TILE) / WAVES_ALONG,
			(river.across(x, y) * METERS_PER_TILE) / WAVES_ACROSS,
			-heightOf(ground, column, row),
			0,
		);
		const index = positions.length / 3 - 1;
		vertices.set(key, index);
		return index;
	};
	for (let row = top; row < bottom; row++) {
		for (let column = left; column < right; column++) {
			if (
				!river.covers(
					Math.floor(column / SAMPLES_PER_TILE),
					Math.floor(row / SAMPLES_PER_TILE),
				)
			) {
				continue;
			}
			const a = vertex(column, row);
			const b = vertex(column, row + 1);
			const c = vertex(column + 1, row);
			indices.push(a, b, c, c, b, vertex(column + 1, row + 1));
		}
	}
	const count = positions.length / 3;
	return {
		positions: Float32Array.from(positions),
		normals: Float32Array.from({ length: count * 3 }, (_, i) =>
			i % 3 === 1 ? 1 : 0,
		),
		colors: new Float32Array(count * 4).fill(1),
		details: Float32Array.from(details),
		indices: Uint16Array.from(indices),
	};
}
