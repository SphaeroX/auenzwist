/** Key N and the state Z8. Tables: `docs/design/screens/CONTROLS.md`, 2.2 and 2.7. */
import { describe, expect, it } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import {
	DEFAULT_CODES,
	KEY_IDS,
	keyAction,
	type MatchState,
	RESEARCH_KEY_IDS,
} from "../../src/input/keys";
import { settingsWindow } from "../../src/ui/parts/settings-window";
import { KeySettings } from "../../src/ui/settings";
import { textOf } from "../../src/ui/vdom";
import { every } from "../support/match-pages";

const IDS = [...KEY_IDS, ...RESEARCH_KEY_IDS];
const press = (state: MatchState, code: string, codes = DEFAULT_CODES) =>
	keyAction(code, false, state, codes);

function memory(codes?: Record<string, string>) {
	const items = new Map<string, string>();
	if (codes) items.set("auenzwist.keys", JSON.stringify({ codes }));
	return {
		getItem: (name: string) => items.get(name) ?? null,
		setItem: (name: string, text: string) => void items.set(name, text),
	};
}

describe("the key of the research", () => {
	it("opens and closes the window, except while something is laid or closed off", () => {
		for (const state of ["Z0", "Z1", "Z4", "Z5", "Z6", "Z8"] as const) {
			expect(press(state, "KeyN"), state).toBe("toggleResearch");
		}
		for (const state of ["Z2", "Z3", "Z7", "Z9"] as const) {
			expect(press(state, "KeyN"), state).toBeNull();
		}
	});

	it("leaves the clock and the menu within reach, and nothing else", () => {
		expect(press("Z8", "KeyP")).toBe("togglePause");
		expect(press("Z8", "Comma")).toBe("slower");
		expect(press("Z8", "Period")).toBe("faster");
		expect(press("Z8", "KeyM")).toBe("openMenu");
		expect(press("Z8", "Escape")).toBe("cancel");
		expect(press("Z8", "Backspace")).toBe("cancel");
		for (const code of ["Enter", "KeyB", "KeyK", "KeyL", "KeyC", "Digit1"]) {
			expect(press("Z8", code), code).toBeNull();
		}
	});
});

describe("the bindings", () => {
	it("know the key only where they are asked to", () => {
		expect(new KeyBindings().codes.research).toBeUndefined();
		const keys = new KeyBindings(memory(), IDS);
		expect(keys.sign("research")?.label).toBe("N");
		expect(keys.changes).toBe(0);
	});

	it("leave N to what the player put there before", () => {
		const keys = new KeyBindings(memory({ openBuild: "KeyN" }), IDS);
		expect(keys.codeOf("openBuild")).toBe("KeyN");
		expect(keys.codeOf("research")).toBeNull();
		expect(press("Z0", "KeyN", keys.codes as typeof DEFAULT_CODES)).toBe(
			"openBuild",
		);
	});

	it("change and keep another key for it", () => {
		const storage = memory();
		const keys = new KeyBindings(storage, IDS);
		expect(keys.assign("research", "KeyB")).toBe("openBuild");
		expect(keys.assign("research", "KeyY")).toBeNull();
		expect(new KeyBindings(storage, IDS).codeOf("research")).toBe("KeyY");
	});
});

describe("the settings", () => {
	const rowsOf = (keys: KeyBindings) => {
		const list = every(settingsWindow(new KeySettings(keys), () => {})).find(
			({ attributes }) => attributes["aria-labelledby"] === "set-map",
		);
		return every(list ?? { tag: "", attributes: {}, children: [] })
			.filter(({ attributes }) => attributes.class === "azs-set-name")
			.map(textOf);
	};

	it("show it below the overview map, where a row is free", () => {
		expect(rowsOf(new KeyBindings(memory(), IDS)).at(-1)).toBe("Forschung");
		expect(rowsOf(new KeyBindings())).not.toContain("Forschung");
	});
});
