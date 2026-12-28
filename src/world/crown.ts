/**
 * Men on walls: how high they stand and where on the walk. The simulation knows only their
 * tile, the picture leads them up, along and down again.
 */

import type { Tile, Walls } from "../sim/protocol";
import type { FigureTracker } from "./figure-tracker";
import { clamp } from "./noise";
import { type Run, shapeWalls, type WallShape } from "./wall-shape";

/** Metres per second on the stairs and in a fall. */
const CLIMB = 4.5;
const FALL = 9;
/** Tiles per second to the place on the walk. */
const SLIDE = 0.8;
/** Room on the walk from its middle line to the outside and to the inside, in tiles. */
const TO_PARAPET = 0.17;
const TO_RAIL = 0.24;

interface Deck {
	shape: WallShape;
	height: number;
}

type Heights = { heightAt(x: number, y: number): number };
type Men = Pick<
	FigureTracker,
	"slots" | "alive" | "id" | "x" | "y" | "squad" | "fallen"
>;

export interface Crown {
	/** By slot of the figures: metres above the ground, and tiles aside of its place. */
	readonly lift: Float32Array;
	readonly shiftX: Float32Array;
	readonly shiftY: Float32Array;
	setWalls(walls: Walls, homes: readonly Tile[]): void;
	update(seconds: number, figures: Men): void;
	/** Mean height of the men of a squad above the ground. */
	ofSquad(id: number): number;
}

/** Height of the ground along a run, which its foot follows. */
export function heightOn(
	ground: Heights,
	{ from, to }: Run,
	share: number,
): number {
	const low = ground.heightAt(from.x, from.y);
	return low + (ground.heightAt(to.x, to.y) - low) * share;
}

export function createCrown(ground: Heights): Crown {
	const decks = new Map<number, Deck>();
	let onTop: ReadonlySet<number> = new Set();
	const squads = new Map<number, { sum: number; count: number }>();
	const key = (x: number, y: number) => Math.floor(y) * 4096 + Math.floor(x);
	const spot = { x: 0, y: 0, height: 0 };

	/** Where a man of this tile stands on its crown. */
	const place = ({ shape, height }: Deck, x: number, y: number): void => {
		spot.x = x;
		spot.y = y;
		const { node, runs, kind } = shape;
		const run = runs[0];
		if (kind === "tower" || kind === "corner" || !run) {
			spot.height = ground.heightAt(node.x + 0.5, node.y + 0.5) + height;
			return;
		}
		const { from, to } = run;
		const [dx, dy] = [to.x - from.x, to.y - from.y];
		const length = Math.hypot(dx, dy);
		const [ux, uy] = [dx / length, dy / length];
		const isAslant = ux !== 0 && uy !== 0;
		const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
		// A diagonal piece lies beside the middle of its tile, his place in the row stays.
		const origin = isAslant ? { x: node.x + 0.5, y: node.y + 0.5 } : middle;
		const [rx, ry] = [x - origin.x, y - origin.y];
		const along = clamp(rx * ux + ry * uy, -length / 2, length / 2);
		const out = clamp(-rx * uy + ry * ux, -TO_RAIL, TO_PARAPET);
		spot.x = middle.x + ux * along - uy * out;
		spot.y = middle.y + uy * along + ux * out;
		spot.height = heightOn(ground, run, along / length + 0.5) + height;
	};

	const crown = {
		lift: new Float32Array(64),
		shiftX: new Float32Array(64),
		shiftY: new Float32Array(64),
		ids: new Int32Array(64),
		setWalls(walls: Walls, homes: readonly Tile[]) {
			decks.clear();
			onTop = walls.menOnTop;
			const standing = walls.pieces.filter(({ isUp }) => isUp);
			for (const shape of shapeWalls(standing, homes)) {
				const { part, x, y } = shape.node;
				const { hasCrown, heightMeters } = walls.parts[part];
				if (hasCrown) decks.set(key(x, y), { shape, height: heightMeters });
			}
		},
		update(seconds: number, figures: Men) {
			const { slots } = figures;
			if (crown.lift.length < slots) {
				const size = Math.max(slots, crown.lift.length * 2);
				const grow = (old: Float32Array) => {
					const larger = new Float32Array(size);
					larger.set(old);
					return larger;
				};
				crown.lift = grow(crown.lift);
				crown.shiftX = grow(crown.shiftX);
				crown.shiftY = grow(crown.shiftY);
				const ids = new Int32Array(size);
				ids.set(crown.ids);
				crown.ids = ids;
			}
			squads.clear();
			for (let slot = 0; slot < slots; slot++) {
				if (!figures.alive[slot]) continue;
				const id = figures.id[slot] as number;
				if (crown.ids[slot] !== id) {
					crown.ids[slot] = id;
					crown.lift[slot] = crown.shiftX[slot] = crown.shiftY[slot] = 0;
				}
				const x = figures.x[slot] as number;
				const y = figures.y[slot] as number;
				let lift = crown.lift[slot] as number;
				const isDead = (figures.fallen[slot] as number) > 0;
				const deck =
					onTop.has(id) || (isDead && lift > 0)
						? decks.get(key(x, y))
						: undefined;
				let goal = 0;
				let [sx, sy] = [0, 0];
				if (deck) {
					place(deck, x, y);
					goal = spot.height - ground.heightAt(x, y);
					[sx, sy] = [spot.x - x, spot.y - y];
				}
				lift += clamp(goal - lift, -FALL * seconds, CLIMB * seconds);
				crown.lift[slot] = lift;
				const slide = SLIDE * seconds;
				const slideTo = (shift: Float32Array, to: number) => {
					const now = shift[slot] as number;
					shift[slot] = now + clamp(to - now, -slide, slide);
				};
				slideTo(crown.shiftX, sx);
				slideTo(crown.shiftY, sy);
				if (lift === 0) continue;
				const squad = figures.squad[slot] as number;
				const known = squads.get(squad) ?? { sum: 0, count: 0 };
				squads.set(squad, { sum: known.sum + lift, count: known.count + 1 });
			}
		},
		ofSquad(id: number) {
			const squad = squads.get(id);
			return squad ? squad.sum / squad.count : 0;
		},
	};
	return crown;
}
