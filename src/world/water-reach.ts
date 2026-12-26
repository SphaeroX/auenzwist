/**
 * Houses near a well. The simulation counts those of a finished well itself; this is for a
 * well that is only planned, and for the signs over the houses.
 */
import type { BuildingKind, BuildingState, Snapshot } from "../sim/protocol";

type Point = { x: number; y: number };

/** Tiles of a straight piece; longer ones would dip into the ground on slopes. */
const PIECE = 0.6;

/** Finished houses of `owner` whose middle is at most `tiles` away from `middle`. */
export function housesWithin(
	buildings: readonly BuildingState[],
	owner: number,
	sizeOf: (kind: BuildingKind) => number,
	middle: Point,
	tiles: number,
): BuildingState[] {
	const half = sizeOf("house") / 2;
	return buildings.filter((building) => {
		const { kind, progress, x, y } = building;
		if (kind !== "house" || building.owner !== owner || progress < 1) {
			return false;
		}
		const [dx, dy] = [x + half - middle.x, y + half - middle.y];
		return dx * dx + dy * dy <= tiles * tiles;
	});
}

/**
 * Houses near a planned well, and those of them that have no water yet. Another well that is
 * being built counts already, or two would be dug for the same houses.
 */
export function housesToServe(
	{ buildings, folk }: Pick<Snapshot, "buildings" | "folk">,
	owner: number,
	sizeOf: (kind: BuildingKind) => number,
	middle: Point,
	tiles: number,
): { near: BuildingState[]; dry: BuildingState[] } {
	const around = (place: Point) =>
		housesWithin(buildings, owner, sizeOf, place, tiles);
	const half = sizeOf("well") / 2;
	const promised = buildings
		.filter((one) => one.kind === "well" && one.owner === owner)
		.filter(({ progress }) => progress < 1)
		.flatMap(({ x, y }) => around({ x: x + half, y: y + half }));
	const near = around(middle);
	const dry = near.filter(
		(house) =>
			!promised.includes(house) && !folk?.homes.get(house.id)?.hasWater,
	);
	return { near, dry };
}

/** Points of the line around everything within `tiles`; the last one is the first again. */
export function reachRing(middle: Point, tiles: number): Point[] {
	const pieces = Math.ceil((2 * Math.PI * tiles) / PIECE);
	return Array.from({ length: pieces + 1 }, (_, i) => {
		const angle = ((i % pieces) / pieces) * 2 * Math.PI;
		return {
			x: middle.x + Math.cos(angle) * tiles,
			y: middle.y + Math.sin(angle) * tiles,
		};
	});
}
