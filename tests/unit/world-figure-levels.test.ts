/** Weak graphics chips draw fewer men in full, so that a large fight stays smooth. */
import { describe, expect, it } from "vitest";
import { FIGURE_LEVELS, figureLevelOf } from "../../src/world/figure-models";
import { QUALITY_SETTINGS } from "../../src/world/quality";

/** How many of so many men of this height are drawn in each level. */
function draw(men: number, pixels: number, limits: readonly number[]) {
	const drawn = [0, 0, 0];
	for (let i = 0; i < men; i++) {
		const level = figureLevelOf(pixels, drawn, limits);
		drawn[level] = (drawn[level] as number) + 1;
	}
	return drawn;
}

describe("the level of a figure", () => {
	it("follows its height on the screen", () => {
		const { figureLimits } = QUALITY_SETTINGS.high;
		const [near, mid] = FIGURE_LEVELS.map(({ pixels }) => pixels);
		expect(draw(1, near as number, figureLimits)).toEqual([1, 0, 0]);
		expect(draw(1, mid as number, figureLimits)).toEqual([0, 1, 0]);
		expect(draw(1, (mid as number) - 1, figureLimits)).toEqual([0, 0, 1]);
	});

	it("keeps the numbers of high and medium and draws fewer in full on low", () => {
		const of = (quality: "low" | "medium" | "high") =>
			draw(800, 80, QUALITY_SETTINGS[quality].figureLimits);
		expect(of("high")).toEqual([60, 220, 520]);
		expect(of("medium")).toEqual([60, 220, 520]);
		const low = of("low");
		expect(low[0]).toBeLessThanOrEqual(30);
		expect((low[0] as number) + (low[1] as number)).toBeLessThanOrEqual(130);
		// A whole squad close by is always drawn in full.
		expect(low[0]).toBeGreaterThanOrEqual(12);
	});
});
