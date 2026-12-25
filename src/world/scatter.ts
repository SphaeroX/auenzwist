/** Things that stand still in large numbers: trees, rocks, reeds. */

import { type Eye, sphereInView } from "./camera-rig";
import { type InstanceList, writePlacement } from "./instance-list";
import { ScatterGrid } from "./scatter-grid";

/** Up to this multiple of the cleared distance things grow to their full size. */
const FADE = 1.25;

/** Share of the leaves that a crown loses when it makes way. */
const BARE = 0.7;
/** Metres that things sink to be gone, as a multiple of their radius. */
const SUNK = 1.35;

/** How something makes way for soldiers, see `yield.ts`. */
export type Yielding = "thin" | "sink";

export type ScatterList = InstanceList<"matrix" | "tint">;

export class Scatter {
	readonly x: number[] = [];
	readonly y: number[] = [];
	readonly z: number[] = [];
	readonly sin: number[] = [];
	readonly cos: number[] = [];
	readonly scale: number[] = [];
	readonly tint: number[] = [];
	/** 1 leaves the entry out, for example under a building. */
	readonly hidden: number[] = [];
	/** How far the entry made way: 0 it stands as ever, 1 no more. */
	readonly away: number[] = [];
	yields: Yielding = "sink";
	private grid: ScatterGrid | null = null;

	/** `radius` of the model at scale 1 and the farthest eye that sees it, in metres. */
	constructor(
		readonly radius: number,
		readonly visibleTo = Number.POSITIVE_INFINITY,
	) {}

	get count(): number {
		return this.x.length;
	}

	add(
		x: number,
		y: number,
		z: number,
		yaw: number,
		scale: number,
		tint: readonly [number, number, number],
	): void {
		this.x.push(x);
		this.y.push(y);
		this.z.push(z);
		this.sin.push(Math.sin(yaw));
		this.cos.push(Math.cos(yaw));
		this.scale.push(scale);
		this.tint.push(...tint);
		this.hidden.push(0);
		this.away.push(0);
		this.grid = null;
	}

	/** Call after `x`, `y`, `z` or `scale` were changed. */
	moved(): void {
		this.grid = null;
	}

	/** Entries that may lie in view, in no order. Valid until the next call. */
	candidates(eye: Eye, reach: number): Int32Array {
		this.grid ??= new ScatterGrid(this);
		return this.grid.near(eye, reach);
	}
}

/** Entries that one key can hold beside the distance, and steps per square metre. */
const ENTRIES = 2 ** 20;
const STEPS = 16;
/** What is in view, as distance and entry in one number. Grows and is reused. */
let seen = new Float64Array(1024);

/**
 * Writes what is in view, from near to far: closer than `nearDistance` into `near`, the rest
 * into `far`. Near things first saves the pixels of those behind.
 */
export function cullScatter(
	scatter: Scatter,
	eye: Eye,
	nearDistance: number,
	near: ScatterList,
	far: ScatterList,
	/** Keeps things just outside the picture whose shadow falls into it. */
	reach = 0,
	/** Closer than this to the eye nothing stands; a little farther it is smaller. */
	clear = 0,
): void {
	const limit = nearDistance * nearDistance;
	const [ex, ey, ez] = eye.position as unknown as [number, number, number];
	const candidates = scatter.candidates(eye, reach);
	if (seen.length < candidates.length) {
		seen = new Float64Array(candidates.length * 2);
	}
	const sinks = scatter.yields === "sink";
	let count = 0;
	for (const i of candidates) {
		if (scatter.hidden[i] || (sinks && scatter.away[i] === 1)) continue;
		const x = scatter.x[i] as number;
		const y = scatter.y[i] as number;
		const z = scatter.z[i] as number;
		const radius = scatter.radius * (scatter.scale[i] as number);
		if (!sphereInView(eye, x, y + radius * 0.8, z, radius + reach)) continue;
		const squared = (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2;
		seen[count++] = Math.round(squared * STEPS) * ENTRIES + i;
	}
	for (const key of seen.subarray(0, count).sort()) {
		const i = key % ENTRIES;
		const x = scatter.x[i] as number;
		const y = scatter.y[i] as number;
		const z = scatter.z[i] as number;
		const squared = (x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2;
		let shown = scatter.scale[i] as number;
		if (squared < clear * clear * FADE * FADE) {
			const distance = Math.sqrt(squared);
			if (distance <= clear) continue;
			shown *= (distance / clear - 1) / (FADE - 1);
		}
		const away = scatter.away[i] as number;
		const list = squared < limit ? near : far;
		const slot = list.add();
		writePlacement(
			list.data.matrix,
			slot * 16,
			scatter.sin[i] as number,
			scatter.cos[i] as number,
			shown,
			x,
			sinks ? y - away * SUNK * scatter.radius * shown : y,
			z,
		);
		const { tint } = list.data;
		tint[slot * 4] = scatter.tint[i * 3] as number;
		tint[slot * 4 + 1] = scatter.tint[i * 3 + 1] as number;
		tint[slot * 4 + 2] = scatter.tint[i * 3 + 2] as number;
		// Brightness, on leaves the share of them that is left.
		tint[slot * 4 + 3] = sinks ? 1 : 1 - BARE * away;
	}
}
