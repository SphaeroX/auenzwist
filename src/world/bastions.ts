/**
 * Where hoardings hang on a piece of a wall and turrets stand on an outwork. Without 3D, in
 * tiles; the models are in `wall-models.ts`.
 */
import { type Garrison, METERS_PER_TILE, type Tile } from "../sim/protocol";
import { WALL, type WallModelName } from "./wall-models";
import type { Run, WallShape } from "./wall-shape";
import type { WayPoint } from "./ways";

/** A model along a run, or upright at a point with its outside to `out`. */
export type Hung = { model: WallModelName } & (
	| { run: Run; length: number }
	| { at: WayPoint; out: WayPoint }
);

/** Galleries of wood on the outside of a piece. An outwall and a palisade carry none. */
export function hoardingPlan(shape: WallShape): Hung[] {
	const { node, kind, runs, sides, bare } = shape;
	const middle = { x: node.x + 0.5, y: node.y + 0.5 };
	const [run] = runs;
	if (node.part === "outwall" || node.part.startsWith("palisade")) return [];
	if (kind === "tower") {
		const out = { x: -shape.inner.x, y: -shape.inner.y };
		return [{ model: "hoardingTower", at: middle, out }];
	}
	if (kind !== "corner") {
		if (!run) return [];
		const model = kind === "gate" ? "hoardingGate" : "hoarding";
		return [{ model, run, length: METERS_PER_TILE }];
	}
	const list: Hung[] = [];
	const from = (2 * WALL.armFrom) / METERS_PER_TILE;
	for (const [i, each] of runs.entries()) {
		if (bare[i]?.outer) continue;
		// The arm begins beside the pillar.
		const cut = ({ x, y }: WayPoint): WayPoint =>
			x === middle.x && y === middle.y
				? {
						x: x + (each.from.x + each.to.x - 2 * x) * from,
						y: y + (each.from.y + each.to.y - 2 * y) * from,
					}
				: { x, y };
		list.push({
			model: "hoardingArm",
			run: { from: cut(each.from), to: cut(each.to) },
			length: METERS_PER_TILE / 2 - WALL.armFrom,
		});
	}
	const outer = sides.filter(({ isOuter }) => isOuter);
	for (const { way } of outer) {
		list.push({ model: "hoardingSide", at: middle, out: way });
		// The model fills the corner between +z and +x.
		const next = outer.some(
			(other) => other.way.x === way.y && other.way.y === -way.x,
		);
		if (next) list.push({ model: "hoardingCorner", at: middle, out: way });
	}
	return list;
}

/** The houses on whose keeps watchfires burn, because men hold them. */
export const litKeeps = (
	garrisons: readonly Pick<Garrison, "owner">[] | null,
): ReadonlySet<number> => new Set(garrisons?.map(({ owner }) => owner));

/** From the middle of an outwork to a turret, in tiles each way. */
const TURRET = 0.82;

/** The outer corners of a block of two by two pieces, one for each that still stands. */
export function turretPlaces(tiles: readonly Tile[]): WayPoint[] {
	const left = Math.min(...tiles.map(({ x }) => x));
	const top = Math.min(...tiles.map(({ y }) => y));
	return tiles.map(({ x, y }) => ({
		x: left + 1 + (x === left ? -TURRET : TURRET),
		y: top + 1 + (y === top ? -TURRET : TURRET),
	}));
}
