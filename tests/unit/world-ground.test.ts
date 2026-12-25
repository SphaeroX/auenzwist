import { describe, expect, it } from "vitest";
import { createGround, findBridges } from "../../src/world/ground";
import { riverMap } from "./world-fixtures";

describe("ground", () => {
	const map = riverMap();
	const ground = createGround(map);

	it("keeps the heights of the map away from the river", () => {
		expect(ground.heightAt(4, 12)).toBeCloseTo(1, 0);
		expect(ground.terrainAt(4.5, 12.5)).toBe("grass");
	});

	it("lies below the water surface in the river", () => {
		expect(ground.heightAt(12.5, 12.5)).toBeLessThan(-0.5);
		expect(ground.terrainAt(12.5, 12.5)).toBe("water");
	});

	it("is shallow in the ford, so that figures only wade", () => {
		const height = ground.heightAt(12.5, 16.5);
		expect(height).toBeLessThan(0);
		expect(height).toBeGreaterThan(-0.5);
	});

	it("carries figures on the deck of the bridge, not through the water", () => {
		expect(ground.heightAt(12.5, 6.5)).toBeGreaterThan(1);
		expect(ground.bedAt(12.5, 6.5)).toBeLessThan(0);
	});

	it("has no step where the bridge meets the bank", () => {
		let before = ground.heightAt(9, 6.5);
		for (let x = 9; x < 16; x += 0.05) {
			const height = ground.heightAt(x, 6.5);
			expect(Math.abs(height - before)).toBeLessThan(0.3);
			before = height;
		}
	});

	it("continues beyond the edge of the map", () => {
		expect(Number.isFinite(ground.heightAt(-10, 40))).toBe(true);
		expect(ground.heightAt(12.5, -8)).toBeLessThan(0);
	});

	it("finds the bridge and its direction", () => {
		expect(findBridges(map)).toEqual([
			{ x0: 11, y0: 6, x1: 14, y1: 7, alongX: true },
		]);
	});
});
