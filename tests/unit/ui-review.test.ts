import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
	MAX_SLOPE_PER_TILE_METERS,
	TICKS_PER_SECOND,
	WALLS_WEAR_FROM_TICK,
} from "../../src/sim/protocol";
import { Guide } from "../../src/ui/guide";
import { Match } from "../../src/ui/match";
import { mergeSteps } from "../../src/ui/reinforce";
import { steepTiles } from "../../src/ui/site";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
	squad,
} from "../support/state";

describe("merging several squads", () => {
	it("never fills up a squad that has just gone over to another", () => {
		const line = [
			squad({ id: 1, figures: 7, x: 0 }),
			squad({ id: 2, figures: 5, x: 5 }),
			squad({ id: 3, figures: 3, x: 10 }),
		];
		expect(mergeSteps(line)).toEqual([{ a: 1, b: 2 }]);
	});
});

describe("introduction after the last step", () => {
	const map = createMap();
	const all = snapshot({
		buildings: [
			...castles,
			...(["woodcutter", "fisher", "house", "barracks"] as const).map(
				(kind, i) => building({ id: 20 + i, kind }),
			),
		],
	});
	const army = (count: number) => ({
		...all,
		squads: Array.from({ length: count }, (_, id) => squad({ id })),
	});

	it("counts steps only while it shows one", () => {
		const guide = new Guide(map);
		expect(guide.isAdvice).toBe(false);
		guide.update(army(2));
		expect([guide.topic, guide.isAdvice]).toEqual(["army", true]);
		guide.update(army(5));
		expect([guide.topic, guide.isAdvice]).toEqual(["enemy", false]);
	});
});

describe("wear of the walls", () => {
	let sim: FakeSim;
	let match: Match;
	beforeEach(() => {
		sim = new FakeSim();
		match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions,
			guide: false,
			now: () => 0,
		});
	});

	it("is told once, when it begins", () => {
		sim.send(snapshot({ tick: WALLS_WEAR_FROM_TICK - 1 }));
		expect(match.news.current(0)).toBeNull();
		sim.send(snapshot({ tick: WALLS_WEAR_FROM_TICK }));
		expect(match.news.current(0)?.text).toContain("Mauern");
		expect(match.news.current(0)?.tone).toBe("warning");
		match.news.close();
		sim.send(snapshot({ tick: WALLS_WEAR_FROM_TICK + 1 }));
		expect(match.news.current(0)).toBeNull();
	});
});

describe("numbers that the page repeats", () => {
	it("match those of the simulation", () => {
		const rust = readFileSync("crates/sim/src/data.rs", "utf8");
		const [, minutes] = /WEAR_FROM: i32 = (\d+) \* MINUTE;/.exec(rust) ?? [];
		expect(WALLS_WEAR_FROM_TICK).toBe(Number(minutes) * 60 * TICKS_PER_SECOND);
		const [, slope] = /MAX_SLOPE_PER_TILE: i32 = (\d+);/.exec(rust) ?? [];
		expect(MAX_SLOPE_PER_TILE_METERS * 100).toBeCloseTo(Number(slope), 6);
	});
});

describe("steep ground", () => {
	const map = createMap();
	const corner = (x: number, y: number) => y * (map.width + 1) + x;

	it("leaves level and gently rising ground alone", () => {
		expect(steepTiles(map, 2, 20, 20)).toBeNull();
		const gentle = { ...map, heights: map.heights.slice() };
		gentle.heights[corner(20, 20)] = 1 + 2 * 0.54;
		expect(steepTiles(gentle, 2, 20, 20)).toBeNull();
	});

	it("marks the tiles that fall off most", () => {
		const cliff = { ...map, heights: map.heights.slice() };
		cliff.heights[corner(20, 20)] = 3;
		expect(steepTiles(cliff, 2, 20, 20)).toEqual([true, false, false, false]);
	});

	it("is shown around the plot as soon as a building is chosen", async () => {
		const sim = new FakeSim();
		const world = new FakeWorld();
		const hill = { ...map, heights: map.heights.slice() };
		const match = new Match({
			sim,
			world,
			map: hill,
			definitions,
			guide: false,
			now: () => 0,
		});
		sim.send(snapshot());
		const { x, y } = world.camera();
		hill.heights[corner(Math.round(x) + 5, Math.round(y))] = 6;
		match.chooseBuilding("woodcutter");
		const steep = world.preview?.steep ?? [];
		expect(steep.length).toBeGreaterThan(0);
		for (const tile of steep) {
			expect(Math.abs(tile.x - x - 5)).toBeLessThanOrEqual(3);
			expect(Math.abs(tile.y - y)).toBeLessThanOrEqual(3);
		}
	});
});
