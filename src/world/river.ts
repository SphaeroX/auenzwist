/** Course of the water: which tiles are wet, and coordinates along and across the river. */

import { TERRAINS } from "../sim/protocol";
import { type Ground, MARGIN, terrainId } from "./ground";
import { clamp } from "./noise";
import { fitNet } from "./river-net";

/** Dry tiles around the river that the water surface still covers. */
const SHORE = 2;
const SMOOTHING = 8;

export interface River {
	/** Tiles per row and column, margin included. */
	side: number;
	rows: number;
	isWet(x: number, y: number): boolean;
	/** Distance in tiles from the source. */
	along(x: number, y: number): number;
	/** Tiles across the river, from one bank to the other without a fold in the middle. */
	across(x: number, y: number): number;
	/** 0 amid the river and larger towards the banks. */
	offMiddle(x: number, y: number): number;
	/** Covered by the water surface: wet tiles and their banks. */
	covers(column: number, row: number): boolean;
}

const known = new WeakMap<Ground, River>();

/** Calculated once per ground: the water surface and the boats need the same river. */
export function createRiver(ground: Ground): River {
	const river = known.get(ground) ?? followRiver(ground);
	known.set(ground, river);
	return river;
}

function followRiver(ground: Ground): River {
	const { map } = ground;
	const side = map.width + 2 * MARGIN;
	const rows = map.height + 2 * MARGIN;
	const wet = new Uint8Array(side * rows);
	const wetKinds = new Set(
		(["water", "ford", "bridge"] as const).map((kind) =>
			TERRAINS.indexOf(kind),
		),
	);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < side; column++) {
			if (wetKinds.has(terrainId(map, column - MARGIN, row - MARGIN))) {
				wet[row * side + column] = 1;
			}
		}
	}

	const covered = widen(wet, side, rows, SHORE);
	const read =
		(field: Float32Array) =>
		(x: number, y: number): number => {
			const fx = clamp(x + MARGIN - 0.5, 0, side - 1.001);
			const fy = clamp(y + MARGIN - 0.5, 0, rows - 1.001);
			const column = Math.floor(fx);
			const row = Math.floor(fy);
			const at = (dx: number, dy: number): number =>
				field[(row + dy) * side + column + dx] as number;
			const u = fx - column;
			const v = fy - row;
			return (
				(at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) +
				(at(0, 1) * (1 - u) + at(1, 1) * u) * v
			);
		};
	const isWet = (x: number, y: number) => wetKinds.has(terrainId(map, x, y));
	const covers = (column: number, row: number) =>
		covered[row * side + column] === 1;

	if (map.flow) {
		// One tile more: the surface asks for values at the outer corners, too.
		const domain = widen(covered, side, rows, 1);
		const net = fitNet({ ...map, flow: map.flow }, side, rows, wet, domain);
		return {
			side,
			rows,
			isWet,
			along: read(net.along),
			across: read(net.across),
			offMiddle: read(bankDistance(wet, side, rows).map((away) => -away)),
			covers,
		};
	}

	/** Distances over allowed tiles, by repeated widening (straight 1, diagonal 1.41). */
	const spread = (
		field: Float32Array,
		allowed: (tile: number) => boolean,
	): void => {
		let open: number[] = [];
		for (let tile = 0; tile < field.length; tile++) {
			if (Number.isFinite(field[tile])) open.push(tile);
		}
		while (open.length > 0) {
			const next: number[] = [];
			for (const tile of open) {
				const x = tile % side;
				const y = Math.floor(tile / side);
				for (let dy = -1; dy <= 1; dy++) {
					for (let dx = -1; dx <= 1; dx++) {
						const nx = x + dx;
						const ny = y + dy;
						if (
							(dx === 0 && dy === 0) ||
							nx < 0 ||
							ny < 0 ||
							nx >= side ||
							ny >= rows
						)
							continue;
						const other = ny * side + nx;
						if (!allowed(other)) continue;
						const distance = (field[tile] as number) + Math.hypot(dx, dy);
						if (distance < (field[other] as number) - 1e-4) {
							field[other] = distance;
							next.push(other);
						}
					}
				}
			}
			open = next;
		}
	};
	const smooth = (field: Float32Array): Float32Array => {
		let current = field;
		for (let round = 0; round < SMOOTHING; round++) {
			const next = current.slice();
			for (let y = 0; y < rows; y++) {
				for (let x = 0; x < side; x++) {
					let sum = 0;
					let count = 0;
					for (let dy = -1; dy <= 1; dy++) {
						for (let dx = -1; dx <= 1; dx++) {
							const nx = clamp(x + dx, 0, side - 1);
							const ny = clamp(y + dy, 0, rows - 1);
							const value = current[ny * side + nx] as number;
							if (!Number.isFinite(value)) continue;
							sum += value;
							count++;
						}
					}
					if (count > 0) next[y * side + x] = sum / count;
				}
			}
			current = next;
		}
		return current.map((value) => (Number.isFinite(value) ? value : 0));
	};

	const course = new Float32Array(side * rows).fill(Number.POSITIVE_INFINITY);
	const source = wet.indexOf(1);
	// All wet tiles of the edge where the river enters start together.
	if (source >= 0) {
		const inTopRow = source < side;
		for (let i = 0; i < (inTopRow ? side : rows); i++) {
			const tile = inTopRow ? i : i * side;
			if (wet[tile]) course[tile] = 0;
		}
		if (!Number.isFinite(course.find(Number.isFinite) ?? Number.NaN)) {
			course[source] = 0;
		}
	}
	spread(course, (tile) => wet[tile] === 1);

	// The river parts the land. The distances to both parts together give a way across.
	const parts = new Uint8Array(side * rows);
	let count = 0;
	for (let tile = 0; tile < parts.length && count < 2; tile++) {
		if (wet[tile] || parts[tile]) continue;
		count++;
		const open = [tile];
		parts[tile] = count;
		for (let at = open.pop(); at !== undefined; at = open.pop()) {
			const column = at % side;
			for (const next of [
				column > 0 ? at - 1 : -1,
				column < side - 1 ? at + 1 : -1,
				at - side,
				at + side,
			]) {
				if (next < 0 || next >= parts.length || wet[next] || parts[next])
					continue;
				parts[next] = count;
				open.push(next);
			}
		}
	}
	const distanceTo = (part: number): Float32Array => {
		const field = new Float32Array(side * rows).map((_, tile) =>
			parts[tile] === part ? 0 : Number.POSITIVE_INFINITY,
		);
		spread(field, () => true);
		return field;
	};
	const bank = distanceTo(1);
	if (count === 2) {
		const other = distanceTo(2);
		for (let tile = 0; tile < bank.length; tile++) {
			bank[tile] = ((bank[tile] as number) - (other[tile] as number)) / 2;
		}
	}

	const across = read(smooth(bank));
	return {
		side,
		rows,
		isWet,
		along: read(smooth(course)),
		across,
		offMiddle: (x, y) => Math.abs(across(x, y)),
		covers,
	};
}

