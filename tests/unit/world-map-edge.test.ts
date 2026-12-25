import { describe, expect, it } from "vitest";
import { type GameMap, TERRAINS } from "../../src/sim/protocol";
import { createGround, MARGIN } from "../../src/world/ground";
import { paintGround } from "../../src/world/ground-paint";
import { plantNature } from "../../src/world/nature";
import { riverMap } from "./world-fixtures";

/** The land of the fixture with one kind of ground along its western edge. */
function withEdge(kind: (typeof TERRAINS)[number]): GameMap {
	const map = { ...riverMap(), castles: [] };
	const terrain = map.terrain.slice();
	for (let row = 0; row < map.height; row++) {
		terrain.fill(TERRAINS.indexOf(kind), row * map.width, row * map.width + 4);
	}
	return { ...map, terrain };
}

describe("land around the map", () => {
	const size = 528;
	const brightness = (map: GameMap, pixels: Uint8Array, column: number) => {
		const perTile = size / (map.width + 2 * MARGIN);
		const x = Math.floor((column + MARGIN) * perTile);
		let sum = 0;
		for (let row = 4; row < map.height - 4; row++) {
			const y = Math.floor((row + MARGIN) * perTile);
			sum += pixels[(y * size + x) * 4 + 1] ?? 0;
		}
		return sum / (map.height - 8);
	};

	it("does not carry bare forest floor far beyond the edge", () => {
		const map = withEdge("forest");
		const wood = paintGround(createGround(map), size);
		const meadow = paintGround(createGround(withEdge("grass")), size);
		const difference = (column: number) =>
			brightness(map, meadow, column) - brightness(map, wood, column);
		expect(difference(2)).toBeGreaterThan(15);
		expect(Math.abs(difference(-9))).toBeLessThan(1);
	});

	it("lets a wood at the edge go on for a few tiles", () => {
		const treesBeyond = (map: GameMap) => {
			const { conifers, broadleaves } = plantNature(createGround(map));
			let count = 0;
			for (const scatter of [conifers, broadleaves]) {
				for (let i = 0; i < scatter.count; i++) {
					const x = (scatter.x[i] ?? 0) / 4;
					if (x < 0 && x > -4) count++;
				}
			}
			return count;
		};
		const map = withEdge("forest");
		expect(treesBeyond(map)).toBeGreaterThan(map.height * 3);
	});
});
