import { describe, expect, it } from "vitest";
import { firstDivergence } from "../../src/sim/divergence";

/** Step, map, core, players, buildings, workers, squads, projectiles, opponent. */
const sums = (tick: number, changed: Record<number, number> = {}) =>
	Int32Array.from({ length: 9 }, (_, at) =>
		at === 0 ? tick : (changed[at] ?? at * 10),
	);

describe("firstDivergence", () => {
	it("finds nothing in equal lists", () => {
		expect(firstDivergence([], [])).toBeNull();
		expect(firstDivergence([sums(2), sums(4)], [sums(2), sums(4)])).toBeNull();
	});

	it("names the first step and all parts that differ there", () => {
		const own = [sums(2), sums(4), sums(6), sums(8)];
		const other = [
			sums(2),
			sums(4),
			sums(6, { 4: -1, 6: 0 }),
			sums(8, { 3: 1, 4: 1, 6: 1 }),
		];
		const expected = { tick: 6, parts: ["buildings", "squads"] };
		expect(firstDivergence(own, other)).toEqual(expected);
		expect(firstDivergence(other, own)).toEqual(expected);
	});

	it.each([
		[1, "map"],
		[2, "core"],
		[3, "players"],
		[4, "buildings"],
		[5, "workers"],
		[6, "squads"],
		[7, "projectiles"],
		[8, "opponent"],
	])("calls word %i %s", (at, part) => {
		expect(firstDivergence([sums(1)], [sums(1, { [at]: 0 })])).toEqual({
			tick: 1,
			parts: [part],
		});
	});

	it("compares only steps that both sides have", () => {
		const own = [sums(2, { 2: 5 }), sums(4), sums(6), sums(8, { 7: 5 })];
		expect(firstDivergence(own, [sums(4)])).toBeNull();
		expect(firstDivergence(own, [sums(3), sums(8), sums(10)])).toEqual({
			tick: 8,
			parts: ["projectiles"],
		});
	});

	it("does not rely on the order of arrival", () => {
		const own = [sums(8, { 2: 5 }), sums(4, { 3: 5 }), sums(2)];
		expect(firstDivergence(own, [sums(2), sums(4), sums(8)])).toEqual({
			tick: 4,
			parts: ["players"],
		});
	});
});
