import type { StandingBuilding } from "../sim/protocol";

/** Tiles from a point to the wall of a building, 0 inside. The simulation measures alike. */
export function wallDistance(
	corner: Pick<StandingBuilding, "x" | "y">,
	size: number,
	x: number,
	y: number,
): number {
	const beyond = (value: number, from: number) =>
		Math.max(from - value, 0, value - from - size);
	return Math.hypot(beyond(x, corner.x), beyond(y, corner.y));
}
