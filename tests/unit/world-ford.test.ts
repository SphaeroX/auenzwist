import { describe, expect, it } from "vitest";
import { createGround } from "../../src/world/ground";
import { wideRiverMap } from "./world-wide-river";

describe("edge of a ford", () => {
	const map = wideRiverMap();
	const ground = createGround(map);
	const middle = 48;
	/** Tiles from the ford at which the bed is deep again, up and down the river. */
	const ends = (step: number, from: number): number[] => {
		const found: number[] = [];
		for (let x = middle - 1.5; x <= middle + 1.5; x += 0.25) {
			let away = 0;
			while (away < 6 && ground.bedAt(x, from + step * away) > -0.9) {
				away += 0.05;
			}
			found.push(away);
		}
		return found;
	};

	it("runs out unevenly instead of in a line across the river", () => {
		for (const away of [ends(-1, 12), ends(1, 16)]) {
			expect(Math.max(...away) - Math.min(...away)).toBeGreaterThan(0.7);
			expect(Math.max(...away)).toBeLessThan(4.5);
		}
	});

	it("slopes gently into the deep water", () => {
		for (let x = middle - 1.5; x <= middle + 1.5; x += 0.5) {
			for (let y = 7; y < 21; y += 0.5) {
				const step = ground.bedAt(x, y + 0.5) - ground.bedAt(x, y);
				expect(Math.abs(step)).toBeLessThan(1);
			}
		}
	});

	it("has shallow and deeper places, but nowhere more than knee-deep", () => {
		const depths: number[] = [];
		for (let y = 12.5; y < 16; y += 0.5) {
			for (let x = middle - 1.5; x <= middle + 1.5; x += 0.5) {
				depths.push(-ground.bedAt(x, y));
			}
		}
		expect(Math.min(...depths)).toBeGreaterThan(0);
		expect(Math.max(...depths)).toBeLessThan(0.5);
		expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(0.1);
	});
});
