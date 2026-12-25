/**
 * Coordinates along and across the waters of a new land, where feeders join the river and a
 * lake may lie. The simulation says where every tile runs to; two fields are fitted to that, so
 * that the waves have nearly the same size everywhere and always run downstream.
 */

import { FLOW, type GameMap } from "../sim/protocol";
import { MARGIN } from "./ground";
import { clamp } from "./noise";

/** Rounds in which a course takes over the direction of its surroundings. */
const EVENING = 6;
/** Rounds of the fit, and how far each step goes beyond the balance. */
const ROUNDS = 160;
const OVERSHOOT = 1.7;

export interface NetFields {
	along: Float32Array;
	across: Float32Array;
}

/** `wet` and `covered` are 1 per tile of a grid of `side` x `rows` with the margin around it. */
export function fitNet(
	map: GameMap & { flow: Uint8Array },
	side: number,
	rows: number,
	wet: Uint8Array,
	covered: Uint8Array,
): NetFields {
	const [dx, dy] = directions(map, side, rows, wet, covered);
	const along = solve(side, rows, covered, dx, dy);
	const turned = dy.map((value) => -value);
	const across = solve(side, rows, covered, turned, dx);
	let least = 0;
	for (const value of along) least = Math.min(least, value);
	for (let tile = 0; tile < along.length; tile++) {
		if (covered[tile]) along[tile] = (along[tile] as number) - least;
	}
	return { along, across };
}

/** Unit vectors of the current on every covered tile. */
function directions(
	map: GameMap & { flow: Uint8Array },
	side: number,
	rows: number,
	wet: Uint8Array,
	covered: Uint8Array,
): [Float32Array, Float32Array] {
	const { width, height, flow } = map;
	let dx = new Float32Array(side * rows);
	let dy = new Float32Array(side * rows);
	const leaves = outlets(map);
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < side; column++) {
			const at = row * side + column;
			if (!wet[at]) continue;
			const [x, y] = [column - MARGIN, row - MARGIN];
			const [nx, ny] = [clamp(x, 0, width - 1), clamp(y, 0, height - 1)];
			if (x === nx && y === ny) {
				const course = FLOW.courses[(flow[y * width + x] as number) - 1];
				if (!course) continue;
				const length = Math.hypot(...course);
				dx[at] = course[0] / length;
				dy[at] = course[1] / length;
			} else {
				// Beyond the edge the river runs straight on, in or out.
				const sign = leaves[ny * width + nx] ? 1 : -1;
				dx[at] = sign * Math.sign(x - nx);
				dy[at] = sign * Math.sign(y - ny);
			}
		}
	}
	calmLakes(map, leaves, side, dx, dy);
	const tiles: number[] = [];
	for (let row = 1; row < rows - 1; row++) {
		for (let column = 1; column < side - 1; column++) {
			if (covered[row * side + column]) tiles.push(row * side + column);
		}
	}
	const around = [-side - 1, -side, -side + 1, -1, 1, side - 1, side, side + 1];
	for (let round = 0; round < EVENING; round++) {
		const [nextX, nextY] = [dx.slice(), dy.slice()];
		for (const at of tiles) {
			let [sumX, sumY] = [(dx[at] as number) * 2, (dy[at] as number) * 2];
			for (const step of around) {
				sumX += dx[at + step] as number;
				sumY += dy[at + step] as number;
			}
			const length = Math.hypot(sumX, sumY);
			if (length < 1e-3) continue;
			nextX[at] = sumX / length;
			nextY[at] = sumY / length;
		}
		dx = nextX;
		dy = nextY;
	}
	return [dx, dy];
}

/** A lake moves as one, in the mean direction of the waters that enter it. */
function calmLakes(
	{ width, height, flow }: GameMap & { flow: Uint8Array },
	leaves: Uint8Array,
	side: number,
	dx: Float32Array,
	dy: Float32Array,
): void {
	const seen = leaves.slice();
	const place = (x: number, y: number) => (y + MARGIN) * side + x + MARGIN;
	for (let row = 0; row < height; row++) {
		for (let column = 0; column < width; column++) {
			const start = row * width + column;
			if (flow[start] !== FLOW.end || seen[start]) continue;
			seen[start] = 1;
			const lake = [[column, row]] as [number, number][];
			let [sumX, sumY] = [0, 0];
			for (const [x, y] of lake) {
				for (const [stepX, stepY] of FLOW.courses) {
					const [nx, ny] = [x + stepX, y + stepY];
					if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
					const next = ny * width + nx;
					if (flow[next] !== FLOW.end) {
						sumX += dx[place(nx, ny)] as number;
						sumY += dy[place(nx, ny)] as number;
					} else if (!seen[next]) {
						seen[next] = 1;
						lake.push([nx, ny]);
					}
				}
			}
			const length = Math.hypot(sumX, sumY);
			for (const [x, y] of lake) {
				dx[place(x, y)] = length > 0 ? sumX / length : 0;
				dy[place(x, y)] = length > 0 ? sumY / length : 1;
			}
		}
	}
}

