import { describe, expect, it } from "vitest";
import { heldKey, keyAction } from "../../src/input/keys";

describe("keyAction", () => {
	it("follows the agreed table of keys", () => {
		expect(keyAction("KeyB", false, "Z0")).toBe("openBuild");
		expect(keyAction("KeyB", false, "Z1")).toBe("closeBuild");
		expect(keyAction("KeyB", false, "Z2")).toBeNull();
		expect(keyAction("KeyR", false, "Z2")).toBe("rotatePreview");
		expect(keyAction("KeyR", false, "Z0")).toBeNull();
		expect(keyAction("KeyO", false, "Z4")).toBe("togglePriority");
		expect(keyAction("Delete", false, "Z4")).toBe("askDemolish");
		expect(keyAction("KeyF", false, "Z5")).toBe("nextFormation");
		expect(keyAction("KeyH", false, "Z4")).toBeNull();
		expect(keyAction("KeyX", false, "Z6")).toBe("retreat");
	});

	it("tells recalling and saving a group apart by shift only", () => {
		expect(keyAction("Digit2", false, "Z0")).toBe("group2");
		expect(keyAction("Digit2", true, "Z5")).toBe("saveGroup2");
		expect(keyAction("Digit2", true, "Z0")).toBeNull();
		expect(keyAction("Digit2", false, "Z2")).toBeNull();
	});

	it("leaves a dialog only by escape and the end by no key", () => {
		expect(keyAction("Escape", false, "Z7")).toBe("cancel");
		expect(keyAction("Backspace", false, "Z7")).toBe("cancel");
		expect(keyAction("KeyP", false, "Z7")).toBeNull();
		for (const code of ["Escape", "KeyM", "Enter", "KeyB"]) {
			expect(keyAction(code, false, "Z9")).toBeNull();
		}
	});

	it("ignores shift for ordinary letters", () => {
		expect(keyAction("KeyK", true, "Z0")).toBe("toggleMap");
	});
});

describe("heldKey", () => {
	it("knows the keys that work while held", () => {
		expect(heldKey("KeyW")).toEqual({ type: "pan", x: 0, y: -1 });
		expect(heldKey("KeyE")).toEqual({ type: "rotate", by: 1 });
		expect(heldKey("KeyG")).toEqual({ type: "zoom", by: -1 });
		expect(heldKey("ArrowRight")).toEqual({ type: "aim", x: 1, y: 0 });
		expect(heldKey("KeyB")).toBeNull();
	});
});
