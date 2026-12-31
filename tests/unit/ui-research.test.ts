/** The window of the research (Z8) and all that belongs to it. Boards: `DeskResearch*`, `DeskScribe*`. */
import { beforeEach, describe, expect, it } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import { KEY_IDS, RESEARCH_KEY_IDS } from "../../src/input/keys";
import {
	ADVANCES,
	type Advance,
	EVERY_BUILDING,
	type Snapshot,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { guidePanel } from "../../src/ui/parts/guide-panel";
import { researchWindow } from "../../src/ui/parts/research-window";
import { restBar } from "../../src/ui/parts/rest-bar";
import { nextStep } from "../../src/ui/research";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	buttonIn,
	every,
	having,
	isBlocked,
	press,
} from "../support/match-pages";
import {
	DESK,
	desk,
	researchDefinitions,
	researchSnapshot,
} from "../support/research-state";
import { building, createMap, squad } from "../support/state";
import { tradeDefinitions, tradeSnapshot } from "../support/trade-state";

let sim: FakeSim;
let match: Match;
let now = 0;

const start = (
	snapshot: Snapshot = researchSnapshot({}, { buildings: [desk()] }),
	options: { guide?: boolean; onlyBuilt?: boolean } = {},
) => {
	now = 0;
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: snapshot.research ? researchDefinitions : tradeDefinitions,
		guide: options.guide ?? false,
		keys: new KeyBindings(undefined, [...KEY_IDS, ...RESEARCH_KEY_IDS]),
		...(!options.onlyBuilt && { builtAdvances: ADVANCES }),
		now: () => now,
	});
	sim.send(snapshot);
};
const open = (...args: Parameters<typeof start>) => {
	start(...args);
	match.act("toggleResearch");
};
const page = (): VNode => {
	const { research } = match;
	if (!research?.isOpen) throw new Error("the window is closed");
	return researchWindow(match, research);
};
const step = (id: Advance): VNode => {
	const [found] = having(page(), "data-advance", id);
	if (!found) throw new Error(`no step ${id}`);
	return found;
};
const preview = () => {
	const [aside] = every(page()).filter(({ tag }) => tag === "aside");
	if (!aside) throw new Error("no preview");
	return aside;
};
const reason = () => {
	const [line] = having(preview(), "role", "status");
	return line && textOf(line);
};
const show = (id: Advance) => {
	match.research?.choose(id);
	return textOf(preview());
};
const goButton = () =>
	every(preview()).find(({ attributes }) => attributes["data-go"]);

beforeEach(() => start());

describe("opening and closing", () => {
	it("goes by N, by the button of the rest and by the scriptorium", () => {
		match.act("toggleResearch");
		expect(match.state).toBe("Z8");
		match.act("toggleResearch");
		expect(match.state).toBe("Z0");
		const button = buttonIn(restBar(match), /^ForschungN$/);
		expect(button.attributes["data-opens"]).toBe("research");
		press(button);
		expect(match.state).toBe("Z8");
		match.act("cancel");
		expect(match.state).toBe("Z0");
	});

	it("lets the match run on and leaves menu and clock to their keys", () => {
		open();
		expect(match.isHalted).toBe(false);
		expect(sim.speeds.at(-1)).toBe("normal");
		match.act("togglePause");
		expect(match.isHalted).toBe(true);
		match.act("openMenu");
		expect(match.state).toBe("Z7");
		match.act("cancel");
		expect(match.state).toBe("Z8");
	});

	it("keeps the chosen building and squad", () => {
		const own = squad({ id: 5 });
		start(researchSnapshot({}, { buildings: [desk()], squads: [own] }));
		match.chooseSquads([5]);
		match.act("toggleResearch");
		match.act("cancel");
		expect(match.squads).toEqual([5]);
		expect(match.state).toBe("Z5");
	});

	it("ends the choice of a building and of several squads", () => {
		match.act("openBuild");
		match.act("toggleResearch");
		match.act("cancel");
		expect(match.state).toBe("Z0");
		start(researchSnapshot({}, { squads: [squad({ id: 5 })] }));
		match.act("toggleSeveral");
		match.act("toggleResearch");
		match.act("cancel");
		expect(match.several).toBe(false);
	});

	it("gives way to another window and to a look at the land", () => {
		open();
		match.toggleOverlay("mood");
		expect(match.state).toBe("Z0");
		match.act("toggleResearch");
		expect(match.overlay).toBeNull();
		match.look(3, 4);
		expect(match.state).toBe("Z0");
	});

	it("ends with the match", () => {
		open();
		sim.send({ ...researchSnapshot({ foe: [] }), winner: 0 });
		expect(match.state).toBe("Z9");
		expect(match.research?.isOpen).toBe(false);
	});

	it("does not exist in a match without research", () => {
		start(tradeSnapshot());
		match.act("toggleResearch");
		expect(match.state).toBe("Z0");
		expect(match.research).toBeNull();
		expect(textOf(restBar(match))).not.toContain("Forschung");
		match.act("openBuild");
		const band = buildBand(match);
		expect(having(band, "data-kind", "scriptorium")).toHaveLength(0);
		const [smithy] = having(band, "data-kind", "smithy");
		expect(smithy?.attributes["data-state"]).toBeNull();
	});
});

