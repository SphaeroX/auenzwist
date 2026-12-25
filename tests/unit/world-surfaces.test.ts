import { describe, expect, it } from "vitest";
import { createGround, MARGIN } from "../../src/world/ground";
import { paintGround } from "../../src/world/ground-paint";
import { createRiver } from "../../src/world/river";
import { LAYERS } from "../../src/world/surface-layers";
import { paintLayers } from "../../src/world/surface-textures";
import { riverMap } from "./world-fixtures";

describe("surface textures", () => {
	const size = 32;
	const pixels = paintLayers(size);

	it("fills every layer with an opaque picture", () => {
		expect(pixels.length).toBe(size * size * 4 * LAYERS.length);
		for (let layer = 0; layer < LAYERS.length; layer++) {
			const at = layer * size * size * 4;
			const part = pixels.subarray(at, at + size * size * 4);
			expect(Math.max(...part.filter((_, i) => i % 4 !== 3))).toBeGreaterThan(
				90,
			);
			expect(part.every((value, i) => i % 4 !== 3 || value === 255)).toBe(true);
		}
	});

	it("is the same in every run", () => {
		expect(paintLayers(size)).toEqual(pixels);
	});
});

describe("ground picture", () => {
	// Without castles there are no fields.
	const map = { ...riverMap(), castles: [] };
	const ground = createGround(map);
	const size = 176;
	const pixels = paintGround(ground, size);
	const at = (x: number, y: number) => {
		const side = map.width + 2 * MARGIN;
		const column = Math.floor(((x + MARGIN) / side) * size);
		const row = Math.floor(((y + MARGIN) / side) * size);
		return [
			...pixels.subarray(
				(row * size + column) * 4,
				(row * size + column) * 4 + 3,
			),
		];
	};

	it("is green on meadows and sandy at the bank", () => {
		const [r = 0, g = 0, b = 0] = at(3.5, 12.5);
		expect(g).toBeGreaterThan(r);
		expect(r).toBeGreaterThan(b);
		const [bankR = 0, bankG = 0] = at(11.3, 12.5);
		expect(bankR).toBeGreaterThan(bankG);
	});
});

describe("river", () => {
	it("covers the water and runs steadily along it", () => {
		const river = createRiver(createGround(riverMap()));
		expect(river.isWet(12, 12)).toBe(true);
		expect(river.isWet(2, 12)).toBe(false);
		const steps = [];
		for (let y = 2; y < 20; y++) {
			steps.push(river.along(12.5, y + 1) - river.along(12.5, y));
		}
		const bank = [11.2, 11.8, 12.5, 13.2, 13.8].map((x) => river.across(x, 12));
		const side = Math.sign((bank[4] ?? 0) - (bank[0] ?? 0));
		for (let i = 1; i < bank.length; i++) {
			expect(((bank[i] ?? 0) - (bank[i - 1] ?? 0)) * side).toBeGreaterThan(0.1);
		}
		const direction = Math.sign(steps[0] ?? 0);
		expect(direction).not.toBe(0);
		for (const step of steps) {
			expect(step * direction).toBeGreaterThan(0.6);
			expect(step * direction).toBeLessThan(1.4);
		}
	});
});
