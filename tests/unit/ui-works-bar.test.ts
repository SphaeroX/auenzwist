/** Fields, workshops, market and landing in the build bar. Boards: `DeskTradeTiles`, `DeskTradeBuild`. */
import { beforeEach, describe, expect, it } from "vitest";
import { ALL_BUILDINGS, type BuildingKind, FLOW } from "../../src/sim/protocol";
import { type Category, Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { every, having } from "../support/match-pages";
import { building, castles, createMap } from "../support/state";
import { tradeDefinitions, tradeSnapshot } from "../support/trade-state";

let sim: FakeSim;
let match: Match;

const start = (map = createMap()) => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map,
		definitions: tradeDefinitions,
		guide: false,
		now: () => 0,
	});
	sim.send(tradeSnapshot());
	match.act("openBuild");
};
const answered = async () => {
	await Promise.resolve();
	await Promise.resolve();
};
const status = () => {
	const [line] = having(buildBand(match), "role", "status");
	const sign = line && every(line).find(({ tag }) => tag === "img");
	const file = String(sign?.attributes.src).replace(/^.*\//, "");
	return [line && textOf(line), file];
};
const choose = async (kind: BuildingKind) => {
	match.chooseBuilding(kind);
	await answered();
	return status();
};

beforeEach(() => start());

describe("tiles", () => {
	const shown = () => {
		const list = every(buildBand(match)).find(({ tag }) => tag === "ul");
		return (list?.children ?? []).flatMap((item) =>
			typeof item === "string" || item.attributes.hidden
				? []
				: every(item).flatMap(
						({ attributes }) => attributes["data-kind"] ?? [],
					),
		);
	};

	it("stand in the order of the board, all 22", () => {
		expect(shown()).toEqual([
			...["way", "house", "woodcutter", "fisher", "garden", "dairy"],
			...["grainField", "mill", "bakery", "well"],
			...["quarry", "ironMine", "flaxField", "weaver", "smithy"],
			...["storehouse", "market", "landing", "tavern", "green"],
			...["barracks", "tower"],
		]);
	});

	it.each([
		["supply", 10],
		["craft", 5],
		["trade", 5],
		["defence", 2],
	] as [Category, number][])(
		"of %s stand alone and wide",
		(category, count) => {
			match.category = category;
			expect(shown()).toHaveLength(count);
			const list = every(buildBand(match)).find(({ tag }) => tag === "ul");
			expect(list?.attributes["data-few"]).toBe(true);
			expect(list?.attributes.style).toBe(`--n:${count}`);
		},
	);

	it("tell price and purpose", () => {
		const [mill] = having(buildBand(match), "data-kind", "mill");
		expect(mill?.attributes["aria-label"]).toBe(
			"Wassermühle, kostet 80 Holz, 40 Stein. Mahlt 4 Korn zu 4 Mehl",
		);
	});
});

describe("placing", () => {
	it("orders the building by its number in the simulation", async () => {
		await choose("landing");
		await match.place();
		expect(sim.commands.at(-1)).toMatchObject({
			kind: "build",
			a: ALL_BUILDINGS.indexOf("landing"),
		});
		expect(sim.commands.at(-1)?.a).toBe(21);
	});

	it("tells that one market is enough", async () => {
		expect(await choose("market")).toEqual([
			"Guter Platz. Ein Markt genügt.",
			"success.svg",
		]);
	});

	it("names the water that mill and landing need", async () => {
		sim.placeAnswer = "needsShore";
		expect(await choose("mill")).toEqual([
			"Die Mühle braucht fließendes Wasser.",
			"error.svg",
		]);
		match.act("cancel");
		expect((await choose("landing"))[0]).toBe(
			"Die Anlegestelle braucht das Ufer.",
		);
		match.act("cancel");
		expect((await choose("fisher"))[0]).toBe("Der Fischer braucht das Ufer.");
	});

	it("tells whether the water carries a raft", async () => {
		// No water on this land has a direction.
		expect(await choose("landing")).toEqual([
			"Hier trägt das Wasser kein Floß.",
			"warning.svg",
		]);
		const map = createMap();
		const flow = new Uint8Array(map.width * map.height);
		const south = FLOW.courses.findIndex(([x, y]) => x === 0 && y === 1) + 1;
		for (let y = 0; y < map.height; y++) flow[y * map.width + 14] = south;
		start({ ...map, flow });
		// The preview begins below the camera with its corner at 11, 61.
		expect(await choose("landing")).toEqual([
			"Hier trägt das Wasser kein Floß.",
			"warning.svg",
		]);
		match.hover(130, 620);
		await answered();
		expect(status()).toEqual([
			"Guter Platz, der Fluss trägt ein Floß.",
			"success.svg",
		]);
	});

	it("mentions a lake where the raft is sold at the shore", async () => {
		const map = createMap();
		const flow = new Uint8Array(map.width * map.height).fill(FLOW.end);
		start({ ...map, flow });
		expect((await choose("landing"))[0]).toBe(
			"Guter Platz. Das Floß wird gleich hier verkauft.",
		);
	});
});

it("tells what is lost when a workshop is torn down", () => {
	const mill = building({ id: 30, kind: "mill" });
	sim.send(tradeSnapshot({}, { buildings: [...castles, mill] }));
	expect(match.describeBuilding("bakery")).toBe("Backt aus 3 Mehl 18 Brot");
	expect(match.describeBuilding("weaver")).toBe("Webt aus 4 Flachs 2 Tuch");
	expect(match.describeBuilding("smithy")).toBe(
		"Macht aus 2 Eisen 2 Werkzeug oder Waffen",
	);
});