/** The marked tiles and all within `reach` of them. */
function widen(
	marked: Uint8Array,
	side: number,
	rows: number,
	reach: number,
): Uint8Array {
	const wide = marked.slice();
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < side; column++) {
			if (!marked[row * side + column]) continue;
			const bottom = Math.min(rows - 1, row + reach);
			const right = Math.min(side - 1, column + reach);
			for (let y = Math.max(0, row - reach); y <= bottom; y++) {
				const left = Math.max(0, column - reach);
				wide.fill(1, y * side + left, y * side + right + 1);
			}
		}
	}
	return wide;
}

/** Tiles from every wet tile to the nearest dry one, in steps of a chess king. */
function bankDistance(
	wet: Uint8Array,
	side: number,
	rows: number,
): Float32Array {
	const away = new Float32Array(side * rows);
	let ring = wet;
	for (let more = true; more; ) {
		more = false;
		const inner = new Uint8Array(side * rows);
		for (let row = 0; row < rows; row++) {
			for (let column = 0; column < side; column++) {
				const at = row * side + column;
				if (!ring[at]) continue;
				away[at] = (away[at] as number) + 1;
				const isInner =
					row > 0 &&
					column > 0 &&
					row < rows - 1 &&
					column < side - 1 &&
					ring[at - 1] &&
					ring[at + 1] &&
					ring[at - side] &&
					ring[at + side];
				if (!isInner) continue;
				inner[at] = 1;
				more = true;
			}
		}
		ring = inner;
	}
	return away;
}
