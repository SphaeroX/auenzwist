/** Four houses: chosen on the start page, remembered, and named in the match everywhere. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/de.json";
import {
	DECAY_FROM_TICK,
	DECAY_STEP_TICKS,
	type GameEvent,
	HOUSES,
	type House,
	type Houses,
	type TownPlan,
} from "../../src/sim/protocol";
import { Chronicle } from "../../src/ui/chronicle";
import {
	drawFoe,
	type FoeChoice,
	houseColors,
	settled,
} from "../../src/ui/houses";
import { Match } from "../../src/ui/match";
import { News } from "../../src/ui/news";
import { readPageOptions } from "../../src/ui/page-options";
import { dialog } from "../../src/ui/parts/dialogs";
import { endPanel } from "../../src/ui/parts/end-panel";
import { guidePanel } from "../../src/ui/parts/guide-panel";
import { mapPanel } from "../../src/ui/parts/map-panel";
import { marketPanel } from "../../src/ui/parts/market-panel";
import { newsBar } from "../../src/ui/parts/news";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { townPlanPanel } from "../../src/ui/parts/town-plan-panel";
import { type StartState, startScreen } from "../../src/ui/screens";
import { chosenStart, readStart, saveStart } from "../../src/ui/start-settings";
import { textOf, type VNode } from "../../src/ui/vdom";
import { clothOf, PLAIN_CLOTH } from "../../src/world/houses";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	goods,
	snapshot,
	squad,
} from "../support/state";
import { tradeDefinitions, tradeSnapshot } from "../support/trade-state";

const NAMES: Record<House, string> = {
	garbenau: "Garbenau",
	sturmhut: "Sturmhut",
	binsenfurt: "Binsenfurt",
	quendelstein: "Quendelstein",
};

const all = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];
const crestsOf = (nodes: readonly VNode[]): string[] =>
	nodes
		.flatMap(all)
		.map(({ attributes }) => /crest-(\w+)\.svg/.exec(String(attributes.src)))
		.flatMap((found) => found?.[1] ?? []);

describe("the choice of houses", () => {
	it("comes from the address, only if it is there and right", () => {
		expect(readPageOptions("?house=garbenau&foe=quendelstein")).toEqual({
			house: "garbenau",
			foe: "quendelstein",
		});
		expect(readPageOptions("?foe=drawn")).toEqual({ foe: "drawn" });
		expect(readPageOptions("?house=drawn&foe=nobody")).toEqual({});
	});

	it("never sets a house against itself", () => {
		expect(settled("sturmhut", "sturmhut")).toEqual({
			house: "sturmhut",
			foe: "drawn",
		});
		expect(settled("garbenau", "sturmhut")).toEqual({
			house: "garbenau",
			foe: "sturmhut",
		});
	});

	it("draws each of the three others and never the own", () => {
		for (const own of HOUSES) {
			const drawn = [0, 0.34, 0.67, 0.999].map((at) =>
				drawFoe(own, "drawn", () => at),
			);
			expect(new Set(drawn).size).toBe(3);
			expect(drawn).not.toContain(own);
		}
		expect(drawFoe("garbenau", "binsenfurt", () => 0)).toBe("binsenfurt");
	});

	it("is remembered in the browser with the rest", () => {
		const kept = new Map<string, string>();
		const storage = {
			getItem: (name: string) => kept.get(name) ?? null,
			setItem: (name: string, text: string) => void kept.set(name, text),
		};
		expect(readStart(storage)).toEqual({
			difficulty: "easy",
			guide: true,
			house: "binsenfurt",
			foe: "sturmhut",
		});
		const chosen = {
			difficulty: "hard",
			guide: false,
			house: "quendelstein",
			foe: "drawn",
		} as const;
		saveStart(storage, chosen);
		expect(readStart(storage)).toEqual(chosen);
	});

	it("is not overwritten by the houses of the address", () => {
		const kept = {
			difficulty: "easy",
			guide: true,
			house: "quendelstein",
			foe: "sturmhut",
		} as const;
		const shown = { ...kept, house: "garbenau", foe: "drawn" } as const;
		expect(chosenStart(kept, shown, { difficulty: "hard" })).toEqual({
			...kept,
			difficulty: "hard",
		});
		expect(chosenStart(kept, shown, { showsKeys: true })).toEqual(kept);
		// Whoever chooses a house has both in view: then the shown pair is his.
		const picked = { ...shown, foe: "binsenfurt" } as const;
		expect(chosenStart(kept, picked, { foe: "binsenfurt" })).toEqual(picked);
	});

	it("survives a store from before the houses, a broken one and none", () => {
		const reading = (text: string) =>
			readStart({ getItem: () => text, setItem: () => {} });
		expect(reading('{"difficulty":"medium","guide":false}')).toEqual({
			difficulty: "medium",
			guide: false,
			house: "binsenfurt",
			foe: "sturmhut",
		});
		expect(reading('{"house":"sturmhut","foe":"sturmhut"}').foe).toBe("drawn");
		expect(reading("null").house).toBe("binsenfurt");
		expect(reading("{").foe).toBe("sturmhut");
		const refuses = () => {
			throw new Error("not allowed");
		};
		const none = { getItem: refuses, setItem: refuses };
		expect(readStart(none).house).toBe("binsenfurt");
		expect(() => saveStart(none, readStart(none))).not.toThrow();
	});
});

describe("the start page", () => {
	const page = (house: House, foe: FoeChoice) => {
		let state: StartState = {
			difficulty: "easy",
			seed: 5,
			guide: true,
			showsKeys: false,
			house,
			foe,
		};
		const nodes = () =>
			startScreen(state, {
				change: (part) => {
					state = { ...state, ...part };
				},
				play: () => {},
			});
		const group = (id: string) => {
			const found = nodes()
				.flatMap(all)
				.find(
					({ attributes }) =>
						attributes.role === "group" && attributes["aria-labelledby"] === id,
				);
			if (!found) throw new Error(`no group ${id}`);
			return found.children as VNode[];
		};
		return {
			nodes,
			text: () => nodes().map(textOf).join(" "),
			words: (id: string) => group(id).map(textOf),
			chosen: (id: string) =>
				group(id)
					.filter(({ attributes }) => attributes["aria-pressed"] === "true")
					.map(textOf),
			click: (id: string, word: string) => {
				const button = group(id).find((one) => textOf(one) === word);
				(button?.attributes.onClick as (() => void) | undefined)?.();
			},
		};
	};

	it("offers four houses, and three others or the lot as opponent", () => {
		const { words, chosen } = page("binsenfurt", "sturmhut");
		expect(words("house")).toEqual(Object.values(NAMES));
		expect(words("foe")).toEqual([
			"Garbenau",
			"Sturmhut",
			"Quendelstein",
			"Zugelost",
		]);
		expect(chosen("house")).toEqual(["Binsenfurt"]);
		expect(chosen("foe")).toEqual(["Sturmhut"]);
	});

	it("leaves the opponent to the lot when the player takes his house", () => {
		const start = page("binsenfurt", "sturmhut");
		start.click("house", "Sturmhut");
		expect(start.chosen("house")).toEqual(["Sturmhut"]);
		expect(start.chosen("foe")).toEqual(["Zugelost"]);
		start.click("foe", "Garbenau");
		start.click("house", "Quendelstein");
		expect(start.chosen("foe")).toEqual(["Garbenau"]);
	});

	it("names the opponent on the button, with his crest", () => {
		const known = page("binsenfurt", "quendelstein");
		expect(known.text()).toContain("Gegen Quendelstein, leicht, kleine Karte");
		expect(crestsOf(known.nodes())[0]).toBe("quendelstein");
		const drawn = page("binsenfurt", "drawn");
		expect(drawn.text()).toContain("Gegner zugelost, leicht, kleine Karte");
		expect(crestsOf(drawn.nodes())[0]).toBe("drawn");
	});

	it("tells that the own house brings no advantage and the computer does not cheat", () => {
		const text = page("binsenfurt", "sturmhut").text();
		expect(text).toContain("nur Name, Wappen und Farbe");
		expect(text).toContain("dieselben Waren und sieht dasselbe wie du");
		expect(text).toContain("deines Gegners");
	});

	/** What the houses really do: `crates/sim/src/houses.rs`, section 15 of the plan. */
	it("tells of every house only what it does", () => {
		const style = (foe: House) =>
			page(foe === "binsenfurt" ? "garbenau" : "binsenfurt", foe).text();
		expect(style("garbenau")).toMatch(/Handel.*spät Fehde/);
		expect(style("sturmhut")).toMatch(/früher.*mehr Ritter/);
		expect(style("binsenfurt")).toMatch(/Schützen.*überfallen/);
		expect(style("quendelstein")).toMatch(/mehr Türme.*seltener/);
		for (const house of HOUSES) expect(style(house)).not.toMatch(/Ramme/);
	});
});

