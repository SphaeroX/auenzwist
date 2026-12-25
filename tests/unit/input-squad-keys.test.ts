import { describe, expect, it } from "vitest";
import { keyAction } from "../../src/input/keys";

describe("keys for the strength of a squad", () => {
	it("work only while squads are chosen", () => {
		for (const state of ["Z5", "Z6"] as const) {
			expect(keyAction("KeyU", false, state)).toBe("toggleRefill");
			expect(keyAction("KeyJ", false, state)).toBe("merge");
			expect(keyAction("Delete", false, state)).toBe("askDismiss");
		}
		expect(keyAction("KeyU", false, "Z0")).toBeNull();
		expect(keyAction("KeyJ", false, "Z4")).toBeNull();
		expect(keyAction("Delete", false, "Z4")).toBe("askDemolish");
		expect(keyAction("Delete", false, "Z7")).toBeNull();
	});
});
