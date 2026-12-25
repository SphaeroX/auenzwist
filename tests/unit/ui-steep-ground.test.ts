import { describe, expect, it } from "vitest";
import { TERRAINS } from "../../src/sim/protocol";
import { steepGround } from "../../src/ui/site";
import { createMap } from "../support/state";

describe("steep ground around a plot", () => {
	it("is not tinted on the river, where nobody builds anyway", () => {
		const flat = createMap();
		const map = {
			...flat,
			heights: flat.heights.slice(),
			terrain: flat.terrain.slice(),
		};
		for (let y = 0; y <= map.height; y++) {
			map.heights[y * (map.width + 1) + 22] = -5;
		}
		const onRiver = ({ x }: { x: number }) => x >= 22;
		expect(steepGround(map, 2, 20, 20).some(onRiver)).toBe(true);

		for (const terrain of ["water", "ford", "bridge"] as const) {
			for (let y = 0; y < map.height; y++) {
				map.terrain.fill(
					TERRAINS.indexOf(terrain),
					y * map.width + 22,
					y * map.width + 26,
				);
			}
			const tinted = steepGround(map, 2, 20, 20);
			expect(tinted.length).toBeGreaterThan(0);
			expect(tinted.some(onRiver)).toBe(false);
		}
	});
});
