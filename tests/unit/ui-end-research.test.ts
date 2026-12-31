/** Numbers at the end of a match with research. Board: `DeskEndResearch`. */
import { describe, expect, it } from "vitest";
import { t } from "../../src/i18n";
import { Chronicle } from "../../src/ui/chronicle";
import { researchSnapshot } from "../support/research-state";
import { tradeSnapshot } from "../support/trade-state";

const totals = (snapshot: Parameters<Chronicle["add"]>[0]) => {
	const chronicle = new Chronicle();
	chronicle.add(snapshot);
	return chronicle.totals();
};

describe("the numbers of both houses", () => {
	it("count the steps instead of the buildings", () => {
		const rows = totals({
			...researchSnapshot({
				known: ["marketOrder", "staple", "smithcraft"],
				foe: ["smithcraft"],
			}),
			winner: 0,
		});
		const row = rows.find(({ key }) => key === "end.research");
		expect(row?.values).toEqual([3, 1]);
		expect(row && t(row.key)).toBe("Erforschte Stufen");
		expect(rows.some(({ key }) => key === "end.buildings")).toBe(false);
	});

	it("stay as they were without research", () => {
		const keys = totals(tradeSnapshot()).map(({ key }) => key);
		expect(keys).toContain("end.buildings");
		expect(keys).not.toContain("end.research");
	});
});