describe("the ways", () => {
	it("stand one below the other with their steps, prices and progress", () => {
		open(
			researchSnapshot(
				{ known: ["marketOrder", "staple"] },
				{ buildings: [desk()] },
			),
		);
		const groups = having(page(), "role", "group");
		expect(groups.map(({ attributes }) => attributes["aria-label"])).toEqual([
			"Handel, 2 von 5",
			"Festungsbau, 0 von 5",
			"Kriegskunst, 0 von 5",
		]);
		const text = textOf(page());
		expect(text).toContain("Stufe 1401:00Stufe 2701:30Stufe 31102:00");
		expect(having(page(), "class", "azs-game-oder caption")).toHaveLength(6);
		expect(
			every(page()).filter((n) => n.attributes["data-advance"]),
		).toHaveLength(21);
	});

	it("tell the state of every step", () => {
		open(
			researchSnapshot(
				{
					known: ["marketOrder", "staple"],
					running: { advance: "tollRight", left: 2000 },
				},
				{ buildings: [desk()] },
			),
		);
		const stateOf = (id: Advance) => step(id).attributes["data-state"];
		expect(stateOf("staple")).toBe("done");
		expect(stateOf("tollRight")).toBe("run");
		expect(stateOf("escortRight")).toBe("shut");
		expect(stateOf("exchange")).toBe("locked");
		expect(stateOf("masonsLodge")).toBe("open");
		expect(textOf(step("tollRight"))).toBe("ZollrechtLäuft, noch 1:40");
		expect(textOf(step("escortRight"))).toBe("GeleitrechtAusgeschlossen");
		expect(textOf(step("exchange"))).toBe("WechselstubeGesperrt");
		expect(textOf(step("masonsLodge"))).toBe("BauhütteMöglich");
		const [bar] = having(step("tollRight"), "role", "progressbar");
		expect(bar?.attributes["aria-valuenow"]).toBe(16);
	});

	it("are a single stop for Tab", () => {
		open();
		const stops = every(page()).filter(
			({ attributes }) =>
				attributes["data-advance"] && attributes.tabindex === 0,
		);
		expect(stops).toHaveLength(1);
		expect(stops[0]?.attributes["aria-pressed"]).toBe("true");
	});

	it("open at the step that is due", () => {
		const dueAfter = (known: Advance[], running?: Advance) => {
			open(
				researchSnapshot(
					{
						known,
						running: running ? { advance: running, left: 100 } : null,
					},
					{ buildings: [desk()] },
				),
			);
			return match.research?.chosen;
		};
		expect(dueAfter([])).toBe("marketOrder");
		expect(dueAfter(["marketOrder"])).toBe("staple");
		expect(dueAfter(["marketOrder"], "masonsLodge")).toBe("masonsLodge");
	});

	it("are walked through with the arrows", () => {
		const { advances } = researchDefinitions.research ?? {};
		if (!advances) throw new Error("no research");
		const go = (from: Advance, x: number, y: number) =>
			nextStep(advances, from, x, y);
		expect(go("marketOrder", 1, 0)).toBe("staple");
		expect(go("marketOrder", -1, 0)).toBe("marketOrder");
		expect(go("staple", 1, 0)).toBe("tollRight");
		expect(go("escortRight", 1, 0)).toBe("exchange");
		expect(go("tollRight", 0, 1)).toBe("escortRight");
		expect(go("escortRight", 0, 1)).toBe("moat");
		expect(go("moat", 0, -1)).toBe("escortRight");
		expect(go("marketOrder", 0, 1)).toBe("masonsLodge");
		expect(go("smithcraft", 0, 1)).toBe("smithcraft");
		expect(go("encirclement", 1, 0)).toBe("encirclement");
	});
});

