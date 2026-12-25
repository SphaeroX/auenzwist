/** Sheep whose pasture is gone come to rest somewhere else. */
import { describe, expect, it } from "vitest";
import { METERS_PER_TILE } from "../../src/sim/protocol";
import { Flock } from "../../src/world/flock";
import { Scatter } from "../../src/world/scatter";

/** Drives one sheep away from its pasture at 20, 20 and then takes the pasture from it. */
function chaseAndBlock(isBlocked: (x: number, y: number) => boolean) {
	const scatter = new Scatter(0.9);
	scatter.add(20 * METERS_PER_TILE, 1, 20 * METERS_PER_TILE, 0, 1, [1, 1, 1]);
	let isBuilt = false;
	const flock = new Flock(
		scatter,
		(x, y) => !(isBuilt && isBlocked(x, y)),
		() => 1,
	);
	const at = () => ({
		x: (scatter.x[0] as number) / METERS_PER_TILE,
		y: (scatter.z[0] as number) / METERS_PER_TILE,
	});
	for (let i = 0; i < 40; i++) {
		flock.watch([{ x: 19, y: 20 }]);
		flock.advance(0.1);
	}
	flock.watch([]);
	isBuilt = true;
	return { flock, at };
}
const isInside = (x: number, y: number, half: number) =>
	Math.max(Math.abs(x - 20), Math.abs(y - 20)) < half;

describe("a sheep that cannot go home", () => {
	it.each([
		["under a house", (x: number, y: number) => isInside(x, y, 1.2)],
		[
			"behind a closed ring of houses",
			(x: number, y: number) => isInside(x, y, 1.2) && !isInside(x, y, 0.6),
		],
	])("comes to rest when its pasture lies %s", (_, isBlocked) => {
		const { flock, at } = chaseAndBlock(isBlocked);
		const steps = 60 * 60;
		for (let i = 0; i < steps; i++) flock.advance(1 / 60);
		const rest = at();
		expect(isBlocked(rest.x, rest.y)).toBe(false);
		for (let i = 0; i < steps; i++) {
			expect(flock.advance(1 / 60)).toBe(false);
		}
		expect(at()).toEqual(rest);
	});

	it("still walks around a house that stands in its way", () => {
		const { flock, at } = chaseAndBlock(
			(x, y) => x > 20.8 && x < 21.8 && Math.abs(y - 20) < 0.5,
		);
		for (let i = 0; i < 120 * 60; i++) flock.advance(1 / 60);
		expect(at().x).toBeCloseTo(20, 1);
		expect(at().y).toBeCloseTo(20, 1);
	});

	it("runs from soldiers at its new place, too, and returns there", () => {
		const { flock, at } = chaseAndBlock((x, y) => isInside(x, y, 1.2));
		for (let i = 0; i < 600; i++) flock.advance(0.1);
		const rest = at();
		for (let i = 0; i < 20; i++) {
			flock.watch([{ x: rest.x - 1, y: rest.y }]);
			flock.advance(0.1);
		}
		expect(Math.hypot(at().x - rest.x, at().y - rest.y)).toBeGreaterThan(1);
		flock.watch([]);
		for (let i = 0; i < 600; i++) flock.advance(0.1);
		expect(at().x).toBeCloseTo(rest.x, 1);
		expect(at().y).toBeCloseTo(rest.y, 1);
	});
});
