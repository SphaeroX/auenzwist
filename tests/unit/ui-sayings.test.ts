/** What the houses say, when, and how seldom. A saying never takes the place of news. */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
	decodeFeudLetter,
	decodeSnapshot,
	decodeWar,
} from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import {
	type GameEvent,
	HOUSES,
	type Houses,
	type Snapshot,
	type SquadState,
	WALL_PARTS,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { News } from "../../src/ui/news";
import { endPanel } from "../../src/ui/parts/end-panel";
import { newsBar } from "../../src/ui/parts/news";
import { Sayings } from "../../src/ui/sayings";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { createMap, definitions, snapshot, squad } from "../support/state";
import { warSnapshot } from "../support/war-state";

const MINUTE = 60_000;
const HOME = { x: 83, y: 33 };
const MARCH = "Unsere Söldner sind bezahlt und auf dem Weg zu dir.";
const RETREAT = "Dieser Tag kostet mehr, als er bringt. Wir rücken ab.";
const BREACH =
	"Deine Mauer ist offen. Was dahinter liegt, ist nicht mehr sicher.";

const foe = (part: Partial<SquadState> = {}) =>
	squad({ id: 60, owner: 1, x: 40, y: 50, order: "attack", ...part });
const fallen = (part: (typeof WALL_PARTS)[number], owner = 0): GameEvent => ({
	kind: "wallLost",
	owner,
	x: 20,
	y: 60,
	a: WALL_PARTS.indexOf(part),
});

let news: News;
let sayings: Sayings;
let last: Snapshot | null;
let tick: number;

beforeEach(() => {
	news = new News(undefined, undefined, "garbenau");
	sayings = new Sayings(news, "garbenau", HOME);
	last = null;
	tick = 9000;
});

const see = (now: number, next: Snapshot, isHidden = false) => {
	sayings.add(last, next, { now, isHidden });
	last = next;
};
/** One step later. */
const step = (now: number, part: Partial<Snapshot> = {}, isHidden = false) =>
	see(now, snapshot({ tick: ++tick, ...part }), isHidden);
const setOut = (now: number) => {
	step(now, { feudTick: tick + 2 });
	step(now);
};
const breach = (now: number) => step(now, { events: [fallen("wall")] });
const told = (now: number) => {
	const message = news.current(now);
	return message?.saying ? message.text : null;
};

describe("a house speaks", () => {
	it("when its army sets out", () => {
		step(0, { feudTick: tick + 3 });
		step(0, { feudTick: tick + 2 });
		expect(told(0)).toBeNull();
		step(0);
		expect(told(0)).toBe(`„${MARCH}“`);
		expect(news.current(0)?.saying).toEqual({
			house: "garbenau",
			title: "Garbenau rückt aus.",
		});
	});

	it("not before the army that waited has really gone", () => {
		const due = tick + 2;
		step(0, { feudTick: due });
		for (let i = 0; i < 50; i++) step(0, { feudTick: due });
		expect(told(0)).toBeNull();
		step(0);
		expect(told(0)).toContain(MARCH);
	});

	it("not when it gave the attack up after two minutes", () => {
		step(0, { feudTick: tick + 1 });
		tick += 1200;
		step(0);
		expect(told(0)).toBeNull();
	});

	it("not when ceding puts the march off", () => {
		const isTruce = {
			isOpen: false,
			from: 1,
			house: "garbenau",
			arrivedTick: tick - 800,
			endTick: tick + 601,
			answer: "cede",
			hasGrace: true,
			isTruce: true,
		} as const;
		step(0, { feudTick: tick + 2 });
		step(0, { feudTick: tick + 601, letter: isTruce });
		expect(told(0)).toBeNull();
	});

	it("when its whole army turns back", () => {
		setOut(0);
		const both = [foe(), foe({ id: 61 })];
		step(2 * MINUTE, { squads: both });
		const back = both.map((one) => ({ ...one, order: "retreat" as const }));
		step(2 * MINUTE, { squads: back });
		expect(told(2 * MINUTE)).toBe(`„${RETREAT}“`);
	});

	it("not when one squad turns back or runs away while others storm", () => {
		setOut(0);
		const now = 2 * MINUTE;
		step(now, { squads: [foe(), foe({ id: 61 })] });
		step(now, { squads: [foe(), foe({ id: 61, order: "retreat" })] });
		expect(told(now)).toBeNull();
		const flees = foe({ id: 61, order: "retreat" });
		see(now, warSnapshot([foe({ id: 61 })], {}, { tick: ++tick }));
		see(now, warSnapshot([flees], { 61: { flees: true } }, { tick: ++tick }));
		expect(told(now)).toBeNull();
	});

	it("not when a guard comes home that never marched", () => {
		step(0, { squads: [foe()] });
		step(0, { squads: [foe({ order: "retreat" })] });
		expect(told(0)).toBeNull();
	});

	it("not about squads at its own castle", () => {
		setOut(0);
		const now = 2 * MINUTE;
		step(now, { squads: [foe()] });
		step(now, { squads: [foe({ x: 80, y: 40 })] });
		step(now, { squads: [foe({ x: 80, y: 40, order: "retreat" })] });
		expect(told(now)).toBeNull();
	});

	it("about squads more than 16 tiles from its castle", () => {
		for (const [tiles, isTold] of [
			[15.9, false],
			[16.1, true],
		] as const) {
			news = new News(undefined, undefined, "garbenau");
			sayings = new Sayings(news, "garbenau", HOME);
			setOut(0);
			const now = 2 * MINUTE;
			const there = { x: HOME.x - tiles, y: HOME.y };
			step(now, { squads: [foe(there)] });
			step(now, { squads: [foe({ ...there, order: "retreat" })] });
			expect(told(now) !== null, String(tiles)).toBe(isTold);
		}
	});

	it("when a wall of stone has given way, not over a palisade or its own wall", () => {
		step(0, { events: [fallen("palisade"), fallen("palisadeGate")] });
		step(0, { events: [fallen("wall", 1)] });
		expect(told(0)).toBeNull();
		for (const part of ["wall", "gate", "tower"] as const) {
			news = new News();
			sayings = new Sayings(news, "garbenau", HOME);
			step(0, { events: [fallen(part)] });
			expect(told(0), part).toBe(`„${BREACH}“`);
		}
	});

	it("no more once the match is over", () => {
		step(0, { feudTick: tick + 2 });
		step(0, { winner: 1, events: [fallen("wall")] });
		expect(told(0)).toBeNull();
	});
});

describe("a house speaks seldom", () => {
	it("at most once a minute", () => {
		setOut(0);
		breach(MINUTE - 1);
		expect(told(MINUTE - 1)).toBeNull();
		breach(MINUTE);
		expect(told(MINUTE)).toContain(BREACH);
	});

	it("at most every five minutes on the same occasion", () => {
		breach(0);
		expect(told(0)).toContain(BREACH);
		breach(5 * MINUTE - 1);
		expect(told(5 * MINUTE - 1)).toBeNull();
		breach(5 * MINUTE);
		expect(told(5 * MINUTE)).toContain(BREACH);
	});

	it("counts from what was seen, not from what had to give way", () => {
		news.warn("Die Mauern werden mürbe.", 0);
		breach(0);
		expect(told(1)).toBeNull();
		// The warning is gone after nine seconds, then the saying follows.
		step(10_000);
		expect(told(10_000)).toContain(BREACH);
		setOut(65_000);
		expect(told(65_000)).toBeNull();
		setOut(70_000);
		expect(told(70_000)).toContain(MARCH);
	});
});

describe("a saying never replaces news", () => {
	it("waits until nothing else is shown, but not for long", () => {
		news.add([fallen("wall")], 0);
		breach(0);
		expect(news.current(8000)?.text).toContain("Deine Mauer ist eingestürzt.");
		step(9000);
		expect(told(9000)).toContain(BREACH);

		news = new News();
		sayings = new Sayings(news, "garbenau", HOME);
		breach(0);
		news.close();
		for (let now = 0; now <= 40_000; now += 1000) news.warn("Neues", now);
		sayings = new Sayings(news, "garbenau", HOME);
		breach(5000);
		step(60_000);
		expect(told(60_000)).toBeNull();
	});

	it("waits 20 seconds and no longer", () => {
		for (const [now, isTold] of [
			[20_000, true],
			[20_001, false],
		] as const) {
			news = new News(undefined, undefined, "garbenau");
			sayings = new Sayings(news, "garbenau", HOME);
			step(0, { events: [fallen("wall")] }, true);
			step(now);
			expect(told(now) !== null, String(now)).toBe(isTold);
		}
	});

	it("gives way to the smallest news and to advice", () => {
		breach(0);
		news.hint("Tempo: schnell", 100);
		expect(news.current(200)?.text).toBe("Tempo: schnell");

		news = new News();
		sayings = new Sayings(news, "garbenau", HOME);
		breach(0);
		news.advise("Baue eine Schmiede.", 100);
		expect(news.current(200)?.text).toBe("Baue eine Schmiede.");
	});

	it("lets news that waited go first", () => {
		news.refuse("Geht nicht.", 0);
		news.warn("Der Friede ist vorbei.", 0);
		breach(5000);
		expect(news.current(5000)?.text).toBe("Der Friede ist vorbei.");
	});

	it("does not speak behind the open letter", () => {
		step(0, { feudTick: tick + 2 });
		step(0, {}, true);
		expect(told(0)).toBeNull();
		step(3000);
		expect(told(3000)).toContain(MARCH);
	});
});

describe("on the page", () => {
	const houses: Houses = { own: "quendelstein", foe: "garbenau" };
	const all = (node: VNode | string): VNode[] =>
		typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];
	const begin = (pair: Houses = houses) => {
		const sim = new FakeSim();
		const world = new FakeWorld();
		const match = new Match({
			sim,
			world,
			map: createMap(),
			definitions,
			guide: false,
			now: () => 0,
			houses: pair,
		});
		return { sim, world, match };
	};

	it("the saying stands beside the crest with what happened", () => {
		const { sim, world, match } = begin();
		sim.send(snapshot({ tick: 100, feudTick: 101 }));
		sim.send(snapshot({ tick: 101 }));
		const bar = newsBar(match, world, 0);
		expect(textOf(bar)).toContain("Garbenau rückt aus.");
		expect(textOf(bar)).toContain(`„${MARCH}“`);
		expect(
			all(bar).some(({ attributes }) =>
				String(attributes.src).endsWith("crest-garbenau.svg"),
			),
		).toBe(true);
	});

	const evaluation = (pair: Houses, winner: number, givesUp = false) => {
		const { sim, match } = begin(pair);
		if (givesUp) match.surrender();
		sim.send(snapshot({ tick: 77, winner }));
		if (!match.outcome) throw new Error("no outcome");
		return textOf(endPanel(match, match.outcome, { again() {}, home() {} }));
	};

	it("the evaluation ends with the word of the opponent", () => {
		expect(evaluation(houses, 1)).toContain("„Deine Burg ist gefallen.");
		expect(evaluation(houses, 0)).toContain("Garbenau streckt die Waffen.“");
	});

	it("no house praises a defence that there may not have been", () => {
		for (const foe of HOUSES) {
			const own = foe === "garbenau" ? "sturmhut" : "garbenau";
			expect(evaluation({ own, foe }, 1)).not.toMatch(/gewehrt|gekämpft/);
		}
	});

	it("no castle has fallen when the player gave up, so nobody says so", () => {
		expect(evaluation(houses, 1, true)).not.toContain("„");
	});

	it("every house has words of its own for all six occasions", () => {
		const seen = new Set<string>();
		for (const house of HOUSES) {
			const own = house === "garbenau" ? "sturmhut" : "garbenau";
			for (const winner of [0, 1]) {
				const words = /„[^“]+“/.exec(evaluation({ own, foe: house }, winner));
				seen.add(words?.[0] ?? "");
			}
		}
		expect(seen.size).toBe(8);
		expect(seen.has("")).toBe(false);
	});
});

/** That the display notices what the real computer does. */
it("speaks at the first march of the real simulation", async () => {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const pair: Houses = { own: "binsenfurt", foe: "garbenau" };
	engine.create(48213, 1, { size: 128, seats: 2 }, pair);
	const own = decodeSnapshot(engine.snapshot()).buildings.find(
		({ kind, owner }) => kind === "castle" && owner === 1,
	);
	if (!own) throw new Error("no castle");
	news = new News(undefined, undefined, "garbenau");
	sayings = new Sayings(news, "garbenau", { x: own.x + 4, y: own.y + 4 });
	let end: number | null = null;
	let spoken: number | null = null;
	for (let i = 0; i < 9000 && spoken === null; i++) {
		engine.tick();
		const next = decodeSnapshot(engine.snapshot());
		next.letter = decodeFeudLetter(engine.letter());
		next.war = decodeWar(engine.war());
		end = next.letter?.endTick ?? end;
		see(next.tick * 100, next);
		if (told(next.tick * 100)?.includes(MARCH)) spoken = next.tick;
	}
	expect(end).not.toBeNull();
	expect(spoken).toBeGreaterThanOrEqual(end ?? 0);
});