/** 1 on the tiles of the edge through which the water leaves the land. */
function outlets({
	width,
	height,
	flow,
}: GameMap & { flow: Uint8Array }): Uint8Array {
	const leaves = new Uint8Array(width * height);
	const isEdge = (tile: number): boolean => {
		const x = tile % width;
		return (
			x === 0 || x === width - 1 || tile < width || tile >= width * (height - 1)
		);
	};
	const open: number[] = [];
	for (let tile = 0; tile < flow.length; tile++) {
		if (flow[tile] !== FLOW.end || !isEdge(tile)) continue;
		leaves[tile] = 1;
		open.push(tile);
	}
	for (let tile = open.pop(); tile !== undefined; tile = open.pop()) {
		const x = tile % width;
		for (const next of [
			x > 0 ? tile - 1 : -1,
			x < width - 1 ? tile + 1 : -1,
			tile - width,
			tile + width,
		]) {
			if (next < 0 || next >= flow.length || leaves[next]) continue;
			if (flow[next] === FLOW.dry || !isEdge(next)) continue;
			leaves[next] = 1;
			open.push(next);
		}
	}
	return leaves;
}

/** The field whose slope comes nearest to (gx, gy) on the covered tiles. */
function solve(
	side: number,
	rows: number,
	covered: Uint8Array,
	gx: Float32Array,
	gy: Float32Array,
): Float32Array {
	const field = new Float32Array(side * rows);
	const { order, near, count } = netOf(side, rows, covered);
	const wanted = new Float32Array(near.length);
	for (let i = 0; i < order.length; i++) {
		const at = order[i] as number;
		for (let k = i * 4; k < i * 4 + (count[i] as number); k++) {
			const next = near[k] as number;
			const step = next - at;
			const slope = Math.abs(step) === 1 ? gx : gy;
			wanted[k] =
				(Math.sign(step) * ((slope[at] as number) + (slope[next] as number))) /
				2;
		}
	}
	// A first guess: the steps added up from one tile to the next.
	const reached = new Uint8Array(side * rows);
	for (let i = 0; i < order.length; i++) {
		const at = order[i] as number;
		reached[at] = 1;
		for (let k = i * 4; k < i * 4 + (count[i] as number); k++) {
			const next = near[k] as number;
			if (reached[next]) continue;
			reached[next] = 1;
			field[next] = (field[at] as number) + (wanted[k] as number);
		}
	}
	for (let round = 0; round < ROUNDS; round++) {
		for (let i = 0; i < order.length; i++) {
			const links = count[i] as number;
			if (links === 0) continue;
			let sum = 0;
			for (let k = i * 4; k < i * 4 + links; k++) {
				sum += (field[near[k] as number] as number) - (wanted[k] as number);
			}
			const at = order[i] as number;
			const here = field[at] as number;
			field[at] = here + OVERSHOOT * (sum / links - here);
		}
	}
	return field;
}

interface Net {
	/** Covered tiles, each after a neighbour of it. */
	order: readonly number[];
	/** Four places per tile of `order` for its covered neighbours, and how many it has. */
	near: Int32Array;
	count: Uint8Array;
}

function netOf(side: number, rows: number, covered: Uint8Array): Net {
	const found = new Uint8Array(side * rows);
	const order: number[] = [];
	const near: number[] = [];
	const count: number[] = [];
	for (let start = 0; start < covered.length; start++) {
		if (!covered[start] || found[start]) continue;
		found[start] = 1;
		order.push(start);
		for (let i = order.length - 1; i < order.length; i++) {
			const at = order[i] as number;
			const column = at % side;
			let links = 0;
			for (const next of [
				column + 1 < side ? at + 1 : -1,
				column > 0 ? at - 1 : -1,
				at + side < covered.length ? at + side : -1,
				at - side,
			]) {
				if (next < 0 || !covered[next]) continue;
				near[i * 4 + links] = next;
				links++;
				if (found[next]) continue;
				found[next] = 1;
				order.push(next);
			}
			for (let k = links; k < 4; k++) near[i * 4 + k] = -1;
			count[i] = links;
		}
	}
	return { order, near: Int32Array.from(near), count: Uint8Array.from(count) };
}
