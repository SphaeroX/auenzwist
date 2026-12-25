import { describe, expect, it } from "vitest";
import {
	maskDifference,
	meanColorDifference,
	toMask,
} from "../../benchmarks/run/still-comparison";

/** RGBA pixels from gray values. */
const gray = (...values: number[]) =>
	Uint8Array.from(values.flatMap((value) => [value, value, value, 255]));

describe("still image comparison", () => {
	it("turns black and white pixels into a mask", () => {
		expect([...toMask(gray(0, 255, 127, 128))]).toEqual([0, 1, 0, 1]);
	});

	it("divides the differing pixels by the union of both masks", () => {
		// Union 4 pixels, 1 only in a, 1 only in b.
		const a = Uint8Array.of(1, 1, 1, 0, 0, 0);
		const b = Uint8Array.of(0, 1, 1, 1, 0, 0);
		expect(maskDifference(a, b)).toBe(0.5);
		expect(maskDifference(b, a)).toBe(0.5);
		expect(maskDifference(a, a)).toBe(0);
	});

	it("gives 1 for masks without a common pixel", () => {
		expect(maskDifference(Uint8Array.of(1, 0), Uint8Array.of(0, 1))).toBe(1);
	});

	it("rejects empty masks and different sizes", () => {
		const empty = new Uint8Array(3);
		expect(() => maskDifference(empty, empty)).toThrow(/empty/i);
		expect(() => maskDifference(empty, Uint8Array.of(1))).toThrow(/size/i);
	});

	it("averages the color difference over red, green and blue", () => {
		const a = Uint8Array.of(10, 20, 30, 255, 0, 0, 0, 255);
		const b = Uint8Array.of(13, 20, 24, 0, 0, 0, 3, 255);
		expect(meanColorDifference(a, b)).toBe(2);
		expect(() => meanColorDifference(a, gray(1))).toThrow(/size/i);
	});
});
