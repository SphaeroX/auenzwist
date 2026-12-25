import { describe, expect, it } from "vitest";
import {
	type BuildingState,
	METERS_PER_TILE,
	type Snapshot,
	TERRAINS,
} from "../../src/sim/protocol";
import { createGround } from "../../src/world/ground";
import type { ModelMesh } from "../../src/world/model-builder";
import { clearPlots, plantNature } from "../../src/world/nature";
import { createRiver } from "../../src/world/river";
import type { Scatter } from "../../src/world/scatter";
import {
	Carter,
	cartRoute,
	isBuiltUp,
	type Loop,
	layOutBoats,
	type Vessel,
} from "../../src/world/scenery";
import {
	bargeModel,
	cartModel,
	fenceModel,
	flowerModel,
	haystackModel,
	millModel,
	oxLegModel,
	oxModel,
	rowboatModel,
	sheepModel,
	waterWheelModel,
} from "../../src/world/scenery-models";
import { layOutWays } from "../../src/world/ways";
import { riverMap, snapshotOf } from "./world-fixtures";
import { buildingAt, wideRiverMap } from "./world-wide-river";

const CASTLE = 8;
const map = wideRiverMap();
const ground = createGround(map, CASTLE);
const river = createRiver(ground);
const ways = layOutWays(ground, CASTLE);
const castles = map.castles.map(({ x, y }, i) =>
	buildingAt("castle", x, y, i + 1, i),
);
const sizeOf = ({ kind }: BuildingState) => (kind === "castle" ? CASTLE : 2);
const boats = layOutBoats(ground, river);

/** Points all over the deck of a vessel, in tiles. */
function deck(vessel: Vessel): [number, number][] {
	const points: [number, number][] = [];
	for (let a = -1; a <= 1; a += 0.25) {
		for (let c = -1; c <= 1; c += 0.5) {
			const along = a * vessel.halfLength;
			const across = c * vessel.halfWidth;
			points.push([
				vessel.x + vessel.sin * along + vessel.cos * across,
				vessel.y + vessel.cos * along - vessel.sin * across,
			]);
		}
	}
	return points;
}

function pointsOf(loop: Loop): { x: number; y: number }[] {
	const points = [];
	for (let at = 0; at < loop.length; at += 0.2) points.push(loop.at(at));
	return points;
}

const isNear = (
	x: number,
	y: number,
	kinds: readonly string[],
	reach: number,
) =>
	[-reach, 0, reach].some((dy) =>
		[-reach, 0, reach].some((dx) =>
			kinds.includes(ground.terrainAt(x + dx, y + dy)),
		),
	);

describe("vessels on the river", () => {
	const moored = [boats.mill, boats.barge, ...boats.rowboats].filter(
		(vessel) => vessel !== null,
	);

	it("are a mill, a barge and one or two rowing boats", () => {
		expect(boats.mill).not.toBeNull();
		expect(boats.barge).not.toBeNull();
		expect(boats.rowboats.length).toBeGreaterThan(0);
		expect(boats.rowboats.length + (boats.course ? 1 : 0)).toBeLessThan(3);
	});

	it("float in water, away from land, fords and bridges", () => {
		for (const vessel of moored) {
			for (const [x, y] of deck(vessel)) {
				expect(ground.terrainAt(x, y)).toBe("water");
				expect(ground.bedAt(x, y)).toBeLessThan(-0.3);
				expect(isNear(x, y, ["ford", "bridge"], 2)).toBe(false);
			}
		}
		if (!boats.course) throw new Error("nobody rows");
		for (const { x, y } of pointsOf(boats.course)) {
			expect(ground.terrainAt(x, y)).toBe("water");
			expect(ground.bedAt(x, y)).toBeLessThan(-0.3);
			expect(isNear(x, y, ["ford", "bridge"], 2)).toBe(false);
		}
	});

	it("keep clear of each other", () => {
		for (const [i, a] of moored.entries()) {
			for (const b of moored.slice(i + 1)) {
				expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(
					a.halfLength + b.halfLength,
				);
			}
			for (const { x, y } of boats.course ? pointsOf(boats.course) : []) {
				expect(Math.hypot(a.x - x, a.y - y)).toBeGreaterThan(
					a.halfLength + 0.5,
				);
			}
		}
	});

	it("stay away where the river is too narrow", () => {
		const narrow = createGround(riverMap(48));
		const { mill } = layOutBoats(narrow, createRiver(narrow));
		expect(mill).toBeNull();
	});

	it("leave when somebody builds beside them", () => {
		const { mill } = boats;
		if (!mill) throw new Error("no mill");
		const beside = buildingAt(
			"fisher",
			Math.floor(mill.x) - 2,
			Math.floor(mill.y),
		);
		expect(isBuiltUp(mill, castles, sizeOf)).toBe(false);
		expect(isBuiltUp(mill, [...castles, beside], sizeOf)).toBe(true);
	});
});

