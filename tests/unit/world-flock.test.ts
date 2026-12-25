/** Sheep run from soldiers instead of standing between them. */
import { describe, expect, it } from "vitest";
import { METERS_PER_TILE } from "../../src/sim/protocol";
import { Flock } from "../../src/world/flock";
import { Scatter } from "../../src/world/scatter";

const flockOf = (
	places: readonly (readonly [number, number])[],
	isOpen: (x: number, y: number) => boolean = () => true,
) => {
	const scatter = new Scatter(0.9);
	for (const [x, y] of places) {
		scatter.add(x * METERS_PER_TILE, 1, y * METERS_PER_TILE, 0, 1, [1, 1, 1]);
	}
	const at = (i: number) => ({
		x: (scatter.x[i] as number) / METERS_PER_TILE,
		y: (scatter.z[i] as number) / METERS_PER_TILE,
	});
	return { scatter, at, flock: new Flock(scatter, isOpen, () => 1) };
};
const squadAt = (x: number, y: number) =>
	Array.from({ length: 12 }, (_, i) => ({
		x: x + ((i % 6) - 2.5) * 0.45,
		y: y + Math.floor(i / 6) * 0.5,
	}));
const nearest = (
	at: { x: number; y: number },
	men: { x: number; y: number }[],
) => Math.min(...men.map((man) => Math.hypot(man.x - at.x, man.y - at.y)));

describe("flock", () => {
	it("grazes in peace while nobody comes", () => {
		const { flock, at } = flockOf([[20, 20]]);
		flock.watch(squadAt(28, 20));
		for (let i = 0; i < 100; i++) expect(flock.advance(0.05)).toBe(false);
		expect(at(0)).toEqual({ x: 20, y: 20 });
	});

	it("makes way for a squad that marches through", () => {
		const { flock, at } = flockOf([
			[20, 20],
			[20.8, 20.4],
			[19.3, 19.6],
		]);
		for (let step = 0; step < 200; step++) {
			const men = squadAt(12 + step * 0.1, 20);
			flock.watch(men);
			const before = [0, 1, 2].map(at);
			flock.advance(0.1);
			for (const [i, from] of before.entries()) {
				const to = at(i);
				// Nobody jumps.
				expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(0.25);
				expect(nearest(to, men)).toBeGreaterThan(0.5);
			}
		}
	});

	it("walks home when the soldiers are gone, and then stands", () => {
		const { flock, at } = flockOf([[20, 20]]);
		for (let i = 0; i < 40; i++) {
			flock.watch(squadAt(19, 20));
			flock.advance(0.1);
		}
		expect(Math.hypot(at(0).x - 20, at(0).y - 20)).toBeGreaterThan(1);
		flock.watch([]);
		for (let i = 0; i < 600; i++) flock.advance(0.1);
		expect(at(0).x).toBeCloseTo(20, 1);
		expect(at(0).y).toBeCloseTo(20, 1);
		expect(flock.advance(0.1)).toBe(false);
	});

	it("never runs into water or houses", () => {
		const { flock, at } = flockOf([[20, 20]], (x) => x < 20.5);
		for (let i = 0; i < 80; i++) {
			flock.watch(squadAt(17 + i * 0.05, 20));
			flock.advance(0.1);
			expect(at(0).x).toBeLessThan(20.5);
		}
	});

	it("looks where it runs", () => {
		const { flock, scatter } = flockOf([[20, 20]]);
		flock.watch([{ x: 19, y: 20 }]);
		for (let i = 0; i < 12; i++) flock.advance(0.1);
		expect(scatter.sin[0]).toBeGreaterThan(0.9);
	});

	it("leaves those alone that are hidden under a house", () => {
		const { flock, scatter } = flockOf([[20, 20]]);
		scatter.hidden[0] = 1;
		flock.watch(squadAt(20, 20));
		expect(flock.advance(0.1)).toBe(false);
	});
});
