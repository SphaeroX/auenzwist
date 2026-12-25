/** Whole sentences for keys that cannot be chosen, with the signs of the player's keyboard. */
import { beforeEach, describe, expect, it } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import { KeySettings } from "../../src/ui/settings";

let settings: KeySettings;
beforeEach(() => {
	settings = new KeySettings(new KeyBindings());
});

function refuse(code: string, key: string) {
	settings.listen("toggleHold");
	settings.keyDown({
		code,
		key,
		ctrlKey: false,
		altKey: false,
		metaKey: false,
		repeat: false,
		preventDefault: () => {},
	});
	const { text, label } = settings.trouble ?? {};
	return { text, label };
}
const IMPOSSIBLE =
	"Diese Taste lässt sich nicht belegen. Drück eine andere Taste.";
const ofBrowser = (label: string) => ({
	label,
	text: `${label} gehört dem Browser. Drück eine andere Taste.`,
});

describe("keys for the search of the browser", () => {
	const german = new Map([
		["Slash", "-"],
		["Quote", "ä"],
	]);
	const american = new Map([
		["Slash", "/"],
		["Quote", "'"],
	]);

	it.each([
		["known", german],
		["unknown", null],
	])("only cannot be chosen on a German keyboard, layout %s", (_, layout) => {
		settings.keys.layout = layout;
		expect(refuse("Slash", "-")).toEqual({ label: "-", text: IMPOSSIBLE });
		expect(refuse("Quote", "ä")).toEqual({ label: "Ä", text: IMPOSSIBLE });
	});

	it.each([
		["known", american],
		["unknown", null],
	])("belong to it where they write its signs, layout %s", (_, layout) => {
		settings.keys.layout = layout;
		expect(refuse("Slash", "/")).toEqual(ofBrowser("/"));
		expect(refuse("Quote", "'")).toEqual(ofBrowser("'"));
	});

	it("have a name on the number pad", () => {
		expect(refuse("NumpadDivide", "/")).toEqual(ofBrowser("Num ÷"));
	});
});

describe("resetting", () => {
	it("changes nothing while the keys are off", () => {
		settings.keys.assign("toggleHold", "KeyY");
		settings.toggleOff();
		settings.reset("toggleHold");
		settings.resetAll();
		expect(settings.keys.codeOf("toggleHold")).toBe("KeyY");
	});
});
