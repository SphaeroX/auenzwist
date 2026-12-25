/** What the drawn map shows and where, for the overview map and the lobby. */
import { describe, expect, it } from "vitest";
import { TERRAINS } from "../../src/sim/protocol";
import { PICTURE_SIDE, planPicture } from "../../src/ui/land-picture";
import { newLand } from "../support/new-land";
import { riverMap } from "./world-fixtures";

const maps = [await newLand(1), await newLand(3, 256, 4)];
// Outside the tests: the shape of the ground takes most of the time, in a match the world has it.
const plans = maps.map((map) => planPicture(map));

describe("the drawn map", () => {
	it("draws the water where it is, with closed shores", () => {
		for (const [i, map] of maps.entries()) {
			const { shores = [] } = plans[i] ?? {};
			const scale = map.width / PICTURE_SIDE;
			const edges = shores.flatMap((shore) =>
				shore.map((a, i) => [a, shore[(i + 1) % shore.length] ?? a] as const),
			);
			/** Even-odd rule for one row: where its line crosses the shores. */
			const crossingsAt = (y: number): number[] =>
				edges.flatMap(([a, b]) =>
					a.y > y === b.y > y
						? []
						: [((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x],
				);
			let wrong = 0;
			let looked = 0;
			for (let row = 1; row < map.height; row += 3) {
				const crossings = crossingsAt((row + 0.5) / scale);
				for (let column = 1; column < map.width; column += 3) {
					const kind = TERRAINS[map.terrain[row * map.width + column] ?? 0];
					const isWet =
						kind === "water" || kind === "ford" || kind === "bridge";
					looked++;
					const x = (column + 0.5) / scale;
					const isDrawnWet = crossings.filter((at) => at > x).length % 2 === 1;
					if (isDrawnWet !== isWet) wrong++;
				}
			}
			expect(wrong / looked).toBeLessThan(0.01);
		}
	});

	it("puts trees on woods only and hills on high ground only", () => {
		for (const map of maps) {
			const { trees, hills } = planPicture(map);
			const scale = map.width / PICTURE_SIDE;
			expect(trees.length).toBeGreaterThan(60);
			expect(trees.length).toBeLessThan(1500);
			for (const { x, y } of trees) {
				const tile = Math.floor(y * scale) * map.width + Math.floor(x * scale);
				expect(TERRAINS[map.terrain[tile] ?? 0]).toBe("forest");
			}
			const mean =
				map.heights.reduce((sum, h) => sum + h, 0) / map.heights.length;
			expect(hills.length).toBeGreaterThan(0);
			for (const { x, y } of hills) {
				const corner =
					Math.round(y * scale) * (map.width + 1) + Math.round(x * scale);
				expect(map.heights[corner]).toBeGreaterThan(mean);
			}
		}
	});

	it("names the three markets and all crossings", () => {
		for (const map of maps) {
			const plan = planPicture(map);
			expect(plan.markets.map(({ name }) => name)).toEqual([
				"bridge",
				"west",
				"ford",
			]);
			expect(plan.bridges).toHaveLength(1);
			expect(plan.fords.length).toBeGreaterThanOrEqual(2);
			expect(plan.ways.length).toBeGreaterThan(3);
		}
	});

	it("also draws the first land, which has no markets", () => {
		const plan = planPicture(riverMap(48));
		expect(plan.markets).toEqual([]);
		expect(plan.shores.length).toBeGreaterThan(0);
	});
});
