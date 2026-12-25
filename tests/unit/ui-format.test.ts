import { describe, expect, it } from "vitest";
import { formatNumber, formatSeconds, formatTicks } from "../../src/ui/format";

describe("format", () => {
	it("separates thousands with a narrow fixed space", () => {
		expect([7, 1860, 1234567].map(formatNumber)).toEqual([
			"7",
			"1\u202f860",
			"1\u202f234\u202f567",
		]);
	});

	it("writes times as minutes and seconds", () => {
		expect(formatTicks(9800)).toBe("16:20");
		expect(formatSeconds(4.2)).toBe("0:05");
	});
});
