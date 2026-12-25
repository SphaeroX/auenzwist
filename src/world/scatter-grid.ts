/** Squares over the land, so that only what lies near the picture has to be looked at. */

import { type Eye, sphereInView } from "./camera-rig";

/** Edge length of a square in metres. */
const SQUARE = 32;
/** Fewer entries than this are looked at one by one. */
const WORTHWHILE = 1500;

interface Entries {
	readonly count: number;
	readonly radius: number;
	readonly x: readonly number[];
	readonly y: readonly number[];
	readonly z: readonly number[];
	readonly scale: readonly number[];
}

interface Square {
	entries: readonly number[];
	/** Sphere around everything in it. */
	x: number;
	y: number;
	z: number;
	radius: number;
}

export class ScatterGrid {
	private readonly squares: Square[] = [];
	private readonly found: Int32Array;

	constructor(scatter: Entries) {
		this.found = Int32Array.from({ length: scatter.count }, (_, i) => i);
		if (scatter.count < WORTHWHILE) return;
		const members = new Map<string, number[]>();
		for (let i = 0; i < scatter.count; i++) {
			const column = Math.floor((scatter.x[i] as number) / SQUARE);
			const row = Math.floor((scatter.z[i] as number) / SQUARE);
			const key = `${column},${row}`;
			const list = members.get(key);
			if (list) list.push(i);
			else members.set(key, [i]);
		}
		for (const entries of members.values()) {
			this.squares.push(surround(scatter, entries));
		}
	}

	near(eye: Eye, reach: number): Int32Array {
		if (this.squares.length === 0) return this.found;
		let count = 0;
		for (const { entries, x, y, z, radius } of this.squares) {
			if (!sphereInView(eye, x, y, z, radius + reach)) continue;
			for (const entry of entries) this.found[count++] = entry;
		}
		return this.found.subarray(0, count);
	}
}

function surround(scatter: Entries, entries: readonly number[]): Square {
	const low = [Infinity, Infinity, Infinity];
	const high = [-Infinity, -Infinity, -Infinity];
	for (const i of entries) {
		const size = scatter.radius * (scatter.scale[i] as number);
		const middle = [
			scatter.x[i] as number,
			// The sphere of an entry stands on the ground, see `cullScatter`.
			(scatter.y[i] as number) + size * 0.8,
			scatter.z[i] as number,
		];
		for (const [axis, at] of middle.entries()) {
			low[axis] = Math.min(low[axis] as number, at - size);
			high[axis] = Math.max(high[axis] as number, at + size);
		}
	}
	const [x = 0, y = 0, z = 0] = low.map(
		(from, axis) => (from + (high[axis] as number)) / 2,
	);
	const radius = Math.hypot(
		...low.map((from, axis) => ((high[axis] as number) - from) / 2),
	);
	return { entries, x, y, z, radius };
}