describe("the preview", () => {
	it("tells effect, handling, price, what is left and what is waived", () => {
		open(
			researchSnapshot(
				{ known: ["masonsLodge", "portcullis"], coins: 150 },
				{ buildings: [desk()] },
			),
		);
		const text = show("moat");
		expect(text).toContain("Festungsbau, Stufe 3Wassergraben");
		expect(text).toContain("Leitern und Rammen kommen nicht hinüber.");
		expect(text).toContain("So geht es: Ziehe ihn dicht vor deine Mauer.");
		expect(text).toContain("110 Münzen2:00 Minuten");
		expect(text).toContain("Danach bleiben dir 40 Münzen.");
		expect(text).toContain(
			"Damit verzichtest du in dieser Partie auf den Zwinger.",
		);
		expect(reason()).toBeUndefined();
		const button = goButton();
		expect(button && textOf(button)).toBe("Wassergraben erforschen");
		expect(button && isBlocked(button)).toBe(false);
	});

	it("begins the research with its button and only there", async () => {
		open();
		press(step("masonsLodge"));
		expect(sim.commands).toHaveLength(0);
		press(goButton() as VNode);
		await Promise.resolve();
		expect(sim.commands).toEqual([
			{ kind: "research", a: ADVANCES.indexOf("masonsLodge") },
		]);
	});

	it("names one reason, in the order of the plan", () => {
		const blockOf = (
			id: Advance,
			part: Parameters<typeof researchSnapshot>[0],
			buildings = [desk()],
		) => {
			open(researchSnapshot(part, { buildings }));
			show(id);
			const button = goButton();
			if (button) {
				expect(isBlocked(button)).toBe(true);
				press(button);
				expect(sim.commands).toHaveLength(0);
			}
			return reason();
		};
		const two: Advance[] = ["marketOrder", "staple"];
		expect(blockOf("staple", { known: two })).toBe(
			"Der Stapelplatz ist erforscht.",
		);
		expect(goButton()).toBeUndefined();
		expect(
			blockOf("escortRight", { known: [...two, "tollRight"], hasDesk: false }),
		).toBe("Ausgeschlossen, du hast das Zollrecht gewählt.");
		expect(blockOf("hoardings", { hasDesk: false }, [])).toBe(
			"Erforsche zuerst Stufe 3.",
		);
		expect(blockOf("smithcraft", { hasDesk: false, coins: 0 }, [])).toBe(
			"Du brauchst eine Schreibstube.",
		);
		expect(textOf(preview())).toContain("Sie kostet 40 Holz und 30 Stein.");
		expect(
			blockOf("smithcraft", { hasDesk: false }, [desk({ progress: 0.5 })]),
		).toBe("Die Schreibstube ist noch im Bau.");
		expect(textOf(preview())).not.toContain("Sie kostet");
		const running = { advance: "tollRight", left: 900 } as const;
		expect(blockOf("smithcraft", { known: two, running, coins: 0 })).toBe(
			"Die Schreibstube arbeitet noch am Zollrecht.",
		);
		expect(blockOf("smithcraft", { coins: 12 })).toBe("Es fehlen 28 Münzen.");
		expect(blockOf("smithcraft", { coins: 39 })).toBe("Es fehlt 1 Münze.");
	});

	it("shows bar and scribes instead of the button while it runs", () => {
		const running = { advance: "tollRight", left: 2000 } as const;
		const shown = (scribes: number) => {
			open(
				researchSnapshot(
					{ known: ["marketOrder", "staple"], running, scribes },
					{ buildings: [desk({ workers: scribes })] },
				),
			);
			expect(goButton()).toBeUndefined();
			return [reason(), textOf(preview()), textOf(page())] as const;
		};
		const [full, fullText, fullPage] = shown(2);
		expect(full).toBe("Läuft, noch 1:40");
		expect(fullText).toContain("2 von 2");
		expect(fullText).toContain(
			"Mit einem Schreiber dauert es doppelt so lang.",
		);
		expect(fullPage).toContain(
			"Die Schreibstube arbeitet am Zollrecht, noch 1:40.",
		);
		const [half, halfText] = shown(1);
		expect(half).toBe("Läuft, noch 3:20");
		expect(halfText).toContain("1 von 2");
		expect(halfText).toContain("Es fehlt ein Schreiber");
		const [none, noneText, nonePage] = shown(0);
		expect(none).toBe("Angehalten");
		expect(noneText).toContain("Ruht: Niemand schreibt.");
		expect(nonePage).toContain(
			"Die Schreibstube ruht. Niemand arbeitet am Zollrecht.",
		);
	});

	it("tells under the title how the scriptorium stands", () => {
		const line = (part: Parameters<typeof researchSnapshot>[0], own = true) => {
			open(researchSnapshot(part, { buildings: own ? [desk()] : [] }));
			const [head] = every(page()).filter(({ tag }) => tag === "header");
			return head && textOf(head);
		};
		expect(line({})).toBe("ForschungDie Schreibstube ist frei.");
		expect(line({ hasDesk: false }, false)).toBe(
			"ForschungDu hast noch keine Schreibstube.",
		);
	});
});