describe("the houses of a match", () => {
	const houses: Houses = { own: "quendelstein", foe: "garbenau" };
	const event = (part: Partial<GameEvent>): GameEvent => ({
		kind: "feud",
		owner: 0,
		x: 5,
		y: 6,
		a: 0,
		...part,
	});
	const begun = (known: Houses | null = houses, guide = false) => {
		const sim = new FakeSim();
		const world = new FakeWorld();
		const match = new Match({
			sim,
			world,
			map: createMap(),
			definitions,
			guide,
			now: () => 0,
			...(known && { houses: known }),
		});
		return { sim, world, match };
	};
	const strangers = /Sturmhut|Binsenfurt/;

	it("fall back to the two of the first matches", () => {
		const { match } = begun(null);
		expect(match.houses).toEqual({ own: "binsenfurt", foe: "sturmhut" });
	});

	it("are named by every message", () => {
		const events: Partial<GameEvent>[] = [
			{ kind: "feud" },
			{ kind: "underAttack" },
			{ kind: "buildingLost", owner: 1 },
			{ kind: "squadLost", owner: 1 },
			{ kind: "wallLost", owner: 1 },
			{ kind: "decay" },
		];
		for (const part of events) {
			const news = new News(undefined, undefined, "garbenau");
			news.add([event(part)], 0);
			const text = news.current(0)?.text ?? "";
			expect(text, part.kind).toContain("Garbenau");
			expect(text, part.kind).not.toMatch(strangers);
		}
	});

	it("are named by the messages of the match itself", () => {
		const { sim, match } = begun();
		sim.send(snapshot({ events: [event({ kind: "feud" })] }));
		expect(match.news.current(0)?.text).toContain("Garbenau");
	});

	it("stand on the letter and its tab", () => {
		const { sim, world, match } = begun();
		sim.send(snapshot({ tick: 10, feudTick: 900 }));
		const tab = newsBar(match, world, 0);
		expect(crestsOf([tab])).toEqual(["garbenau"]);
		match.act("toggleLetter");
		const letter = newsBar(match, world, 0);
		expect(crestsOf([letter])).toEqual(["garbenau"]);
		expect(textOf(letter)).toContain("Fehdebrief vom Haus Garbenau");
		expect(textOf(letter)).toContain("Garbenau sagt dir Fehde an");
		expect(textOf(letter)).not.toMatch(strangers);
	});

	it("stand over the decay of both castles", () => {
		const { sim, world, match } = begun();
		sim.send(snapshot({ tick: DECAY_FROM_TICK + 1, buildings: [...castles] }));
		expect(textOf(newsBar(match, world, 0))).toContain("Garbenau 100 %");
	});

	it("stand on the panel of a squad and at what belongs to the other", () => {
		const { sim, world, match } = begun();
		sim.send(
			snapshot({
				buildings: [...castles, building({ id: 11, owner: 1, x: 60 })],
				squads: [squad({ id: 50 }), squad({ id: 60, owner: 1, x: 70, y: 30 })],
			}),
		);
		world.under = { type: "squad", id: 50, x: 30, y: 30 };
		match.select(0, 0, false);
		const panel = squadPanel(match, [squad({ id: 50 })]);
		expect(crestsOf([panel])).toContain("quendelstein");
		for (const [type, id] of [
			["squad", 60],
			["building", 11],
		] as const) {
			world.under = { type, id, x: 70, y: 30 };
			match.explainAt(0, 0, true);
			expect(match.explanation?.title).toMatch(/ von Garbenau$/);
		}
	});

	it("stand on the map, in the guide and in the question to give up", () => {
		const { sim, world, match } = begun(houses, true);
		sim.send(snapshot());
		match.act("toggleMap");
		expect(textOf(mapPanel(match, world, { marker: null }))).toContain(
			"Marktburg von Garbenau",
		);
		for (const topic of ["army", "enemy"] as const) {
			const { guide } = match;
			if (!guide) throw new Error("no guide");
			Object.defineProperty(guide, "topic", {
				configurable: true,
				value: topic,
			});
			const panel = guidePanel(match);
			expect(panel && textOf(panel)).toContain("Garbenau");
			expect(panel && textOf(panel)).not.toMatch(strangers);
		}
		match.dialog = { type: "surrender" };
		const question = dialog(match);
		expect(question && textOf(question)).toContain("Garbenau gewinnt");
	});

	it("stand at the market", () => {
		const sim = new FakeSim();
		const match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions: tradeDefinitions,
			guide: false,
			now: () => 0,
			houses,
		});
		sim.send({ ...tradeSnapshot({}), boughtIron: [0, 40] });
		const panel = marketPanel(match);
		expect(panel && textOf(panel)).toContain("Garbenau hat hier 40 Eisen");
	});

	it.each([
		["won", 0, false, "Quendelstein hat gesiegt.", "quendelstein"],
		["lost", 1, false, "Garbenau hat deine Burg genommen.", "garbenau"],
		["surrendered", 1, true, "Garbenau gewinnt die Fehde.", "garbenau"],
	] as const)(
		"stand on the evaluation: %s",
		(_, winner, givesUp, words, crest) => {
			const { sim, match } = begun();
			sim.send(
				snapshot({
					tick: 5,
					events: [
						event({ kind: "feud" }),
						event({ kind: "underAttack", a: 0 }),
					],
				}),
			);
			if (givesUp) match.surrender();
			sim.send(snapshot({ tick: 77, winner }));
			const { outcome } = match;
			if (!outcome) throw new Error("no outcome");
			const panel = endPanel(match, outcome, { again() {}, home() {} });
			expect(textOf(panel)).toContain(words);
			expect(textOf(panel)).toContain("Garbenau sagt dir Fehde an.");
			expect(textOf(panel)).not.toMatch(strangers);
			expect(crestsOf([panel])).toEqual([crest, "quendelstein", "garbenau"]);
		},
	);

	it("stand where the evaluation explains the decay", () => {
		const { sim, match } = begun();
		const tick = DECAY_FROM_TICK + 7 * DECAY_STEP_TICKS;
		sim.send(snapshot({ tick, winner: 1 }));
		const panel = endPanel(match, "lost", { again() {}, home() {} });
		expect(textOf(panel)).toContain("Schaden genommen als die von Garbenau.");
		expect(textOf(panel)).not.toMatch(strangers);
	});

	it("stand over the plans of the computer", () => {
		const { sim, match } = begun();
		const townPlan: TownPlan = {
			player: 1,
			residents: 31,
			beds: 38,
			residentsGoal: 52,
			food: { made: 18, eaten: 18 },
			sites: 0,
			siteLimit: 2,
			needsArmy: false,
			goal: null,
			site: null,
			missing: goods(),
			needs: [],
		};
		sim.send(snapshot({ townPlan }));
		const panel = townPlanPanel(match);
		expect(panel && textOf(panel)).toContain("Garbenau");
		expect(panel && textOf(panel)).not.toMatch(strangers);
	});

	it("are named by the chronicle", () => {
		const chronicle = new Chronicle(undefined, "garbenau");
		chronicle.add(snapshot({ events: [event({ kind: "underAttack" })] }));
		expect(chronicle.weaknesses().join()).toContain("als Garbenau angriff");
	});

	it("are written into no other text", () => {
		const written = Object.entries(texts).filter(
			([key, text]) =>
				!key.startsWith("house.") &&
				Object.values(NAMES).some((name) => text.includes(name)),
		);
		expect(written).toEqual([]);
	});
});

