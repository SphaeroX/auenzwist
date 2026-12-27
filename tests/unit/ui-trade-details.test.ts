/** What the chains are for, what helps against a shortage, and which tile the introduction means. */
import { beforeEach, describe, expect, it } from "vitest";
import type { BuildingKind, BuildingState } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { goodsPanel } from "../../src/ui/parts/goods-panel";
import { header } from "../../src/ui/parts/header";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every, having } from "../support/match-pages";
import { building, castles, createMap } from "../support/state";
import {
	lack,
	site,
	tradeDefinitions,
	tradeSnapshot,
} from "../support/trade-state";

let sim: FakeSim;
let match: Match;

type Part = NonNullable<Parameters<typeof tradeSnapshot>[0]>;
type Lack = Parameters<typeof lack>[0];
const show = (part: Part, own: BuildingState[], tick = 0) =>
	sim.send(tradeSnapshot(part, { buildings: [...castles, ...own], tick }));
const start = (guide = false) => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: tradeDefinitions,
		guide,
		now: () => 0,
	});
};

const field = building({ id: 30, kind: "flaxField", output: 6 });
const weaver = building({ id: 33, kind: "weaver", output: 4 });
const waiting: BuildingState = { ...weaver, stall: "noMaterial", output: 0 };
const flax: Lack = {
	stalled: weaver.id,
	ware: "flax",
	kind: "flaxField",
	building: field.id,
	cause: "tooLittle",
	need: 11,
	supply: 6,
};
const warns = () =>
	buttonIn(header(match), /^Waren/).attributes["aria-label"] !== "Waren";
const window = () => textOf(goodsPanel(match) ?? "");

beforeEach(() => start());

describe("purpose", () => {
	const words = (kind: BuildingKind) => {
		if (match.explanation) match.closeExplanation();
		match.explainBuilding(kind, 0, 0);
		return match.explanation?.text ?? "";
	};

	it.each([
		["smithy", "Holz, Stein und Eisen kommen schneller"],
		["smithy", "Neue Männer schlagen härter zu"],
		["weaver", "viele Münzen"],
		["bakery", "Brot macht länger satt"],
		["flaxField", "Tuch"],
		["grainField", "Brot"],
		["mill", "Jedes Ufer genügt"],
	] as [BuildingKind, string][])("of %s is told: %s", (kind, text) => {
		show({}, []);
		expect(words(kind)).toContain(text);
	});

	it("stands on the tile under the mouse as well", () => {
		show({}, []);
		match.act("openBuild");
		const [tile] = having(buildBand(match), "data-kind", "weaver");
		expect(tile?.attributes.title).toContain("viele Münzen");
	});

	it("of tools and arms stands below their switch", () => {
		const smithy = building({ id: 34, kind: "smithy", output: 6 });
		const panel = (makes: "tools" | "arms") => {
			show({ sites: new Map([[34, site({ makes })]]) }, [smithy]);
			return textOf(buildingPanel(match, smithy));
		};
		expect(panel("tools")).toContain("Holz, Stein und Eisen kommen schneller");
		expect(panel("arms")).toContain("Neue Männer schlagen härter zu");
	});
});

describe("too little", () => {
	const stalls = (tick: number, part: Lack = flax) =>
		show({ own: { lacks: [lack(part)] } }, [field, waiting], tick);
	const runs = (tick: number) => show({}, [field, weaver], tick);

	it("tells how much comes and what helps", () => {
		stalls(0);
		expect(window()).toContain("6 von 11 Flachs je Minute");
		expect(window()).toContain("Baue noch ein Flachsfeld");
	});

	it("asks for people first where places are empty", () => {
		const empty = { ...field, workers: 1, maxWorkers: 2 };
		show({ own: { lacks: [lack(flax)] } }, [empty, waiting]);
		expect(window()).toContain("Im Flachsfeld sind noch Plätze frei");
		expect(window()).not.toContain("Baue noch");
	});

	it("does not flicker while the weavers work off each load", () => {
		stalls(0);
		expect(warns()).toBe(true);
		for (let tick = 100; tick < 3000; tick += 100) {
			if (tick % 400 === 0) stalls(tick);
			else runs(tick);
			expect(warns(), `${tick}`).toBe(true);
		}
	});

	it("ends when the chain has run for a while, or at once with its building", () => {
		stalls(0);
		runs(800);
		expect(warns()).toBe(true);
		runs(1000);
		expect(warns()).toBe(false);
		stalls(1100);
		show({}, [field], 1110);
		expect(warns()).toBe(false);
	});

	it("is not told while only the first load is on its way", () => {
		// One field for a mill, as a simulated chain begins.
		const enough = { ...flax, need: 9, supply: 6 };
		stalls(0, enough);
		expect(warns()).toBe(false);
		stalls(1700, enough);
		expect(warns()).toBe(false);
		stalls(1800, enough);
		expect(warns()).toBe(true);
	});

	it("forgets a bad start once enough people grow the ware", () => {
		stalls(0, { ...flax, supply: 2 });
		expect(warns()).toBe(true);
		for (let tick = 100; tick <= 1000; tick += 100) {
			stalls(tick, { ...flax, supply: 8 });
			expect(warns(), `${tick}`).toBe(tick <= 900);
		}
	});

	it("counts the waiting anew after every load", () => {
		const enough = { ...flax, supply: 10 };
		for (let tick = 0; tick < 6000; tick += 100) {
			if (tick % 1000 === 0) runs(tick);
			else stalls(tick, enough);
			expect(warns(), `${tick}`).toBe(false);
		}
	});

	it("gives way to another cause at once", () => {
		stalls(0);
		stalls(10, { ...flax, cause: "noWorkers", supply: 0 });
		expect(window()).toContain("Im Flachsfeld fehlen Leute");
		show({}, [field, { ...weaver, stall: "storageFull" }], 20);
		expect(window()).toContain("Das Lager ist voll");
	});
});

describe("landing", () => {
	const landing = building({ id: 36, kind: "landing", workers: 1 });
	const words = (reserve: number, cargo: "cloth" | "arms" = "cloth") => {
		const sites = new Map([[36, site({ cargo, reserve })]]);
		show({ sites }, [landing]);
		return textOf(buildingPanel(match, landing));
	};

	it("without a reserve simply has nothing to load", () => {
		expect(words(0)).toContain("kein Tuch im Lager");
		expect(words(0, "arms")).toContain("keine Waffen im Lager");
		expect(words(10)).toContain("kein Tuch über 10");
	});
});

describe("tile the introduction asks for", () => {
	const wanted = (own: BuildingState[]) => {
		show({}, own);
		if (match.zone.type === "rest") match.act("openBuild");
		const marked = every(buildBand(match)).filter(
			({ attributes }) => attributes["data-wanted"],
		);
		return marked.map(({ attributes }) => attributes["data-kind"]);
	};

	it("follows its steps until the building is ordered", () => {
		start(true);
		const wood = building({ id: 40, kind: "woodcutter" });
		const fisher = building({ id: 41, kind: "fisher" });
		const house = building({ id: 42, kind: "house" });
		expect(wanted([])).toEqual(["woodcutter"]);
		expect(wanted([{ ...wood, progress: 0.2 }])).toEqual([]);
		expect(wanted([wood])).toEqual(["fisher", "garden"]);
		expect(wanted([wood, fisher])).toEqual(["house"]);
		expect(wanted([wood, fisher, house])).toEqual(["barracks"]);
	});

	it("is none without the introduction", () => {
		expect(wanted([])).toEqual([]);
	});
});