describe("carts", () => {
	const loop = cartRoute(ground, ways, castles, sizeOf, 0);

	const clearance = (route: Loop, building: BuildingState): number => {
		const size = sizeOf(building);
		return Math.min(
			...pointsOf(route).map(({ x, y }) =>
				Math.hypot(
					Math.max(building.x - x, 0, x - building.x - size),
					Math.max(building.y - y, 0, y - building.y - size),
				),
			),
		);
	};

	it("go to and fro on the ways over dry land", () => {
		if (!loop) throw new Error("no way for a cart");
		expect(loop.length).toBeGreaterThan(14);
		for (const { x, y } of pointsOf(loop)) {
			expect(ground.terrainAt(x, y)).toBe("grass");
			const away = Math.min(
				...ways.flat().map((point) => Math.hypot(point.x - x, point.y - y)),
			);
			expect(away).toBeLessThan(1.6);
		}
		for (const castle of castles) {
			expect(clearance(loop, castle)).toBeGreaterThan(1);
		}
	});

	it("turn without a jump", () => {
		if (!loop) throw new Error("no way for a cart");
		let before = loop.at(0);
		for (let at = 0.1; at <= loop.length + 0.1; at += 0.1) {
			const here = loop.at(at);
			expect(Math.hypot(here.x - before.x, here.y - before.y)).toBeLessThan(
				0.15,
			);
			before = here;
		}
	});

	it("never go through a building or a site", () => {
		if (!loop) throw new Error("no way for a cart");
		const half = loop.at(loop.length / 4);
		const site = buildingAt("house", Math.floor(half.x), Math.floor(half.y), 9);
		site.progress = 0.1;
		const other = cartRoute(ground, ways, [...castles, site], sizeOf, 0);
		if (other) expect(clearance(other, site)).toBeGreaterThan(0.45);
		expect(clearance(loop, site)).toBe(0);
	});

	it("are gone while squads are near and come back later", () => {
		if (!loop) throw new Error("no way for a cart");
		const carter = new Carter(loop);
		const nobody = snapshotOf(1, []);
		const run = (snapshot: Snapshot, seconds: number) => {
			carter.watch(snapshot);
			for (let t = 0; t < seconds; t += 0.05) carter.advance(0.05, false);
		};
		run(nobody, 5);
		expect(carter.shown).toBe(1);
		const { x, y } = carter.place();
		run(snapshotOf(2, [{ id: 1, x: x + 1, y, squad: 4 }]), 2);
		expect(carter.shown).toBe(0);
		run(nobody, 20);
		expect(carter.shown).toBe(1);
	});

	it("let people pass who cross the way", () => {
		if (!loop) throw new Error("no way for a cart");
		const carter = new Carter(loop);
		carter.watch(snapshotOf(1, []));
		for (let i = 0; i < 100; i++) carter.advance(0.05, true);
		const ahead = loop.at(carter.at + 0.9);
		carter.watch(snapshotOf(2, [{ id: 1, ...ahead, troop: -1, squad: -1 }]));
		for (let i = 0; i < 40; i++) carter.advance(0.05, true);
		const stands = carter.at;
		for (let i = 0; i < 40; i++) carter.advance(0.05, true);
		expect(carter.at).toBe(stands);
		expect(carter.shown).toBe(1);
		carter.watch(snapshotOf(3, []));
		for (let i = 0; i < 40; i++) carter.advance(0.05, true);
		expect(carter.at).toBeGreaterThan(stands);
	});

	it("do not drive for players who want less motion, but still make room", () => {
		if (!loop) throw new Error("no way for a cart");
		const carter = new Carter(loop);
		carter.start(0.3);
		const { at } = carter;
		carter.watch(snapshotOf(1, []));
		for (let i = 0; i < 40; i++) carter.advance(0.05, true, true);
		expect(carter.at).toBe(at);
		expect(carter.shown).toBe(1);
		const { x, y } = carter.place();
		carter.watch(snapshotOf(2, [{ id: 1, x, y }]));
		for (let i = 0; i < 40; i++) carter.advance(0.05, true, true);
		expect(carter.shown).toBe(0);
	});

	it("leave at once when their place is built over", () => {
		if (!loop) throw new Error("no way for a cart");
		const carter = new Carter(null);
		carter.reroute(loop);
		carter.start(0.3);
		carter.reroute(loop);
		expect(carter.shown).toBe(1);
		const { x, y } = carter.place();
		const site = buildingAt("house", Math.floor(x), Math.floor(y), 9);
		const other = cartRoute(ground, ways, [...castles, site], sizeOf, 0);
		carter.reroute(other);
		expect(carter.shown).toBe(0);
	});

	it("stand still while time stands still", () => {
		if (!loop) throw new Error("no way for a cart");
		const carter = new Carter(loop);
		const { at } = carter;
		for (let i = 0; i < 40; i++) carter.advance(0, true);
		expect(carter.at).toBe(at);
	});
});

