/** Window "Spielstände", "Partie fortsetzen" and the order in which a save is tried. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SaveList } from "../../src/saves/list";
import { LoadRefused, type Trouble, takeUp } from "../../src/saves/load";
import { createSaveStore, type SavedMatch } from "../../src/saves/store";
import { EngineMissing, SaveRefused } from "../../src/sim/client";
import { SAVE_PROBLEMS, type SaveProblem } from "../../src/sim/protocol";
import { dayOf } from "../../src/ui/format";
import { provingScreen, startScreen } from "../../src/ui/screens";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeIndexedDb } from "../support/fake-indexed-db";
import {
	buttonIn,
	every,
	having,
	isBlocked,
	press,
} from "../support/match-pages";
import { saved } from "../support/saved-match";

const OTHER =
	"Dieser Spielstand stammt aus einer anderen Fassung des Spiels. Seitdem haben sich die Regeln geändert, die Partie lässt sich nicht fortsetzen.";
const DAMAGED = "Dieser Spielstand ist beschädigt und lässt sich nicht laden.";
const NO_SAVE = "Diese Datei ist kein Spielstand von Auenzwist.";

const now = new Date();
const at = (hour: number, minute: number) =>
	new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute);
const AUTO = saved({ id: "auto", kind: "auto", at: at(18, 42).getTime() });
const OWN = saved({
	id: "own",
	at: at(18, 31).getTime(),
	tick: 22_900,
	houses: { own: "quendelstein", foe: "garbenau" },
	difficulty: "medium",
	land: { size: 256, seats: 2 },
});

let base: FakeIndexedDb;
let list: SaveList;
const actions = {
	open: vi.fn(),
	close: vi.fn(),
	load: vi.fn<(save: SavedMatch) => void>(),
	loadFile: vi.fn(),
	toFile: vi.fn(),
	ask: vi.fn(),
	remove: vi.fn(),
};
async function filled(...saves: SavedMatch[]) {
	base = new FakeIndexedDb();
	const store = createSaveStore(() => base.factory);
	for (const save of saves) await store.put(save);
	list = new SaveList(store);
	await list.refresh();
}
const page = (): VNode => {
	const [node] = startScreen(
		{ difficulty: "easy", seed: 5, guide: true, showsKeys: false },
		{ change() {}, play() {}, saves: { list, ...actions } },
	);
	if (!node) throw new Error("no page");
	return node;
};
const row = (at: number): VNode => {
	const found = every(page()).filter(({ tag }) => tag === "li")[at];
	if (!found) throw new Error(`no row ${at}`);
	return found;
};
beforeEach(() => {
	vi.clearAllMocks();
	return filled(AUTO, OWN);
});

describe("the start page", () => {
	it("goes on with the match that was saved by itself", () => {
		const button = buttonIn(page(), /^Partie fortsetzen/);
		expect(textOf(button)).toBe(
			"Partie fortsetzenBinsenfurt gegen Sturmhut, 16:20",
		);
		press(button);
		expect(actions.load).toHaveBeenCalledExactlyOnceWith(AUTO);
	});

	it("has no such button without that save or once it could not be loaded", async () => {
		list.fail("auto", "otherVersion");
		list.close();
		expect(textOf(page())).not.toContain("Partie fortsetzen");
		await filled(OWN);
		expect(textOf(page())).not.toContain("Partie fortsetzen");
		press(buttonIn(page(), "Spielstand laden"));
		expect(actions.open).toHaveBeenCalledOnce();
	});
});

describe("the window of the saves", () => {
	beforeEach(() => list.open());

	it("names houses, difficulty, land, day and time of every save", () => {
		expect(textOf(row(0))).toContain("Binsenfurt gegen Sturmhut");
		expect(textOf(row(0))).toContain("leicht, kleine Karte, heute, 18:42");
		expect(textOf(row(0))).toContain("16:20Selbsttätig gesichert");
		expect(textOf(row(1))).toContain("Quendelstein gegen Garbenau");
		expect(textOf(row(1))).toContain("mittel, große Karte, heute, 18:31");
		expect(textOf(row(1))).toContain("38:10Minuten gespielt");
		expect(textOf(page())).not.toMatch(/Speicherplatz|höchstens|MB/);
	});

	it("names the day of older saves", () => {
		const today = new Date(2026, 11, 30, 12);
		const day = (date: Date) => dayOf(date.getTime(), today.getTime());
		expect(day(new Date(2026, 11, 30, 0, 5))).toEqual({
			day: "heute",
			time: "00:05",
		});
		expect(day(new Date(2026, 11, 27, 20, 15))).toEqual({
			day: "27. Dezember",
			time: "20:15",
		});
		expect(day(new Date(2025, 11, 30, 9, 3))).toEqual({
			day: "30. Dezember 2025",
			time: "09:03",
		});
	});

	it("loads, exports and deletes the save of the row, with names for screen readers", () => {
		const who = "Quendelstein gegen Garbenau, 38:10";
		press(buttonIn(page(), `Laden: ${who}`));
		expect(actions.load).toHaveBeenCalledExactlyOnceWith(OWN);
		press(buttonIn(page(), `Als Datei sichern: ${who}`));
		expect(actions.toFile).toHaveBeenCalledExactlyOnceWith(OWN);
		press(buttonIn(page(), `Löschen: ${who}`));
		expect(actions.ask).toHaveBeenCalledExactlyOnceWith(OWN);
	});

	it("has the main button only in the first row and the focus on the title", () => {
		const main = every(page()).filter(
			({ tag, attributes }) =>
				tag === "button" && !/secondary/.test(String(attributes.class)),
		);
		expect(main.map(textOf)).toEqual(["Laden"]);
		expect(having(page(), "data-autofocus", true).map(textOf)).toEqual([
			"Spielstände",
		]);
	});

	it("tells what to do when there is none", async () => {
		await filled();
		list.open();
		expect(textOf(page())).toContain(
			"Noch keine Spielstände.Sichere eine Partie im Menü mit „Speichern“ oder lade eine Datei.",
		);
		press(buttonIn(page(), "Datei laden"));
		expect(actions.loadFile).toHaveBeenCalledOnce();
		press(buttonIn(page(), /^Fertig/));
		expect(actions.close).toHaveBeenCalledOnce();
	});

	it("is empty, not broken, when the browser keeps nothing", async () => {
		await filled(OWN);
		base.refuses = true;
		base.connection?.onversionchange?.();
		list.open();
		await list.refresh();
		expect(textOf(page())).toContain("Noch keine Spielstände.");
	});

	it("shows no sign before a save was tried", () => {
		expect(textOf(page())).not.toMatch(/Fassung|Beschädigt/);
	});

	it.each([
		["otherVersion", "Aus einer anderen Fassung", OTHER],
		["damaged", "Beschädigt", DAMAGED],
	] as const)(
		"marks a save that could not be loaded: %s",
		(trouble, sign, note) => {
			list.fail("own", trouble);
			const alert = having(page(), "role", "alert").map(textOf);
			expect(alert).toEqual([note]);
			expect(textOf(row(1))).toContain(sign);
			const load = buttonIn(row(1), /^Laden/);
			expect(isBlocked(load)).toBe(true);
			list.close();
			list.open();
			expect(having(page(), "role", "alert")).toEqual([]);
			press(buttonIn(row(1), /^Laden/));
			expect(actions.load).not.toHaveBeenCalled();
			// Pressed again it tells the reason again.
			expect(having(page(), "role", "alert").map(textOf)).toEqual([note]);
		},
	);

	it("keeps the sign when the list is read again", async () => {
		list.fail("own", "damaged");
		await list.refresh();
		expect(textOf(row(1))).toContain("Beschädigt");
	});

	it("opens with the reason when the match on the start page could not go on", () => {
		list.close();
		list.fail("auto", "damaged");
		expect(list.isOpen).toBe(true);
		expect(textOf(page())).toContain(DAMAGED);
	});

	it("tells of a foreign file without marking a save", () => {
		list.fail(null, "notASave");
		expect(having(page(), "role", "alert").map(textOf)).toEqual([NO_SAVE]);
		expect(every(page()).filter(isBlocked)).toEqual([]);
	});
});

describe("deleting", () => {
	beforeEach(() => {
		list.open();
		list.ask(OWN);
	});

	it("is asked first; the harmless button has the focus", () => {
		const text = textOf(page());
		expect(text).toContain(
			"Spielstand löschen?Quendelstein gegen Garbenau, 38:10. Gelöschte Spielstände kommen nicht zurück.",
		);
		expect(having(page(), "data-autofocus", true).map(textOf)).toEqual([
			"BehaltenEsc",
		]);
		press(buttonIn(page(), /^Behalten/));
		expect(actions.ask).toHaveBeenCalledExactlyOnceWith(null);
		press(buttonIn(page(), "Löschen"));
		expect(actions.remove).toHaveBeenCalledOnce();
	});

	it("takes exactly this save away", async () => {
		await list.remove();
		expect(list.asked).toBeNull();
		expect(list.saves.map(({ id }) => id)).toEqual(["auto"]);
	});

	it("tells when it did not work", async () => {
		base.refuses = true;
		base.connection?.onversionchange?.();
		await list.remove();
		expect(having(page(), "role", "alert").map(textOf)).toEqual([
			"Der Spielstand ließ sich nicht löschen.",
		]);
	});
});

describe("the page while a match is played again", () => {
	it("tells that it takes a while and can be left", () => {
		const cancel = vi.fn();
		const [node] = provingScreen(cancel);
		if (!node) throw new Error("no page");
		expect(textOf(node)).toContain(
			"Die Partie wird nachgerechnet.Das kann bis zu einer halben Minute dauern.",
		);
		press(buttonIn(node, /^Abbrechen/));
		expect(cancel).toHaveBeenCalledOnce();
	});
});

describe("trying a save", () => {
	const DATA = Int32Array.of(4);
	const STARTED = { map: 1 };
	const refuses = (problem: SaveProblem) => async () => {
		throw new SaveRefused(problem);
	};
	const accepts = async () => STARTED;
	function trying(
		load: () => Promise<unknown>,
		prove: () => Promise<unknown>,
		isFile = false,
	) {
		const steps: string[] = [];
		const sim = {
			load: vi.fn((..._: unknown[]) => {
				steps.push("load");
				return load();
			}),
			prove: vi.fn((..._: unknown[]) => {
				steps.push("prove");
				return prove();
			}),
		};
		const result = takeUp(sim as never, DATA, {
			isFile,
			tempo: 2,
			onProof: () => steps.push("told"),
		});
		return { sim, steps, result };
	}
	const troubleOf = async (result: Promise<unknown>): Promise<Trouble> => {
		const error = await result.catch((reason: unknown) => reason);
		if (!(error instanceof LoadRefused)) throw error;
		return error.trouble;
	};

	it("loads directly what this version saved", async () => {
		const { steps, sim, result } = trying(accepts, accepts);
		await expect(result).resolves.toBe(STARTED);
		expect(steps).toEqual(["load"]);
		expect(sim.load).toHaveBeenCalledWith(DATA, { tempo: 2 });
	});

	it("plays again what another version saved, and tells so first", async () => {
		const { steps, sim, result } = trying(refuses("otherRules"), accepts);
		await expect(result).resolves.toBe(STARTED);
		expect(steps).toEqual(["load", "told", "prove"]);
		expect(sim.prove).toHaveBeenCalledWith(DATA, { tempo: 2 });
	});

	it("always plays a file again", async () => {
		const { steps, result } = trying(accepts, accepts, true);
		await result;
		expect(steps).toEqual(["told", "prove"]);
	});

	it("has a reason for every refusal", async () => {
		const expected: Record<SaveProblem, [file: Trouble, browser: Trouble]> = {
			notASave: ["notASave", "damaged"],
			otherFormat: ["otherVersion", "otherVersion"],
			otherRules: ["otherVersion", "otherVersion"],
			otherMap: ["otherVersion", "otherVersion"],
			damaged: ["damaged", "damaged"],
		};
		for (const problem of SAVE_PROBLEMS) {
			if (problem === "ok") continue;
			const no = refuses(problem);
			const [file, browser] = expected[problem];
			expect(await troubleOf(trying(no, no, true).result)).toBe(file);
			expect(await troubleOf(trying(no, no).result)).toBe(browser);
		}
	});

	it("calls a save damaged that breaks the simulation", async () => {
		const breaks = async () => {
			throw new Error("unreachable");
		};
		expect(await troubleOf(trying(breaks, accepts).result)).toBe("damaged");
		expect(await troubleOf(trying(accepts, breaks, true).result)).toBe(
			"damaged",
		);
	});

	it("does not blame the save when the simulation is missing", async () => {
		const missing = async () => {
			throw new EngineMissing("404");
		};
		await expect(trying(missing, accepts).result).rejects.toBeInstanceOf(
			EngineMissing,
		);
	});
});
