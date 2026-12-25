import { describe, expect, it } from "vitest";
import { createRandom, shuffleInPlace } from "../../benchmarks/shared/random";

describe("random sequence", () => {
	it("matches the minstd_rand check value after 10,000 steps", () => {
		const random = createRandom(1);
		let state = 0;
		for (let i = 0; i < 10_000; i++) state = random.nextState();
		expect(state).toBe(399_268_537);
	});

	it("starts the scene seed with the documented states", () => {
		const random = createRandom(20_261_223);
		expect([
			random.nextState(),
			random.nextState(),
			random.nextState(),
		]).toEqual([924_436_048, 889_771_995, 511_030_645]);
	});

	it("maps the state to [0, 1)", () => {
		expect(createRandom(20_261_223).next()).toBe(924_436_047 / 2_147_483_646);
	});

	it("rejects seeds outside the generator range", () => {
		for (const seed of [0, -1, 1.5, 2_147_483_647, Number.NaN]) {
			expect(() => createRandom(seed)).toThrow(RangeError);
		}
	});

	it("shuffles repeatably without losing entries", () => {
		const source = Array.from({ length: 50 }, (_, i) => i);
		const first = shuffleInPlace([...source], createRandom(7));
		const second = shuffleInPlace([...source], createRandom(7));
		expect(first).toEqual(second);
		expect(first).not.toEqual(source);
		expect([...first].sort((a, b) => a - b)).toEqual(source);
	});
});
