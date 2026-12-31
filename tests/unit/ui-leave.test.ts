/** Menu with "Speichern" and "Partie verlassen", and the questions behind it. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Match, type Saving } from "../../src/ui/match";
import { dialog } from "../../src/ui/parts/dialogs";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every, having, press } from "../support/match-pages";
import { createMap, definitions, snapshot } from "../support/state";

let match: Match;
let saving: { -readonly [Key in keyof Saving]: Saving[Key] };
beforeEach(() => {
	const sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	sim.send(snapshot());
	saving = {
		isSaved: false,
		hasFailed: false,
		save: vi.fn(async () => {}),
		leave: vi.fn(async () => {}),
		toFile: vi.fn(async () => {}),
		quit: vi.fn(),
	};
	match.saving = saving;
	match.act("openMenu");
});

const shown = (): VNode => {
	const node = dialog(match);
	if (!node) throw new Error("no window");
	return node;
};
const words = () =>
	every(shown())
		.filter(({ tag }) => tag === "button")
		.map((one) => textOf(one.children[1] ?? one));
const focused = () => having(shown(), "data-autofocus", true).map(textOf);

describe("the menu", () => {
	it("offers saving and leaving in the order of the board", () => {
		expect(words()).toEqual([
			"Fortsetzen",
			...["Langsam", "Normal", "Schnell"],
			"Speichern",
			...["Tasten und Maus", "Einstellungen"],
			"Einführung zeigen",
			...["Partie verlassen", "Partie aufgeben"],
		]);
	});

	it("tells in place that the match is saved", () => {
		expect(textOf(shown())).toContain("Die Partie ist angehalten.");
		press(buttonIn(shown(), "Speichern"));
		expect(saving.save).toHaveBeenCalledOnce();
		saving.isSaved = true;
		const [status] = having(shown(), "role", "status");
		expect(status && textOf(status)).toBe("Die Partie ist gespeichert.");
	});

	it("offers the file when the browser keeps nothing", () => {
		saving.hasFailed = true;
		expect(textOf(shown())).toContain(
			"Dein Browser speichert hier nichts. Sichere die Partie als Datei.",
		);
		expect(words()).toContain("Speichern");
		press(buttonIn(shown(), "Als Datei sichern"));
		expect(saving.toFile).toHaveBeenCalledOnce();
	});

	it("has neither without a way to save", () => {
		match.saving = null;
		expect(words()).not.toContain("Speichern");
		expect(words()).not.toContain("Partie verlassen");
		expect(words()).toContain("Partie aufgeben");
	});
});

describe("leaving the match", () => {
	beforeEach(() => press(buttonIn(shown(), "Partie verlassen")));

	it("is asked first; the harmless button has the focus", () => {
		expect(textOf(shown())).toContain(
			"Partie verlassen?Du kannst sie später auf der Startseite fortsetzen.",
		);
		expect(words()).toEqual(["Speichern und verlassen", "Weiterspielen"]);
		expect(focused()).toEqual(["Speichern und verlassen"]);
		press(buttonIn(shown(), "Speichern und verlassen"));
		expect(saving.leave).toHaveBeenCalledOnce();
	});

	it("can be taken back with Escape, to the menu", () => {
		press(buttonIn(shown(), /^Weiterspielen/));
		expect(match.dialog).toEqual({ type: "menu" });
		match.setDialog({ type: "leave" });
		match.act("cancel");
		expect(match.dialog).toEqual({ type: "menu" });
		match.setDialog({ type: "leave", isUnsaved: true });
		match.act("cancel");
		expect(match.dialog).toEqual({ type: "menu" });
	});

	it("offers the file when saving failed", () => {
		const before = shown().attributes.key;
		match.setDialog({ type: "leave", isUnsaved: true });
		expect(textOf(shown())).toContain(
			"Die Partie lässt sich hier nicht speichern. Ohne Datei ist sie verloren.",
		);
		expect(words()).toEqual([
			"Als Datei sichern",
			"Trotzdem verlassen",
			"Weiterspielen",
		]);
		expect(focused()).toEqual(["Als Datei sichern"]);
		// Another window, so that the focus follows.
		expect(shown().attributes.key).not.toBe(before);
		press(buttonIn(shown(), "Als Datei sichern"));
		expect(saving.toFile).toHaveBeenCalledOnce();
		expect(saving.quit).not.toHaveBeenCalled();
		press(buttonIn(shown(), "Trotzdem verlassen"));
		expect(saving.quit).toHaveBeenCalledOnce();
	});
});