describe("steps that are not in the game yet", () => {
	it("say so and cannot be begun", () => {
		open(undefined, { onlyBuilt: true });
		expect(match.research?.chosen).toBe("smithcraft");
		expect(step("smithcraft").attributes["data-state"]).toBe("open");
		expect(goButton() && isBlocked(goButton() as VNode)).toBe(false);
		expect(step("marketOrder").attributes["data-state"]).toBe("later");
		expect(textOf(step("marketOrder"))).toBe("MarktordnungKommt noch");
		const text = show("marketOrder");
		expect(text).not.toContain("So geht es");
		expect(text).not.toContain("Danach bleiben");
		expect(reason()).toBe("Diese Kunst ist noch nicht im Spiel.");
		press(goButton() as VNode);
		expect(sim.commands).toHaveLength(0);
	});
});

describe("the build bar", () => {
	const tile = (kind: string) => {
		const [found] = having(buildBand(match), "data-kind", kind);
		if (!found) throw new Error(`no tile ${kind}`);
		return found;
	};
	const crafts = () => {
		match.act("openBuild");
		match.category = "craft";
	};

	it("offers the scriptorium behind the smithy", async () => {
		crafts();
		const list = every(buildBand(match)).find(({ tag }) => tag === "ul");
		expect(list?.attributes.style).toBe("--n:6");
		expect(tile("scriptorium").attributes["aria-label"]).toContain(
			"Schreibstube, kostet 40 Holz, 30 Stein",
		);
		match.chooseBuilding("scriptorium");
		await Promise.resolve();
		await Promise.resolve();
		await match.place();
		expect(sim.commands.at(-1)).toMatchObject({
			kind: "build",
			a: EVERY_BUILDING.indexOf("scriptorium"),
		});
	});

	it("shows the smithy locked until the smithcraft is known", () => {
		crafts();
		const smithy = tile("smithy");
		expect(smithy.attributes["data-state"]).toBe("locked");
		expect(isBlocked(smithy)).toBe(true);
		expect(smithy.attributes["aria-label"]).toBe(
			"Schmiede, kostet 40 Holz, 30 Stein, noch nicht erforscht",
		);
		expect(textOf(smithy)).toBe("SchmiedeNoch nicht erforscht");
		press(smithy);
		expect(match.zone.type).toBe("build");
		expect(match.news.current(now)?.text).toBe("Noch nicht erforscht.");
		sim.send(researchSnapshot({ known: ["smithcraft"] }));
		expect(tile("smithy").attributes["data-state"]).toBeNull();
		press(tile("smithy"));
		expect(match.zone.type).toBe("preview");
	});
});

