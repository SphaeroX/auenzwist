/**
 * Moats as meshes: a flat band of water between low banks of earth. The land below stays as it
 * is, so that nobody who wades through sinks or floats. Rules: `Task_18-research.md`, section 10.
 */

import { METERS_PER_TILE, type Tile } from "../sim/protocol";
import type { ModelMesh } from "./model-builder";
import { createRandom } from "./noise";
import { layerIndex } from "./surface-layers";
import type { WayPoint } from "./ways";

/** Vertices per side of a tile. */
const FINE = 8;
const COARSE = 4;
/** Tiles per side of a piece. */
const PIECE = 16;
/** Half width of the water, and how far the bank reaches from the middle, in tiles. */
const WATER = 0.4;
const BANK = 0.62;
/** Metres. */
const DEPTH = 1.1;
const SURFACE = 0.16;
const RIM = 0.34;
/** Below the land, so that the edge of the bank does not hover. */
const SUNK = 0.12;
/** Metres for one repetition of the waves: smaller than those of the river. */
const WAVES = 11;
const EARTH_METERS = 5;

type HeightAt = (x: number, y: number) => number;
type Segment = readonly [WayPoint, WayPoint];

export interface MoatPiece {
	water: ModelMesh;
	bank: ModelMesh;
	/** Middle in metres. */
	x: number;
	y: number;
	z: number;
	radius: number;
}

const keyOf = (x: number, y: number): number => y * 4096 + x;
const middleOf = ({ x, y }: Tile): WayPoint => ({ x: x + 0.5, y: y + 0.5 });

/** From the middle of each tile to those of its neighbours, each once. Alone it is a point. */
function segmentsOf(tiles: readonly Tile[]): Segment[] {
	const known = new Set(tiles.map(({ x, y }) => keyOf(x, y)));
	const segments: Segment[] = [];
	for (const tile of tiles) {
		const from = middleOf(tile);
		segments.push([from, from]);
		for (const [dx, dy] of [
			[1, 0],
			[0, 1],
			[1, 1],
			[-1, 1],
		] as const) {
			const next = { x: tile.x + dx, y: tile.y + dy };
			if (known.has(keyOf(next.x, next.y)))
				segments.push([from, middleOf(next)]);
		}
	}
	return segments;
}

function distanceTo([from, to]: Segment, x: number, y: number): number {
	const [dx, dy] = [to.x - from.x, to.y - from.y];
	const length = dx * dx + dy * dy;
	const along = (x - from.x) * dx + (y - from.y) * dy;
	const share = length === 0 ? 0 : Math.min(1, Math.max(0, along / length));
	return Math.hypot(from.x + dx * share - x, from.y + dy * share - y);
}

const depthOf = (distance: number): number =>
	Math.max(-0.4, Math.min(DEPTH, ((WATER - distance) / 0.24) * DEPTH));

/** Height of the bank over the land: a rim between the water and the meadow. */
function bankOf(distance: number): number {
	const rim = 1 - Math.abs(distance - 0.47) / 0.12;
	return Math.max(0, rim) * (RIM + SUNK) - SUNK;
}

/** All moats that hold water, in pieces that the camera can leave out one by one. */
export function moatPieces(
	tiles: readonly Tile[],
	heightAt: HeightAt,
	isFine = true,
): MoatPiece[] {
	const groups = new Map<number, Segment[]>();
	for (const segment of segmentsOf(tiles)) {
		const x = Math.min(segment[0].x, segment[1].x) - BANK;
		const y = Math.min(segment[0].y, segment[1].y) - BANK;
		const right = Math.max(segment[0].x, segment[1].x) + BANK;
		const bottom = Math.max(segment[0].y, segment[1].y) + BANK;
		// Pieces beside it need it as well, or their edge would not fit.
		for (let j = Math.floor(y / PIECE); j <= Math.floor(bottom / PIECE); j++) {
			for (let i = Math.floor(x / PIECE); i <= Math.floor(right / PIECE); i++) {
				const key = keyOf(i + 1, j + 1);
				const group = groups.get(key);
				if (group) group.push(segment);
				else groups.set(key, [segment]);
			}
		}
	}
	return [...groups].flatMap(([key, segments]) => {
		const [left, top] = [(key % 4096) - 1, Math.floor(key / 4096) - 1];
		return pieceOf(segments, left, top, heightAt, isFine ? FINE : COARSE) ?? [];
	});
}

