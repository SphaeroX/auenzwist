/** Keys that the player can change: conflicts, resetting and what survives a reload. */
import { describe, expect, it } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import { heldKey, KEY_IDS, keyAction } from "../../src/input/keys";

class Store {
	constructor(public text: string | null = null) {}
	getItem = () => this.text;
	setItem = (_: string, text: string) => {
		this.text = text;
	};
}

describe("changing a key", () => {
	it("moves the action to the new key and frees the old one", () => {
		const keys = new KeyBindings();
		expect(keys.assign("toggleHold", "KeyY")).toBeNull();
		expect(keyAction("KeyY", false, "Z5", keys.codes)).toBe("toggleHold");
		expect(keyAction("KeyH", false, "Z5", keys.codes)).toBeNull();
		expect(keys.assign("retreat", "KeyH")).toBeNull();
		expect(keyAction("KeyH", false, "Z5", keys.codes)).toBe("retreat");
	});

	it("is refused when the key works in the same state, and names the action", () => {
		const keys = new KeyBindings();
		expect(keys.assign("toggleHold", "KeyF")).toBe("nextFormation");
		expect(keys.assign("togglePriority", "KeyW")).toBe("panUp");
		expect(keys.assign("panUp", "Digit2")).toBe("group2");
		expect(keys.codeOf("toggleHold")).toBe("KeyH");
		expect(keys.changes).toBe(0);
	});

	it("allows one key for two actions that never meet", () => {
		const keys = new KeyBindings();
		expect(keys.assign("togglePriority", "KeyH")).toBeNull();
		expect(keyAction("KeyH", false, "Z4", keys.codes)).toBe("togglePriority");
		expect(keyAction("KeyH", false, "Z5", keys.codes)).toBe("toggleHold");
	});

	it("covers keys that are held", () => {
		const keys = new KeyBindings();
		expect(keys.assign("panUp", "KeyZ")).toBeNull();
		expect(heldKey("KeyZ", keys.codes)).toEqual({ type: "pan", x: 0, y: -1 });
		expect(heldKey("KeyW", keys.codes)).toBeNull();
		expect(heldKey("ArrowUp", keys.codes)?.type).toBe("aim");
	});

	it("takes recalling and saving a group along", () => {
		const keys = new KeyBindings();
		keys.assign("group1", "KeyY");
		expect(keyAction("KeyY", false, "Z0", keys.codes)).toBe("group1");
		expect(keyAction("KeyY", true, "Z5", keys.codes)).toBe("saveGroup1");
		expect(keyAction("KeyY", true, "Z0", keys.codes)).toBeNull();
	});
});

describe("resetting", () => {
	it("needs a free standard key", () => {
		const keys = new KeyBindings();
		keys.assign("toggleHold", "KeyY");
		keys.assign("retreat", "KeyH");
		expect(keys.reset("toggleHold")).toBe("retreat");
		expect(keys.codeOf("toggleHold")).toBe("KeyY");
		expect(keys.reset("retreat")).toBeNull();
		expect(keys.reset("toggleHold")).toBeNull();
		expect(keys.changes).toBe(0);
	});

	it("of all keys can be taken back until the next change", () => {
		const keys = new KeyBindings();
		keys.assign("toggleHold", "KeyY");
		keys.resetAll();
		expect(keys.codeOf("toggleHold")).toBe("KeyH");
		expect(keys.canUndo).toBe(true);
		keys.undo();
		expect(keys.codeOf("toggleHold")).toBe("KeyY");
		keys.resetAll();
		keys.assign("merge", "KeyY");
		expect(keys.canUndo).toBe(false);
	});
});

describe("switching all keys off", () => {
	it("leaves only the fixed keys and keeps the own choice", () => {
		const store = new Store();
		const keys = new KeyBindings(store);
		keys.assign("toggleHold", "KeyY");
		keys.setOff(true);
		expect(keyAction("KeyY", false, "Z5", keys.codes)).toBeNull();
		expect(heldKey("KeyW", keys.codes)).toBeNull();
		expect(keyAction("Escape", false, "Z5", keys.codes)).toBe("cancel");
		expect(keyAction("Enter", false, "Z5", keys.codes)).toBe("confirm");
		expect(heldKey("ArrowUp", keys.codes)).not.toBeNull();
		expect(keys.sign("toggleHold")).toBeUndefined();
		const again = new KeyBindings(store);
		expect(again.off).toBe(true);
		again.setOff(false);
		expect(again.codeOf("toggleHold")).toBe("KeyY");
	});
});

describe("stored keys", () => {
	it("come back after a reload", () => {
		const store = new Store();
		const keys = new KeyBindings(store);
		keys.assign("panLeft", "Home");
		keys.assign("openMenu", "F1");
		const again = new KeyBindings(store);
		expect(again.codeOf("panLeft")).toBe("Home");
		expect(again.codeOf("openMenu")).toBe("KeyM");
	});

	it("never get in the way when they are broken or old", () => {
		const standard = new KeyBindings().codes;
		for (const text of [
			"",
			"{",
			"null",
			"7",
			"[]",
			'{"codes":7}',
			'{"codes":null,"off":"yes"}',
			'{"codes":{"toggleHold":5,"noSuch":"KeyY","retreat":"Escape","merge":"F5"}}',
			'{"codes":{"__proto__":"KeyY","constructor":"KeyZ"}}',
		]) {
			const keys = new KeyBindings(new Store(text));
			expect(keys.codes, text).toEqual(standard);
			expect(keys.off, text).toBe(false);
		}
	});

	it("win against the standard key of an action that came later", () => {
		const keys = new KeyBindings(
			new Store('{"codes":{"toggleHold":"KeyU","retreat":"KeyU"}}'),
		);
		expect(keys.codeOf("toggleHold")).toBe("KeyU");
		expect(keys.codeOf("retreat")).toBe("KeyX");
		expect(keys.codeOf("toggleRefill")).toBeNull();
		expect(keys.reset("toggleRefill")).toBe("toggleHold");
		keys.reset("toggleHold");
		expect(keys.codeOf("toggleRefill")).toBe("KeyU");
	});

	it("do without a storage that refuses", () => {
		const refuse = () => {
			throw new Error("denied");
		};
		const keys = new KeyBindings({ getItem: refuse, setItem: refuse });
		expect(keys.assign("toggleHold", "KeyY")).toBeNull();
		expect(keys.codeOf("toggleHold")).toBe("KeyY");
	});

	it("cannot make one key do two things in one state", () => {
		const everything = Object.fromEntries(KEY_IDS.map((id) => [id, "KeyY"]));
		const { codes } = new KeyBindings(
			new Store(JSON.stringify({ codes: everything })),
		);
		const inRest = KEY_IDS.filter((id) => codes[id] === "KeyY").length;
		// Only actions that never meet may share it.
		expect(inRest).toBe(1);
	});
});

describe("signs on the buttons", () => {
	it("follow the choice and the keyboard of the player", () => {
		const keys = new KeyBindings();
		expect(keys.sign("askDemolish")).toEqual({
			label: "Entf",
			shortcut: "Delete",
		});
		expect(keys.sign("slower")?.label).toBe("Komma");
		keys.assign("toggleHold", "KeyY");
		// Without news from the browser the German keyboard counts.
		expect(keys.sign("toggleHold")?.label).toBe("Z");
		keys.layout = new Map([["KeyY", "y"]]);
		expect(keys.sign("toggleHold")).toEqual({ label: "Y", shortcut: "Y" });
	});
});
