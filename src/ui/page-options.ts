/**
 * Address parameters. `?seed=7&size=256&seats=2` leads others to the same land,
 * `?seed=7&tempo=8` is for tests, `?wayfield=1` for finding mistakes in the ways of squads,
 * `?steward=1` in the plans of the computer.
 */
import { isLand, type Land } from "../sim/protocol";
import { cleanSeed, SMALL_LAND } from "./screens";

/** Above this the worker no longer keeps up, see `MAX_STEPS_PER_WAKE`. */
export const MAX_TEMPO = 20;

export interface PageOptions {
	/** Seed of the first map. */
	seed?: number;
	/** Multiplies the speed of the match. */
	tempo?: number;
	/** Land of the first match. Without it the match is played on `SMALL_LAND`. */
	land?: Land;
	/** Shows on the ground which field the chosen squad follows. */
	wayField?: boolean;
	/** Shows what the computer wants to build and why. */
	townPlan?: boolean;
}

export function readPageOptions(search: string): PageOptions {
	const params = new URLSearchParams(search);
	const seed = Number(params.get("seed"));
	const tempo = Number(params.get("tempo"));
	const land = {
		size: Number(params.get("size")),
		seats: Number(params.get("seats") ?? SMALL_LAND.seats),
	};
	return {
		...(seed > 0 && { seed: cleanSeed(String(seed)) }),
		...(tempo > 0 && { tempo: Math.min(MAX_TEMPO, tempo) }),
		...(isLand(land) && { land }),
		...(params.get("wayfield") === "1" && { wayField: true }),
		...(params.get("steward") === "1" && { townPlan: true }),
	};
}
