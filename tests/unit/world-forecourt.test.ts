/**
 * The bare place before a castle looks like a way, so the simulation has to treat exactly that
 * place as one. Needs `npm run build:sim`.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { decodeMap, decodeWays } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { createGround, MARGIN } from "../../src/world/ground";
import { adoptTrails, layOutWays, paintWays } from "../../src/world/ways";
import { paintWear, wearSizeFor } from "../../src/world/wear";
import { building } from "../support/state";

const CASTLE = 8;
/** Share of bare earth from which a tile looks like a way, and below which it does not. */
const BARE = 0.42;

it("is bare exactly where it helps", async () => {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	for (const seed of [5, 7, 11]) {
		engine.create(seed, 0, { size: 128, seats: 2 });
		const map = decodeMap(engine.map(), engine.places());
		const { trails } = decodeWays(engine.ways());
		const ground = createGround(map, CASTLE);
		adoptTrails(ground, CASTLE, trails);
		const side = wearSizeFor(map);
		const pixels = new Uint8Array(side * side * 4);
		const castles = map.castles.map(({ x, y }, id) =>
			building({ id, kind: "castle", x, y }),
		);
		paintWear(pixels, map, castles, () => CASTLE);
		paintWays(pixels, ground, layOutWays(ground, CASTLE));
		const scale = side / (map.width + 2 * MARGIN);
		/** Mean of the middle half of a tile. */
		const earthOn = (x: number, y: number) => {
			let [sum, count] = [0, 0];
			for (let dy = 0.25; dy <= 0.75; dy += 0.125) {
				for (let dx = 0.25; dx <= 0.75; dx += 0.125) {
					const column = Math.floor((x + dx + MARGIN) * scale);
					const row = Math.floor((y + dy + MARGIN) * scale);
					sum += (pixels[(row * side + column) * 4] ?? 0) / 255;
					count++;
				}
			}
			return sum / count;
		};
		const helps = (x: number, y: number) =>
			trails.some((trail) =>
				trail.some((tile) => Math.hypot(tile.x - x, tile.y - y) === 0),
			);
		const isBesideWay = (x: number, y: number) =>
			trails.some((trail) =>
				trail.some((tile) => Math.hypot(tile.x - x, tile.y - y) < 1.5),
			);
		for (const { x, y } of map.castles) {
			for (let row = y + CASTLE; row < y + CASTLE + 4; row++) {
				for (let column = x + 1; column < x + CASTLE - 1; column++) {
					const earth = earthOn(column, row);
					const name = `seed ${seed}: ${column - x}, ${row - y}`;
					if (row < y + CASTLE + 2) {
						expect(helps(column, row), name).toBe(true);
						expect(earth, name).toBeGreaterThan(BARE);
					} else if (row > y + CASTLE + 2 && !isBesideWay(column, row)) {
						expect(earth, name).toBeLessThan(0.1);
					}
				}
			}
		}
	}
});