describe("the scriptorium", () => {
	const panel = (
		part: Parameters<typeof researchSnapshot>[0],
		workers = 2,
	): VNode => {
		start(
			researchSnapshot(
				{ scribes: workers, ...part },
				{ buildings: [desk({ workers })] },
			),
		);
		const own = match.building(DESK);
		if (!own) throw new Error("no scriptorium");
		return buildingPanel(match, own);
	};
	const running = { advance: "tollRight", left: 2000 } as const;

	it("tells what it works on and opens the research", () => {
		const text = textOf(panel({ running }));
		expect(text).toContain("SchreibstubeErforscht neue Künste");
		expect(text).toContain("2 von 2");
		expect(text).toContain("Zollrecht, noch 1:40");
		expect(text).toContain("2 Schreiber, volles Tempo");
		press(buttonIn(panel({}), /^ForschungN$/));
		expect(match.state).toBe("Z8");
	});

	it("tells what is missing", () => {
		expect(textOf(panel({ running }, 1))).toContain("Zollrecht, noch 3:20");
		expect(textOf(panel({ running }, 1))).toContain("Es fehlt ein Schreiber.");
		expect(textOf(panel({ running }, 0))).toContain("Zollrecht, angehalten");
		expect(textOf(panel({ running }, 0))).toContain("Ruht: Niemand schreibt.");
		expect(textOf(panel({}))).toContain(
			"Keine Forschung läuftWähle eine Stufe",
		);
	});

	it("tells when nothing is left to study", () => {
		const known = ADVANCES.filter(
			(id) =>
				!["escortRight", "marketDay", "outwall", "outwork"].includes(id) &&
				!["spearWall", "encirclement"].includes(id),
		);
		expect(textOf(panel({ known }))).toContain(
			"Alles erforschtDeine Schreiber sind für andere Arbeit frei",
		);
	});
});

describe("the news", () => {
	const event = (kind: "researchDone" | "researchHalted", owner: number) => ({
		kind,
		a: ADVANCES.indexOf("tollRight"),
		b: 0,
		owner,
		x: 20,
		y: 60,
	});
	const told = (...args: Parameters<typeof event>) => {
		start();
		sim.send(researchSnapshot({}, { events: [event(...args) as never] }));
		const { tone, text } = match.news.current(now) ?? {};
		return [tone, text];
	};

	it("tell what the own scribes did, not those of the opponent", () => {
		expect(told("researchDone", 0)).toEqual([
			"success",
			"Das Zollrecht ist erforscht.",
		]);
		expect(told("researchHalted", 0)).toEqual([
			"warning",
			"In der Schreibstube schreibt niemand.",
		]);
		expect(told("researchDone", 1)).toEqual([undefined, undefined]);
	});
});

describe("the introduction", () => {
	const settled = (["woodcutter", "fisher", "house", "barracks"] as const).map(
		(kind, i) => building({ id: 100 + i, kind, x: 4 * i, y: 80 }),
	);
	const at = (
		part: Parameters<typeof researchSnapshot>[0],
		withDesk: boolean,
	) => {
		const buildings = withDesk ? [...settled, desk()] : settled;
		sim.send(
			researchSnapshot(
				{ hasDesk: withDesk, ...part },
				{
					buildings,
					squads: [squad({ id: 5 })],
				},
			),
		);
		const panel = guidePanel(match);
		return panel ? textOf(panel) : "";
	};

	it("leads from the first squad to scriptorium and smithcraft", () => {
		start(researchSnapshot({ hasDesk: false }), { guide: true });
		const first = at({}, false);
		expect(first).toContain("Rat für die ForschungBaue eine Schreibstube");
		expect(match.wantedBuildings).toEqual(["scriptorium"]);
		expect(match.news.current(now)?.text ?? "").not.toContain("Schmiede macht");
		const second = at({}, true);
		expect(second).toContain(
			"Erforsche die SchmiedekunstÖffne „Forschung“ (N).",
		);
		const running = { advance: "smithcraft", left: 900 } as const;
		expect(at({ running }, true)).not.toContain("Schmiedekunst");
		now += 60_000;
		at({ known: ["smithcraft"] }, true);
		expect(match.news.current(now)?.text).toContain("Schmiede macht Waffen");
	});
});