describe("crests and colors", () => {
	const css = readFileSync("src/ui/styles/tokens.css", "utf8");
	const rgbOf = (token: string): number[] => {
		const hex = new RegExp(`${token}: #(\\w{6})`).exec(css)?.[1] ?? "";
		return [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
	};
	const light = (token: string) => {
		const [r = 0, g = 0, b = 0] = rgbOf(token).map((value) => {
			const share = value / 255;
			return share <= 0.04045
				? share / 12.92
				: ((share + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const contrast = (a: string, b: string) => {
		const [low = 0, high = 0] = [light(a), light(b)].sort((x, y) => x - y);
		return (high + 0.05) / (low + 0.05);
	};

	it.each(HOUSES)("has the crest of %s from the design system", (house) => {
		const file = `crest-${house}.svg`;
		expect(readFileSync(`public/images/icons/${file}`, "utf8")).toBe(
			readFileSync(
				`docs/design/auenzwist-design-system/assets/Ritterkarte/${file}`,
				"utf8",
			),
		);
	});

	it.each(HOUSES)("sets off the mark of %s on the map", (house) => {
		const { fill, edge } = houseColors(house);
		expect(fill).toBe(`--house-${house}`);
		expect(contrast(fill, edge)).toBeGreaterThan(3);
	});

	const apart = (a: readonly number[], b: readonly number[]) =>
		Math.hypot(...a.map((value, i) => value - (b[i] ?? 0)));

	it("dresses the men in the color of their house, on either side", () => {
		for (const [i, house] of HOUSES.entries()) {
			const other = HOUSES[(i + 1) % HOUSES.length] as House;
			for (const distance of [0, 300]) {
				const cloth = clothOf(0, distance, { own: house, foe: other });
				expect(clothOf(1, distance, { own: other, foe: house })).toEqual(cloth);
				const token = rgbOf(`--house-${house}`).map((value) => value / 255);
				const nearest = HOUSES.map((name) => ({
					name,
					way: apart(
						cloth,
						rgbOf(`--house-${name}`).map((value) => value / 255),
					),
				})).sort((a, b) => a.way - b.way)[0];
				expect(nearest?.name).toBe(house);
				expect(apart(cloth, token)).toBeLessThan(0.3);
			}
		}
	});

	it("dresses the men of any two houses differently, near and far", () => {
		for (const own of HOUSES) {
			for (const foe of HOUSES) {
				if (own === foe) continue;
				for (const distance of [0, 300]) {
					const [mine, his] = [0, 1].map((owner) =>
						clothOf(owner, distance, { own, foe }),
					);
					if (!mine || !his) throw new Error("no cloth");
					expect(apart(mine, his), `${own} ${foe}`).toBeGreaterThan(0.15);
				}
			}
		}
	});

	it("does not dress soldiers of the light house like residents", () => {
		for (const distance of [0, 300]) {
			const men = clothOf(0, distance, {
				own: "quendelstein",
				foe: "sturmhut",
			});
			for (const plain of PLAIN_CLOTH) {
				expect(apart(men, plain)).toBeGreaterThan(0.15);
			}
		}
	});
});
