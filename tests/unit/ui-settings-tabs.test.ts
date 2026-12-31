/**
 * Three tabs in the settings: keys, sound, graphics. Boards: `DeskSettingsTabs`,
 * `DeskSettingsTone`, `DeskSettingsGraphics`; the way with the keys: `CONTROLS.md` 2.7.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import { settingsWindow } from "../../src/ui/parts/settings-window";
import { KeySettings } from "../../src/ui/settings";
import { textOf, type VNode } from "../../src/ui/vdom";

let settings: KeySettings;
beforeEach(() => {
	settings = new KeySettings(new KeyBindings());
});

const all = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];
const view = () => all(settingsWindow(settings, () => {}));
const withRole = (role: string) =>
	view().filter(({ attributes }) => attributes.role === role);
const one = (role: string, name: string) => {
	const found = withRole(role).find((node) => textOf(node).startsWith(name));
	if (!found) throw new Error(`no ${role} ${name}`);
	return found;
};
const click = (node: VNode) => (node.attributes.onClick as () => void)();
/** Presses a key and tells which element would get the focus. */
function press(node: VNode, key: string, held: object = {}) {
	const focused: string[] = [];
	const preventDefault = vi.fn();
	(node.attributes.onKeydown as (event: unknown) => void)({
		key,
		...held,
		preventDefault,
		currentTarget: {
			querySelector: (selector: string) => ({
				focus: () => focused.push(selector),
			}),
		},
	});
	return { focused, isTaken: preventDefault.mock.calls.length > 0 };
}
const chosenTab = () =>
	withRole("tab")
		.filter(({ attributes }) => attributes["aria-selected"] === "true")
		.map(textOf);
const shownPanels = () =>
	withRole("tabpanel").filter(({ attributes }) => !attributes.hidden);

describe("the tabs", () => {
	it("begin with the keys and keep all areas in the tree", () => {
		expect(withRole("tab").map(textOf)).toEqual(["Tasten", "Ton", "Grafik"]);
		expect(chosenTab()).toEqual(["Tasten"]);
		expect(withRole("tabpanel")).toHaveLength(3);
		expect(shownPanels().map(textOf)[0]).toContain("Tastenbelegung");
	});

	it("belong to their areas and are a single stop for Tab", () => {
		for (const name of ["Tasten", "Ton", "Grafik"]) {
			click(one("tab", name));
			expect(chosenTab()).toEqual([name]);
			const [panel, ...others] = shownPanels();
			expect(others).toEqual([]);
			const tab = one("tab", name).attributes;
			expect(panel?.attributes.id).toBe(tab["aria-controls"]);
			expect(panel?.attributes["aria-labelledby"]).toBe(tab.id);
			expect(
				withRole("tab").map(({ attributes }) => attributes.tabindex),
			).toEqual(
				["Tasten", "Ton", "Grafik"].map((other) => (other === name ? 0 : -1)),
			);
		}
	});

	it("change with the arrow keys, round and round, and take the focus along", () => {
		const list = () => withRole("tablist")[0] as VNode;
		const id = () => `#${one("tab", chosenTab()[0] ?? "").attributes.id}`;
		for (const [key, name] of [
			["ArrowRight", "Ton"],
			["ArrowRight", "Grafik"],
			["ArrowRight", "Tasten"],
			["ArrowLeft", "Grafik"],
			["ArrowLeft", "Ton"],
		] as const) {
			const { focused, isTaken } = press(list(), key);
			expect(chosenTab()).toEqual([name]);
			expect(focused).toEqual([id()]);
			expect(isTaken).toBe(true);
		}
		for (const [key, held] of [
			["ArrowDown", {}],
			["x", {}],
			["ArrowLeft", { altKey: true }],
		] as const) {
			expect(press(list(), key, held)).toEqual({ focused: [], isTaken: false });
		}
		expect(chosenTab()).toEqual(["Ton"]);
	});

	it("end a recording without a change", () => {
		settings.listen("toggleHold");
		click(one("tab", "Ton"));
		expect(settings.listening).toBeNull();
		expect(settings.keys.changes).toBe(0);
	});

	it("tell every change, and start again with the keys", () => {
		const told = vi.fn();
		settings.onChange = told;
		click(one("tab", "Grafik"));
		expect(told).toHaveBeenCalledTimes(1);
		settings.close();
		expect(chosenTab()).toEqual(["Tasten"]);
	});

	it("have the foot of their area", () => {
		const foot = () => textOf(view().find(({ tag }) => tag === "footer") ?? "");
		expect(foot()).toContain("Alle Tasten stehen auf Standard.");
		expect(foot()).toContain("Alle zurücksetzen");
		click(one("tab", "Ton"));
		expect(foot()).toBe("FertigEsc");
		click(one("tab", "Grafik"));
		expect(foot()).toBe("Gilt ab der nächsten Partie.FertigEsc");
	});
});