function pieceOf(
	segments: readonly Segment[],
	left: number,
	top: number,
	heightAt: HeightAt,
	steps: number,
): MoatPiece | null {
	const side = PIECE * steps + 1;
	const far = new Float32Array(side * side).fill(9);
	const place = (cell: number, start: number) => start * PIECE + cell / steps;
	for (const segment of segments) {
		const [from, to] = segment;
		const range = (a: number, b: number, start: number) => [
			Math.max(
				0,
				Math.floor((Math.min(a, b) - BANK - start * PIECE) * steps) - 1,
			),
			Math.min(
				side - 1,
				Math.ceil((Math.max(a, b) + BANK - start * PIECE) * steps) + 1,
			),
		];
		const [x0, x1] = range(from.x, to.x, left) as [number, number];
		const [y0, y1] = range(from.y, to.y, top) as [number, number];
		for (let row = y0; row <= y1; row++) {
			for (let column = x0; column <= x1; column++) {
				const at = row * side + column;
				const distance = distanceTo(
					segment,
					place(column, left),
					place(row, top),
				);
				far[at] = Math.min(far[at] as number, distance);
			}
		}
	}
	const sheet = (
		reach: number,
		heightOf: (distance: number) => number,
		detailOf: (x: number, y: number, distance: number) => number[],
		color: readonly number[],
	): ModelMesh => {
		const [positions, details, indices]: number[][] = [[], [], []];
		const vertices = new Map<number, number>();
		const vertex = (column: number, row: number): number => {
			const at = row * side + column;
			const known = vertices.get(at);
			if (known !== undefined) return known;
			const [x, y] = [place(column, left), place(row, top)];
			const distance = far[at] as number;
			(positions as number[]).push(
				x * METERS_PER_TILE,
				heightAt(x, y) + heightOf(distance),
				y * METERS_PER_TILE,
			);
			(details as number[]).push(...detailOf(x, y, distance));
			vertices.set(at, vertices.size);
			return vertices.size - 1;
		};
		for (let row = 0; row < side - 1; row++) {
			for (let column = 0; column < side - 1; column++) {
				const at = row * side + column;
				const corners = [at, at + 1, at + side, at + side + 1];
				if (!corners.some((corner) => (far[corner] as number) < reach))
					continue;
				const a = vertex(column, row);
				const b = vertex(column, row + 1);
				const c = vertex(column + 1, row);
				(indices as number[]).push(a, b, c, c, b, vertex(column + 1, row + 1));
			}
		}
		return {
			positions: Float32Array.from(positions as number[]),
			normals: normalsOf(positions as number[], indices as number[]),
			colors: Float32Array.from(
				{ length: vertices.size * 4 },
				(_, i) => color[i % 4] as number,
			),
			details: Float32Array.from(details as number[]),
			indices: Uint16Array.from(indices as number[]),
		};
	};
	const water = sheet(
		WATER,
		() => SURFACE,
		(x, y, distance) => [
			(x * METERS_PER_TILE) / WAVES,
			(y * METERS_PER_TILE) / WAVES,
			depthOf(distance),
			0,
		],
		[1, 1, 1, 1],
	);
	if (water.indices.length === 0) return null;
	const bank = sheet(
		BANK,
		bankOf,
		(x, y) => [
			(x * METERS_PER_TILE) / EARTH_METERS,
			(y * METERS_PER_TILE) / EARTH_METERS,
			layerIndex("earth"),
			0,
		],
		[0.62, 0.5, 0.38, 1],
	);
	const [x, z] = [left, top].map((start) => (start + 0.5) * PIECE) as [
		number,
		number,
	];
	return {
		water,
		bank,
		x: x * METERS_PER_TILE,
		y: heightAt(x, z),
		z: z * METERS_PER_TILE,
		radius: ((PIECE + 2) * METERS_PER_TILE) / Math.SQRT2,
	};
}

function normalsOf(
	positions: readonly number[],
	indices: readonly number[],
): Float32Array<ArrayBuffer> {
	const normals = new Float32Array(positions.length);
	const at = (index: number, axis: number) =>
		positions[index * 3 + axis] as number;
	for (let i = 0; i < indices.length; i += 3) {
		const [a, b, c] = indices.slice(i, i + 3) as [number, number, number];
		const u = [0, 1, 2].map((axis) => at(b, axis) - at(a, axis));
		const v = [0, 1, 2].map((axis) => at(c, axis) - at(a, axis));
		const [ux, uy, uz] = u as [number, number, number];
		const [vx, vy, vz] = v as [number, number, number];
		const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
		for (const corner of [a, b, c]) {
			for (const [axis, value] of normal.entries()) {
				normals[corner * 3 + axis] =
					(normals[corner * 3 + axis] as number) + value;
			}
		}
	}
	for (let i = 0; i < normals.length; i += 3) {
		const [x, y, z] = normals.subarray(i, i + 3) as unknown as [
			number,
			number,
			number,
		];
		const length = Math.hypot(x, y, z) || 1;
		normals.set([x / length, y / length, z / length], i);
	}
	return normals;
}

export interface Reed extends WayPoint {
	/** Radians. */
	turn: number;
	scale: number;
}

/** Reeds at the edge of the water, always at the same places. */
export function reedsOf(tiles: readonly Tile[]): Reed[] {
	const segments = segmentsOf(tiles);
	const reeds: Reed[] = [];
	for (const [from, to] of segments) {
		const [dx, dy] = [to.x - from.x, to.y - from.y];
		const length = Math.hypot(dx, dy);
		if (length === 0) continue;
		const random = createRandom(keyOf(from.x * 2, from.y * 2) + dx * 3 + dy);
		for (const side of [-1, 1]) {
			const [chance, along, out, turn, size] = Array.from(
				{ length: 5 },
				random,
			);
			if ((chance as number) > 0.45) continue;
			const share = along as number;
			const aside = (side * (0.32 + 0.07 * (out as number))) / length;
			const x = from.x + dx * share - dy * aside;
			const y = from.y + dy * share + dx * aside;
			// Where another arm of the moat runs, it would stand in the middle.
			if (segments.some((other) => distanceTo(other, x, y) < 0.28)) continue;
			reeds.push({
				x,
				y,
				turn: (turn as number) * 2 * Math.PI,
				scale: 0.55 + 0.35 * (size as number),
			});
		}
	}
	return reeds;
}
