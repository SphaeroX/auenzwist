/** Dairy, well and green in the build bar and on their panels. Boards: `DeskFolk*`, `DeskWell`. */
import { beforeEach, describe, expect, it } from "vitest";
import { BUILDINGS, type BuildingState } from "../../src/sim/protocol";
import { Guide } from "../../src/ui/guide";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	folkDefinitions,
	folkSnapshot,
	folkState,
} from "../support/folk-state";
import { building, castles, createMap, goods } from "../support/state";

let sim: FakeSim;
let world: FakeWorld;
let match: Match;

const every = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(every)];
const own = goods({ wood: 200, stone: 100, coins: 50 });
const show = (
	buildings: BuildingState[],
	state: Parameters<typeof folkSnapshot>[0] = {},
	more: Parameters<typeof folkSnapshot>[1] = {},
) =>
	sim.send(
		folkSnapshot(state, {
			player: { goods: own },
			...more,
			buildings: [...castles, ...buildings],
		}),
	);
const panelOf = (one: BuildingState) => textOf(buildingPanel(match, one));

beforeEach(() => {
	sim = new FakeSim();
	world = new FakeWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions: folkDefinitions,
		guide: false,
		now: () => 0,
	});
	show([]);
});

describe("build bar", () => {
	const tiles = () =>
		every(buildBand(match)).filter(({ attributes }) =>
			String(attributes.class).startsWith("az-build-tile"),
		);

	it("offers every building once, in the order of the board", () => {
		match.act("openBuild");
		const kinds = tiles()
			.map(({ attributes }) => attributes["data-kind"])
			.filter(Boolean);
		expect(kinds).toEqual([
			"way",
			"house",
			"woodcutter",
			"fisher",
			"garden",
			"dairy",
			"well",
			"quarry",
			"ironMine",
			"storehouse",
			"tavern",
			"green",
			"barracks",
			"tower",
		]);
		expect(kinds).toHaveLength(BUILDINGS.length);
	});

	const wordsFor = async (kind: "well" | "green" | "dairy") => {
		match.act("openBuild");
		match.chooseBuilding(kind);
		await Promise.resolve();
		await Promise.resolve();
		const status = every(buildBand(match)).find(
			({ attributes }) => attributes.role === "status",
		);
		const sign = status && every(status).find(({ tag }) => tag === "img");
		const file = String(sign?.attributes.src).replace(/^.*\//, "");
		return [status && textOf(status), file];
	};
	/** The preview begins below the camera, its middle at 12, 62. */
	const houseAt = (id: number, x: number, y: number, progress = 1) =>
		building({ id, kind: "house", x: x - 1, y: y - 1, progress });

	it("counts the houses that a well would serve", async () => {
		// Exactly nine tiles is still within reach, unfinished and foreign houses do not count.
		show([
			houseAt(30, 21, 62),
			houseAt(31, 12, 70),
			houseAt(32, 22, 62),
			houseAt(33, 12, 55, 0.5),
			{ ...houseAt(34, 10, 58), owner: 1 },
		]);
		expect(await wordsFor("well")).toEqual([
			"Guter Platz, Wasser für 2 Häuser.",
			"success.svg",
		]);
	});

	it("speaks of a single house and warns where there is none", async () => {
		show([houseAt(30, 21, 62)]);
		expect((await wordsFor("well"))[0]).toBe("Guter Platz, Wasser für 1 Haus.");
		match.act("closeBuild");
		show([]);
		expect(await wordsFor("well")).toEqual([
			"Guter Platz, aber kein Haus in der Nähe.",
			"warning.svg",
		]);
	});

	it("tells that one green is enough", async () => {
		expect((await wordsFor("green"))[0]).toBe("Guter Platz.");
		match.act("closeBuild");
		show([building({ id: 40, kind: "green", x: 30, y: 60 })]);
		expect((await wordsFor("green"))[0]).toBe(
			"Guter Platz. Eine Festwiese genügt für den Ort.",
		);
	});

	it("says only that the place is good for a dairy", async () => {
		expect((await wordsFor("dairy"))[0]).toBe("Guter Platz.");
	});
});

describe("panels", () => {
	it("name the cheese of a dairy", () => {
		const dairy = building({ kind: "dairy", output: 14, workers: 2 });
		show([dairy]);
		const text = panelOf(dairy);
		expect(text).toContain("14 Käse je Minute");
		expect(text).toContain("bei voller Besetzung 21");
		expect(text).toContain("1 Arbeiter fehlt");
	});

	it("name the dish of fisher and garden as well", () => {
		for (const [kind, dish] of [
			["fisher", "Fisch"],
			["garden", "Gemüse"],
		] as const) {
			const one = building({ kind });
			show([one]);
			expect(panelOf(one)).toContain(`12 ${dish} je Minute`);
		}
	});

	it("tell how many houses a well serves", () => {
		const well = building({ kind: "well", maxWorkers: 0, workers: 0 });
		const say = (served: number, dryHomes: number, houses: number) => {
			const some = Array.from({ length: houses }, (_, i) =>
				building({ id: 60 + i, kind: "house" }),
			);
			show(
				[well, ...some],
				{ dryHomes },
				{ wells: new Map([[well.id, served]]) },
			);
			return panelOf(well);
		};
		expect(say(2, 3, 5)).toContain("2 Häuser versorgt3 Häuser ohne Wasser");
		expect(say(1, 1, 2)).toContain("1 Haus versorgt1 Haus ohne Wasser");
		expect(say(5, 0, 5)).toContain("5 Häuser versorgtalle Häuser haben Wasser");
		expect(say(0, 0, 0)).toContain("0 Häuser versorgtkein Haus in der Nähe");
		expect(say(0, 2, 2)).toContain("0 Häuser versorgtkein Haus in der Nähe");
	});

	it("tell of the feast on a green", () => {
		const green = building({ kind: "green", maxWorkers: 0, workers: 0 });
		const say = (
			feast: Partial<ReturnType<typeof folkState>["feast"]>,
			more: Parameters<typeof folkState>[0] = {},
		) => {
			show([green], { ...more, feast: { ...folkState().feast, ...feast } });
			return panelOf(green);
		};
		const on = say(
			{ effectTicks: 1900, pauseTicks: 1300, cost: 12 },
			{ parts: { ...folkState().parts, feast: 6 } },
		);
		expect(on).toContain("+6 Stimmung");
		expect(on).toContain("wirkt noch 3:10");
		expect(on).toContain("Nächstes Fest in 2:10");
		expect(on).toContain("kostet 12 Nahrung");
		const rising = say(
			{ effectTicks: 2990 },
			{
				parts: { ...folkState().parts, feast: 1 },
				wanted: { ...folkState().parts, feast: 6 },
			},
		);
		expect(rising).toContain("+1 Stimmung");
		expect(rising).toContain("steigt nach dem Fest auf +6");
		expect(say({ missingFood: 18 })).toContain("Kein Festes fehlen 18 Nahrung");
		expect(say({ missingFood: 18 }, { hasFoes: true })).toContain(
			"Kein FestFeinde sind im Land",
		);
	});

	it("tell who lives in a house and whether it has water", () => {
		const house = building({ kind: "house", maxWorkers: 0, workers: 0 });
		const say = (residents: number, hasWater: boolean) => {
			show(
				[house],
				{},
				{ homes: new Map([[house.id, { residents, hasWater }]]) },
			);
			return panelOf(house);
		};
		expect(say(5, true)).toContain("5 von 8 Bewohnern3 Betten sind frei");
		expect(say(7, true)).toContain("1 Bett ist frei");
		expect(say(8, true)).toContain("8 von 8 Bewohnernvoll belegt");
		expect(say(8, true)).toContain("Wasseraus dem Brunnen");
		expect(say(8, false)).toContain("Kein WasserBrunnen fehlt");
	});

	it("show nothing of it while it is being built", () => {
		const well = building({ kind: "well", progress: 0.4, workers: 1 });
		show([well]);
		expect(panelOf(well)).not.toContain("versorgt");
	});
});

it("counts a dairy as food in the introduction", () => {
	const guide = new Guide(createMap());
	const woodcutter = building({ id: 11 });
	const dairy = building({ id: 12, kind: "dairy" });
	guide.update(folkSnapshot({}, { buildings: [...castles, woodcutter] }));
	expect(guide.current).toBe("food");
	guide.update(
		folkSnapshot({}, { buildings: [...castles, woodcutter, dairy] }),
	);
	expect(guide.current).toBe("house");
});
