/** Address parameters for tests: `?seed=7&tempo=8`. */
import { cleanSeed } from "./screens";

/** Above this the worker no longer keeps up, see `MAX_STEPS_PER_WAKE`. */
export const MAX_TEMPO = 20;

export interface PageOptions {
	/** Seed of the first map. */
	seed?: number;
	/** Multiplies the speed of the match. */
	tempo?: number;
}

export function readPageOptions(search: string): PageOptions {
	const params = new URLSearchParams(search);
	const seed = Number(params.get("seed"));
	const tempo = Number(params.get("tempo"));
	return {
		...(seed > 0 && { seed: cleanSeed(String(seed)) }),
		...(tempo > 0 && { tempo: Math.min(MAX_TEMPO, tempo) }),
	};
}
