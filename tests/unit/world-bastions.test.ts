/** Outwalls, hoardings and outworks in the world. Boards: `DeskWard`, `DeskHoardDone`, `DeskFort`. */
import { describe, expect, it } from "vitest";
import { hoardingPlan, litKeeps, turretPlaces } from "../../src/world/bastions";
import { buildingModel } from "../../src/world/building-models";
import { createCrown } from "../../src/world/crown";
import { layerIndex } from "../../src/world/surface-layers";
import {
	WALL,
	type WallModelName,
	wallModel,
} from "../../src/world/wall-models";
import {
	type NodePart,
	shapeWalls,
	type WallNode,
	type WallShape,
} from "../../src/world/wall-shape";
import { WARM_WALLS } from "../../src/world/warm-up";
import { row, wallsOf } from "../support/wall-fakes";

const HOMES = [{ x: 0, y: 40 }];
const node = (x: number, y: number, part: NodePart = "wall"): WallNode => ({
	x,
	y,
	part,
	owner: 0,
	stairs: [],
});
const box = (name: WallModelName) => {
	const { positions } = wallModel(name, true);
	const axis = (at: number) =>
		[...positions].filter((_, i) => i % 3 === at && Number.isFinite(at));
	const [x, y, z] = [axis(0), axis(1), axis(2)] as [
		number[],
		number[],
		number[],
	];
	return {
		x: [Math.min(...x), Math.max(...x)] as const,
		y: [Math.min(...y), Math.max(...y)] as const,
		z: [Math.min(...z), Math.max(...z)] as const,
	};
};

const NEW = [
	"outwall",
	"outwallDamaged",
	"outwallBrittle",
	"outwallJoint",
	"hoarding",
	"hoardingArm",
	"hoardingCorner",
	"hoardingSide",
	"hoardingGate",
	"hoardingTower",
	"turret",
	"mast",
] as const satisfies readonly WallModelName[];

it("makes sound models that are ready before the first one is built", () => {
	for (const name of NEW) {
		expect(WARM_WALLS).toContain(name);
		for (const isFine of [true, false]) {
			const { positions, normals, indices } = wallModel(name, isFine);
			expect(positions.every(Number.isFinite), name).toBe(true);
			expect(normals.every(Number.isFinite), name).toBe(true);
			expect(indices.length, name).toBeGreaterThan(0);
			expect(indices.length / 3, name).toBeLessThan(2500);
		}
	}
});

describe("an outwall", () => {
	it("is low, and nobody finds room on it", () => {
		const { y, x } = box("outwall");
		expect(y[1]).toBeGreaterThan(2);
		expect(y[1]).toBeLessThan(3.2);
		// From edge to edge of its tile.
		expect(x[0]).toBeCloseTo(-2, 1);
		expect(x[1]).toBeCloseTo(2, 1);
		const crown = createCrown({ heightAt: () => 0 });
		const outwall = { ...wallsOf().parts.wall, hasCrown: false };
		const pieces = row({ isOutwall: true });
		crown.setWalls(wallsOf({ pieces, outwall }), HOMES);
		expect(crown.topAt(30.5, 40.5)).toBeNull();
	});

	it("stands for itself and leaves the high wall behind it as it is", () => {
		const high = [node(5, 5), node(6, 5), node(7, 5)];
		const alone = shapeWalls(high, HOMES);
		const low = [5, 6, 7].map((x) => node(x, 6, "outwall"));
		const both = shapeWalls([...high, ...low], HOMES);
		expect(both.slice(0, 3)).toEqual(alone);
		for (const { kind, runs } of both.slice(3)) {
			expect(kind).toBe("run");
			expect(runs).toHaveLength(1);
			expect(runs[0]?.from.y).toBe(6.5);
		}
	});

	it("bends without a pillar and crosses steps askew", () => {
		const bend = [
			node(5, 5, "outwall"),
			node(6, 5, "outwall"),
			node(6, 6, "outwall"),
		];
		const shape = shapeWalls(bend, HOMES)[1] as WallShape;
		expect(shape.kind).toBe("run");
		expect(shape.runs).toHaveLength(1);
		expect(shape.joints).toHaveLength(2);
	});
});

