/** Window "Einstellungen": recording a key, refusals, resetting and the signs elsewhere. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import { KEY_IDS } from "../../src/input/keys";
import { Match } from "../../src/ui/match";
import { dialog, keysWindow } from "../../src/ui/parts/dialogs";
import { guidePanel } from "../../src/ui/parts/guide-panel";
import { restBar } from "../../src/ui/parts/rest-bar";
import { settingsWindow } from "../../src/ui/parts/settings-window";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { KeySettings } from "../../src/ui/settings";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { createMap, definitions, snapshot, squad } from "../support/state";

let settings: KeySettings;
const all = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];
const view = () => settingsWindow(settings, () => {});
const labelled = (label: RegExp) =>
	all(view()).find(({ attributes }) =>
		label.test(String(attributes["aria-label"])),
	);
const alerts = () =>
	all(view())
		.filter(({ attributes }) => attributes.role === "alert")
		.map(textOf);

const press = (code: string, part: Partial<KeyboardEvent> = {}) => {
	const preventDefault = vi.fn();
	const event = {
		code,
		key: "x",
		shiftKey: false,
		ctrlKey: false,
		altKey: false,
		metaKey: false,
		repeat: false,
		preventDefault,
		...part,
	};
	const isTaken = settings.keyDown(event);
	return { isTaken, prevented: preventDefault.mock.calls.length > 0 };
};

beforeEach(() => {
	settings = new KeySettings(new KeyBindings());
});

describe("recording a key", () => {
	it("takes the next key and stops", () => {
		settings.listen("toggleHold");
		expect(textOf(view())).toContain("Drück die neue Taste für „Halten“.");
		expect(press("KeyY")).toEqual({ isTaken: true, prevented: true });
		expect(settings.keys.codeOf("toggleHold")).toBe("KeyY");
		expect(settings.listening).toBeNull();
		expect(textOf(view())).toContain("Standard: H");
		expect(textOf(view())).toContain("1 Taste geändert.");
		expect(press("KeyJ").isTaken).toBe(false);
	});

	it("refuses a taken key, names the action and goes on listening", () => {
		settings.listen("toggleHold");
		press("KeyF");
		expect(alerts()).toEqual([
			"F ist schon mit „Formation wechseln“ belegt. Drück eine andere Taste.",
		]);
		expect(settings.listening).toBe("toggleHold");
		expect(settings.keys.codeOf("toggleHold")).toBe("KeyH");
		press("KeyY");
		expect(alerts()).toEqual([]);
		expect(settings.keys.codeOf("toggleHold")).toBe("KeyY");
	});

	it("refuses fixed keys and those of the browser", () => {
		settings.listen("toggleHold");
		for (const [code, text] of [
			["Enter", "Eingabe ist fest belegt."],
			["NumpadEnter", "Eingabe ist fest belegt."],
			["Space", "Leertaste ist fest belegt."],
			["ArrowUp", "Pfeil hoch ist fest belegt."],
			["Backspace", "Rücktaste ist fest belegt."],
			["ShiftLeft", "Umschalt ist fest belegt."],
			["F5", "F5 gehört dem Browser."],
			["CapsLock", "Diese Taste lässt sich nicht belegen."],
		] as const) {
			expect(press(code).prevented, code).toBe(true);
			expect(alerts(), code).toEqual([`${text} Drück eine andere Taste.`]);
		}
		press("Slash", { key: "/" });
		expect(alerts()[0]).toContain("gehört dem Browser.");
		// Shift + 7 writes a slash on a German keyboard, but the key itself is free.
		press("Digit7", { key: "/", shiftKey: true });
		expect(settings.keys.codeOf("toggleHold")).toBe("Digit7");
	});

	it("ends by escape and tab with the old key", () => {
		settings.listen("toggleHold");
		expect(press("Escape")).toEqual({ isTaken: true, prevented: true });
		expect(settings.listening).toBeNull();
		settings.listen("toggleHold");
		expect(press("Tab").prevented).toBe(false);
		expect(settings.listening).toBeNull();
		expect(settings.keys.changes).toBe(0);
	});

	it("does not count the key that began it, nor those of the browser", () => {
		settings.listen("toggleHold");
		expect(press("Enter", { repeat: true }).prevented).toBe(true);
		expect(press("KeyY", { ctrlKey: true })).toEqual({
			isTaken: false,
			prevented: false,
		});
		expect(alerts()).toEqual([]);
		expect(settings.listening).toBe("toggleHold");
	});

	it("ends without a change when the key is the present one", () => {
		settings.listen("toggleHold");
		press("KeyH");
		expect(settings.listening).toBeNull();
		expect(settings.keys.changes).toBe(0);
	});
});

describe("window of the settings", () => {
	it("offers every action that has a key", () => {
		const rows = all(view()).filter(({ attributes }) =>
			/ändern$/.test(String(attributes["aria-label"])),
		);
		expect(rows).toHaveLength(KEY_IDS.length);
		expect(KEY_IDS).toHaveLength(30);
	});

	it("tells why a single key cannot go back", () => {
		settings.keys.assign("toggleHold", "KeyY");
		settings.keys.assign("retreat", "KeyH");
		settings.reset("toggleHold");
		expect(alerts()).toEqual([
			"H gehört jetzt zu „Rückzug“. Ändere zuerst diese Taste.",
		]);
		settings.reset("retreat");
		expect(alerts()).toEqual([]);
		expect(labelled(/^Halten auf H zurücksetzen$/)).toBeDefined();
	});

	it("resets all and takes that back until it closes", () => {
		settings.keys.assign("toggleHold", "KeyY");
		settings.resetAll();
		expect(textOf(view())).toContain("Alle Tasten stehen wieder auf Standard.");
		expect(textOf(view())).toContain("Zurücksetzen widerrufen");
		settings.resetAll();
		expect(settings.keys.codeOf("toggleHold")).toBe("KeyY");
		settings.resetAll();
		settings.close();
		expect(textOf(view())).toContain("Alle zurücksetzen");
		expect(textOf(view())).toContain("Alle Tasten stehen auf Standard.");
	});

	it("locks the rows while the keys are off", () => {
		settings.toggleOff();
		settings.listen("toggleHold");
		expect(settings.listening).toBeNull();
		expect(labelled(/^Halten, /)?.attributes["aria-disabled"]).toBe("true");
		expect(textOf(view())).toContain("Die Tastenkürzel sind aus.");
	});

	it("opens from the menu and leads back there", () => {
		const match = start();
		match.setDialog({ type: "settings" });
		expect(textOf(dialog(match, settings) ?? "")).toContain("Tastenbelegung");
		match.act("cancel");
		expect(match.dialog).toEqual({ type: "menu" });
	});
});

function start(guide = false): Match {
	const sim = new FakeSim();
	const match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide,
		now: () => 0,
		keys: settings.keys,
	});
	sim.send(snapshot({ squads: [squad({ id: 50 }), squad({ id: 51 })] }));
	return match;
}

describe("signs of the keys in the interface", () => {
	const signs = (node: VNode) =>
		all(node)
			.filter(({ tag }) => tag === "kbd")
			.map(textOf);
	const shortcuts = (node: VNode) =>
		all(node).flatMap(
			({ attributes }) => attributes["aria-keyshortcuts"] ?? [],
		);

	it("follow the choice", () => {
		const match = start(true);
		expect(signs(restBar(match))).toContain("B");
		settings.keys.assign("openBuild", "Home");
		expect(signs(restBar(match))).toContain("Pos1");
		expect(shortcuts(restBar(match))).toContain("Home");
		expect(textOf(guidePanel(match) ?? "")).toContain("„Bauen“ (Pos1)");
		expect(textOf(keysWindow(settings.keys, () => {}))).toContain("Pos1, R");
	});

	it("vanish with the keys", () => {
		const match = start(true);
		match.chooseSquads([50]);
		settings.toggleOff();
		const panel = squadPanel(match, match.selectedSquads);
		// Escape stays, it is fixed.
		expect(signs(panel)).toEqual([]);
		expect(shortcuts(panel)).toEqual(["Escape"]);
		expect(textOf(guidePanel(match) ?? "")).toContain("„Bauen“ und");
		expect(textOf(keysWindow(settings.keys, () => {}))).not.toContain(
			"W A S D",
		);
	});
});

describe("choice of a group", () => {
	it("shows what each group holds and marks the present choice", () => {
		const match = start();
		match.chooseSquads([50]);
		match.toggleOverlay("groups");
		const text = () => textOf(squadPanel(match, match.selectedSquads));
		expect(text()).toContain("Mit der Ziffer rufst du sie später ab.");
		expect(text()).not.toContain("Rechtsklick auf den Boden");
		match.act("saveGroup1");
		match.chooseSquads([50, 51]);
		match.act("saveGroup2");
		match.toggleOverlay("groups");
		expect(text()).toContain("Eine belegte Gruppe wird ersetzt.");
		expect(text()).toContain("12 Mann");
		expect(text()).toContain("24 Mann, gerade gewählt");
		expect(text()).toContain("Noch frei");
		expect(text()).toContain("Umschalt+123");
	});
});
