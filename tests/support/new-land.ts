/** New lands as the display gets them, drawn by the real `sim.wasm`. Needs `npm run build:sim`. */
import { readFileSync } from "node:fs";
import { decodeMap } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import type { GameMap, Land } from "../../src/sim/protocol";

const engine = loadEngine(readFileSync("src/sim/generated/sim.wasm"));

export async function newLand(
	seed: number,
	size: Land["size"] = 128,
	seats: Land["seats"] = 2,
): Promise<GameMap> {
	const { map, places } = (await engine).preview(seed, { size, seats });
	return decodeMap(map, places);
}