describe("life on the meadows", () => {
	const nature = plantNature(ground, CASTLE);
	const added = {
		flowers: nature.flowers,
		haystacks: nature.haystacks,
		sheep: nature.sheep,
		fences: nature.fences,
	};
	const places = (scatter: Scatter) =>
		scatter.x.map((x, i) => ({
			x: x / METERS_PER_TILE,
			y: (scatter.z[i] as number) / METERS_PER_TILE,
		}));

	it("is there, but sparse", () => {
		expect(nature.sheep.count).toBeGreaterThanOrEqual(10);
		expect(nature.sheep.count).toBeLessThanOrEqual(30);
		expect(nature.haystacks.count).toBeGreaterThanOrEqual(4);
		expect(nature.haystacks.count).toBeLessThanOrEqual(20);
		expect(nature.fences.count).toBeGreaterThan(10);
		expect(nature.fences.count).toBeLessThanOrEqual(60);
		expect(nature.flowers.count).toBeGreaterThan(60);
		expect(nature.flowers.count).toBeLessThanOrEqual(400);
	});

	it("stands on open meadow, off the ways and off the castles", () => {
		for (const [name, scatter] of Object.entries(added)) {
			for (const { x, y } of places(scatter)) {
				expect(ground.terrainAt(x, y), name).toBe("grass");
				for (const castle of map.castles) {
					const inside =
						x > castle.x - 1 &&
						x < castle.x + CASTLE + 1 &&
						y > castle.y - 1 &&
						y < castle.y + CASTLE + 1;
					expect(inside, name).toBe(false);
				}
				if (name === "flowers") continue;
				const away = Math.min(
					...ways.flat().map((way) => Math.hypot(way.x - x, way.y - y)),
				);
				expect(away, name).toBeGreaterThan(1);
			}
		}
	});

	it("makes room for buildings", () => {
		for (const [name, scatter] of Object.entries(added)) {
			const [first] = places(scatter);
			if (!first) throw new Error(`no ${name}`);
			const house = buildingAt(
				"house",
				Math.floor(first.x),
				Math.floor(first.y),
			);
			clearPlots(nature, [house], sizeOf);
			expect(scatter.hidden[0], name).toBe(1);
			clearPlots(nature, [], sizeOf);
			expect(scatter.hidden[0], name).toBe(0);
		}
	});

	it("leaves the ways open where they lead through woods", () => {
		const wooded = wideRiverMap();
		const forest = TERRAINS.indexOf("forest");
		wooded.terrain.forEach((kind, i) => {
			if (kind === 0) wooded.terrain[i] = forest;
		});
		const land = createGround(wooded, CASTLE);
		const trodden = layOutWays(land, CASTLE).flat();
		const { conifers, broadleaves, bushes } = plantNature(land, CASTLE);
		expect(conifers.count + broadleaves.count).toBeGreaterThan(500);
		for (const scatter of [conifers, broadleaves, bushes]) {
			for (const { x, y } of places(scatter)) {
				const away = Math.min(
					...trodden.map((way) => Math.hypot(way.x - x, way.y - y)),
				);
				expect(away).toBeGreaterThan(0.5);
			}
		}
	});
});

describe("cost of the scenery", () => {
	const triangles = ({ indices }: ModelMesh) => indices.length / 3;
	const nature = plantNature(ground, CASTLE);

	it("stays within a fixed budget on weak graphics", () => {
		// All of it at once in the picture; flowers are left out on "low".
		const sum =
			triangles(millModel()) +
			triangles(waterWheelModel()) +
			triangles(bargeModel()) +
			3 * triangles(rowboatModel()) +
			triangles(cartModel()) +
			triangles(oxModel()) +
			4 * triangles(oxLegModel()) +
			nature.sheep.count * triangles(sheepModel()) +
			nature.haystacks.count * triangles(haystackModel()) +
			nature.fences.count * triangles(fenceModel());
		expect(sum).toBeLessThan(16_000);
		expect(triangles(flowerModel())).toBeLessThan(40);
	});

	it("draws small things only from near", () => {
		expect(nature.flowers.visibleTo).toBeLessThan(200);
		expect(nature.sheep.visibleTo).toBeLessThan(400);
	});
});
