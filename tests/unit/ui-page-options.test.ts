import { describe, expect, it } from "vitest";
import { MAX_TEMPO, readPageOptions } from "../../src/ui/page-options";

describe("readPageOptions", () => {
	it("changes nothing without parameters", () => {
		expect(readPageOptions("")).toEqual({});
	});

	it("reads seed and tempo", () => {
		expect(readPageOptions("?seed=7&tempo=8")).toEqual({ seed: 7, tempo: 8 });
	});

	it("ignores nonsense and keeps values inside their limits", () => {
		expect(readPageOptions("?seed=abc&tempo=-3")).toEqual({});
		expect(readPageOptions("?seed=0&tempo=0")).toEqual({});
		expect(readPageOptions("?seed=99999999&tempo=5000")).toEqual({
			seed: 999_999,
			tempo: MAX_TEMPO,
		});
	});
});