describe("hoardings", () => {
	it("hang outside over the foot of the wall, planked and under shingles", () => {
		const { y, z } = box("hoarding");
		// Over the edge, its floor about at the height of the walk.
		expect(z[1]).toBeGreaterThan(WALL.thickness / 2 + 0.8);
		expect(z[0]).toBeGreaterThan(-0.5);
		expect(y[0]).toBeGreaterThan(2.5);
		expect(y[1]).toBeGreaterThan(WALL.walk + 1.5);
		const { details } = wallModel("hoarding", true);
		const layers = new Set(
			[...details].filter((_, i) => i % 4 === 2).map(Number),
		);
		expect(layers).toContain(layerIndex("planks"));
		expect(layers).toContain(layerIndex("shingle"));
	});

	it("follow straight pieces, corners, gates and towers", () => {
		const names = (nodes: WallNode[], at: number) =>
			hoardingPlan(shapeWalls(nodes, HOMES)[at] as WallShape)
				.map(({ model }) => model)
				.sort();
		const line = [node(5, 5), node(6, 5), node(7, 5)];
		expect(names(line, 1)).toEqual(["hoarding"]);
		expect(names([node(5, 5), node(6, 5, "gate"), node(7, 5)], 1)).toEqual([
			"hoardingGate",
		]);
		expect(names([node(5, 5), node(6, 5, "tower"), node(7, 5)], 1)).toEqual([
			"hoardingTower",
		]);
		const corner = [...line, node(7, 6), node(7, 7)];
		expect(names(corner, 2)).toEqual([
			"hoardingArm",
			"hoardingArm",
			"hoardingCorner",
			"hoardingSide",
			"hoardingSide",
		]);
	});

	it("leave an outwall bare", () => {
		const low = [5, 6, 7].map((x) => node(x, 6, "outwall"));
		for (const shape of shapeWalls(low, HOMES)) {
			expect(hoardingPlan(shape)).toEqual([]);
		}
	});
});

describe("an outwork", () => {
	const block = [
		{ x: 20, y: 30 },
		{ x: 21, y: 30 },
		{ x: 20, y: 31 },
		{ x: 21, y: 31 },
	];

	it("has a turret on each of its four corners", () => {
		const places = turretPlaces(block);
		expect(places).toHaveLength(4);
		const [xs, ys] = [places.map(({ x }) => x), places.map(({ y }) => y)];
		for (const all of [xs, ys]) expect(new Set(all).size).toBe(2);
		for (const { x, y } of places) {
			expect(Math.hypot(x - 21, y - 31)).toBeGreaterThan(0.9);
			expect(Math.max(Math.abs(x - 21), Math.abs(y - 31))).toBeLessThan(1);
		}
	});

	it("looks at the enemy from all sides, whatever stairs lead up", () => {
		const nodes = block.map(({ x, y }) => ({
			...node(x, y),
			stairs: ["north", "west"] as const,
		}));
		for (const { kind, sides, isBlock } of shapeWalls(nodes, HOMES)) {
			expect(kind).toBe("corner");
			expect(isBlock).toBe(true);
			expect(sides.map(({ isOuter }) => isOuter)).toEqual([true, true]);
		}
	});

	it("loses the turret with the piece that bore it", () => {
		expect(turretPlaces(block.slice(1))).toHaveLength(3);
		expect(turretPlaces([])).toEqual([]);
	});
});

describe("a held keep", () => {
	it("has watchfires on the crown of its tower, above the rest of the castle", () => {
		for (const size of [4, 8]) {
			const { lights = [], flags, mesh } = buildingModel("castle", size, 0);
			expect(lights).toHaveLength(2);
			const poles = flags.map(([x]) => x);
			for (const [x, y, z] of lights) {
				// On its front, left and right of the pole on its roof.
				const near = poles.some((pole) => Math.abs(pole - x) < 4);
				expect(near).toBe(true);
				let floor = 0;
				for (let i = 0; i < mesh.positions.length; i += 3) {
					const at = mesh.positions.slice(i, i + 3) as unknown as number[];
					const [px = 0, py = 0, pz = 0] = at;
					if (Math.hypot(px - x, pz - z) < 0.75 && py <= y + 0.1)
						floor = Math.max(floor, py);
				}
				expect(y - floor).toBeLessThan(0.4);
				expect(y).toBeGreaterThan(12);
			}
		}
	});

	it("burns them for the house whose men are inside", () => {
		expect(litKeeps(null)).toEqual(new Set());
		expect(litKeeps([{ owner: 1 }])).toEqual(new Set([1]));
	});
});