describe("the area for the sound", () => {
	const sliders = () =>
		view().filter(({ attributes }) => attributes.type === "range");
	const toggle = (name: string) => {
		const found = view().find(
			(node) => node.tag === "button" && textOf(node) === name,
		);
		if (!found) throw new Error(`no ${name}`);
		return found;
	};

	it("has a switch and a volume of its own for battle and music", () => {
		const { sound } = settings;
		expect(sliders().map((s) => s.attributes["aria-label"])).toEqual([
			"Lautstärke der Kampfgeräusche",
			"Lautstärke der Musik",
		]);
		const [, music] = sliders();
		expect(music?.attributes["aria-valuetext"]).toBe("40 Prozent");
		const input = music?.attributes.onInput as (event: unknown) => void;
		input({ target: { value: "65" } });
		expect([sound.volume, sound.musicVolume]).toEqual([50, 65]);

		click(toggle("Musik"));
		expect([sound.isOn, sound.isMusicOn]).toEqual([true, false]);
		expect(toggle("Musik").attributes["aria-pressed"]).toBe("false");
		expect(toggle("Kampfgeräusche").attributes["aria-pressed"]).toBe("true");
		// Locked, but the value stays.
		expect(sliders().map((s) => s.attributes.disabled)).toEqual([false, true]);
		expect(sliders()[1]?.attributes.value).toBe("65");
	});

	it("says what each of them is", () => {
		click(one("tab", "Ton"));
		const text = shownPanels().map(textOf)[0];
		expect(text).toContain(
			"Waffen, Pfeile und Mauern, je näher, desto lauter.",
		);
		expect(text).toContain("Ruhig im Frieden, angespannt im Kampf.");
		expect(text).toContain("40\u00a0%");
	});
});

describe("the area for the graphics", () => {
	const chosen = () =>
		withRole("radio")
			.filter(({ attributes }) => attributes["aria-checked"] === "true")
			.map(textOf);
	const group = () => withRole("radiogroup")[0] as VNode;

	it("offers four levels and explains them", () => {
		expect(withRole("radio").map(textOf)).toEqual([
			"SelbsttätigWählt nach deiner Grafikkarte und senkt die Stufe, wenn das Bild stockt.",
			"EinfachFür schwache Grafikkarten. Weniger Bildpunkte und Einzelheiten.",
			"MittelAlle Einzelheiten und ein schärferes Bild.",
			"HochWeiche Schatten und das schärfste Bild. Für starke Grafikkarten.",
		]);
		expect(chosen()[0]).toMatch(/^Selbsttätig/);
	});

	it("is chosen by a click or the arrow keys as a single stop", () => {
		const told = vi.fn();
		settings.onChange = told;
		click(one("radio", "Mittel"));
		expect(settings.graphics.quality).toBe("medium");
		expect(told).toHaveBeenCalledTimes(1);
		expect(withRole("radio").map((r) => r.attributes.tabindex)).toEqual([
			-1, -1, 0, -1,
		]);
		for (const [key, quality] of [
			["ArrowDown", "high"],
			["ArrowRight", "auto"],
			["ArrowUp", "high"],
			["ArrowLeft", "medium"],
		] as const) {
			const { focused } = press(group(), key);
			expect(settings.graphics.quality).toBe(quality);
			expect(focused).toHaveLength(1);
		}
		expect(chosen()[0]).toMatch(/^Mittel/);
	});
});
