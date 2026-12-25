/**
 * Decoration makes way for soldiers. The simulation lets them walk through woods and
 * quarries, so what hides them or stands in their feet steps back for a while: crowns lose
 * leaves, rocks and hay sink into the ground.
 */

import {
	FIGURE,
	METERS_PER_TILE,
	type Snapshot,
	UNITS_PER_TILE,
} from "../sim/protocol";
import type { Eye } from "./camera-rig";
import { clamp, smoothstep } from "./noise";
import type { Scatter, Yielding } from "./scatter";

/** In tiles. */
export interface Man {
	x: number;
	y: number;
}

/** How the camera looks at the ground. */
export interface GroundView {
	/** Direction from a man to the eye, over the ground. */
	x: number;
	y: number;
	/** Tiles of ground that one metre of height hides behind it. */
	perMeter: number;
}

/** Seconds: to step back or return, and how long the place stays free after the last man. */
const FADE: Record<Yielding, number> = { thin: 0.9, sink: 0.8 };
const HOLD: Record<Yielding, number> = { thin: 3, sink: 7 };
/** Trees farther than this before a man never hide him for long, in tiles. */
const FARTHEST = 4.2;
/** Smaller than this multiple of the model nothing is in the way. */
const KNEE = 0.3;
/** Tiles that a man keeps around himself. */
const BODY = 0.3;
/** Height and half width of a crown as multiples of its radius. */
const TOP = 1.7;
const CROWN = 0.6;
/** Tiles beside a man that are to be seen as well, so that a fight is not cut to pieces. */
const BESIDE = 0.5;

export function soldiersOf({
	figures,
	figureCount,
}: Pick<Snapshot, "figures" | "figureCount">): Man[] {
	const men: Man[] = [];
	for (let i = 0; i < figureCount; i++) {
		const at = i * FIGURE.stride;
		if ((figures[at + FIGURE.troop] as number) < 0) continue;
		men.push({
			x: (figures[at + FIGURE.x] as number) / UNITS_PER_TILE,
			y: (figures[at + FIGURE.y] as number) / UNITS_PER_TILE,
		});
	}
	return men;
}

export function viewOf({ forward }: Eye): GroundView {
	const [x, y, z] = forward as unknown as [number, number, number];
	const flat = Math.hypot(x, z) || 1;
	return {
		x: -x / flat,
		y: -z / flat,
		perMeter: flat / Math.max(0.1, -y) / METERS_PER_TILE,
	};
}

const keyOf = (x: number, y: number): number =>
	(Math.floor(y) + 512) * 2048 + Math.floor(x) + 512;

/** Lets the entries of one scatter step back, each at its own time. */
export class MakeWay {
	/** Entries by tile. */
	private readonly tiles = new Map<number, number[]>();
	/** Those that stepped back or are about to, with the time since a man was near. */
	private readonly waiting = new Map<number, number>();
	/** Progress before easing, 0 to 1. */
	private readonly progress: Float32Array;

	constructor(
		private readonly scatter: Scatter,
		private readonly manner: Yielding,
	) {
		scatter.yields = manner;
		this.progress = new Float32Array(scatter.count);
		for (let i = 0; i < scatter.count; i++) {
			if (manner === "sink" && (scatter.scale[i] as number) < KNEE) continue;
			const key = keyOf(this.x(i), this.y(i));
			const tile = this.tiles.get(key);
			if (tile) tile.push(i);
			else this.tiles.set(key, [i]);
		}
	}

	private x(i: number): number {
		return (this.scatter.x[i] as number) / METERS_PER_TILE;
	}

	private y(i: number): number {
		return (this.scatter.z[i] as number) / METERS_PER_TILE;
	}

	/** Looks who is in the way now. */
	watch(men: readonly Man[], view: GroundView): void {
		const { manner, tiles } = this;
		const seen = new Set<number>();
		for (const man of men) {
			// Men of a squad stand close: one of them speaks for his half tile.
			if (manner === "thin") {
				const place = keyOf(man.x * 2, man.y * 2);
				if (seen.has(place)) continue;
				seen.add(place);
			}
			const before = manner === "thin" ? FARTHEST : 0;
			const x0 = Math.floor(man.x + Math.min(0, view.x * before) - 1);
			const x1 = Math.floor(man.x + Math.max(0, view.x * before) + 1);
			const y0 = Math.floor(man.y + Math.min(0, view.y * before) - 1);
			const y1 = Math.floor(man.y + Math.max(0, view.y * before) + 1);
			for (let y = y0; y <= y1; y++) {
				for (let x = x0; x <= x1; x++) {
					for (const i of tiles.get(keyOf(x, y)) ?? []) {
						if (this.isInWay(i, man, view)) this.waiting.set(i, 0);
					}
				}
			}
		}
	}

	private isInWay(i: number, man: Man, view: GroundView): boolean {
		const { scatter, manner } = this;
		const size = scatter.radius * (scatter.scale[i] as number);
		const dx = this.x(i) - man.x;
		const dy = this.y(i) - man.y;
		if (manner === "sink") {
			return Math.hypot(dx, dy) < size / METERS_PER_TILE + BODY;
		}
		const across = Math.abs(dx * view.y - dy * view.x);
		const crown = (size * CROWN) / METERS_PER_TILE;
		if (across > crown + BESIDE) return false;
		const along = dx * view.x + dy * view.y;
		return (
			along > -crown && along < Math.min(FARTHEST, size * TOP * view.perMeter)
		);
	}

	/** Returns true when something moved. */
	advance(seconds: number): boolean {
		const { scatter, manner, waiting, progress } = this;
		let changed = false;
		for (const [i, since] of waiting) {
			waiting.set(i, since + seconds);
			const before = progress[i] as number;
			const step = seconds / FADE[manner];
			const now = clamp(before + (since < HOLD[manner] ? step : -step), 0, 1);
			if (now === before) {
				if (now === 0) waiting.delete(i);
				continue;
			}
			progress[i] = now;
			scatter.away[i] = smoothstep(0, 1, now);
			changed = true;
		}
		return changed;
	}
}
