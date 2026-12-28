import { describe, expect, it } from "vitest";
import type { WallPart } from "../../src/sim/protocol";
import { createCrown } from "../../src/world/crown";
import { FigureTracker } from "../../src/world/figure-tracker";
import { groundOf } from "../../src/world/ground";
import { clearPlots, plantNature } from "../../src/world/nature";
import {
	WALL_MODELS,
	type WallModelName,
	wallModel,
} from "../../src/world/wall-models";
import {
	builtStairs,
	type Run,
	shapeWalls,
	type WallNode,
	type WallShape,
} from "../../src/world/wall-shape";
import { WARM_WALLS } from "../../src/world/warm-up";
import { piece, row, wallsOf } from "../support/wall-fakes";
import { riverMap, snapshotOf } from "./world-fixtures";

const HOMES = [{ x: 0, y: 40 }];
const node = (
	x: number,
	y: number,
	part: WallPart = "wall",
	stairs: WallNode["stairs"] = [],
): WallNode => ({ x, y, part, owner: 0, stairs });
const key = ({ x, y }: { x: number; y: number }) => `${x} ${y}`;
/** Points to the outside of a run. */
const outside = ({ from, to }: Run) => {
	const [dx, dy] = [to.x - from.x, to.y - from.y];
	const length = Math.hypot(dx, dy);
	// Without a negative zero.
	return { x: -dy / length + 0, y: dx / length + 0 };
};

describe("the course of walls", () => {
	it("runs from edge to edge of each tile without a gap", () => {
		const shapes = shapeWalls([node(5, 5), node(6, 5), node(7, 5)], HOMES);
		const ends = shapes.flatMap(({ runs }) =>
			runs.map(({ from, to }) => [key(from), key(to)].sort()),
		);
		expect(ends).toEqual([
			["5 5.5", "6 5.5"],
			["6 5.5", "7 5.5"],
			["7 5.5", "8 5.5"],
		]);
	});

	it("turns its battlements away from the own castle", () => {
		const shapes = shapeWalls([node(9, 38), node(9, 39), node(9, 40)], HOMES);
		for (const { runs } of shapes) {
			expect(outside(runs[0] as Run)).toEqual({ x: 1, y: 0 });
		}
	});

	it("turns them away from the stairs, if there are some", () => {
		const nodes = [node(9, 38), node(9, 39, "wall", ["east"]), node(9, 40)];
		for (const { runs } of shapeWalls(nodes, HOMES)) {
			expect(outside(runs[0] as Run)).toEqual({ x: -1, y: 0 });
		}
	});

	it("trusts stairs, not a gate that men climb from both sides", () => {
		const nodes = [
			node(9, 38, "gate", ["west", "east"]),
			node(9, 39, "wall", ["east", "south"]),
			node(9, 40),
		];
		for (const { runs } of shapeWalls(nodes, HOMES)) {
			expect(outside(runs[0] as Run)).toEqual({ x: -1, y: 0 });
		}
		// Seen from the east the first side of the gate would be the right one by chance.
		const mirrored = nodes.map((one, i) =>
			i === 1 ? { ...one, stairs: ["west"] as const } : one,
		);
		for (const { runs } of shapeWalls(mirrored, HOMES)) {
			expect(outside(runs[0] as Run)).toEqual({ x: 1, y: 0 });
		}
	});

	it("lets a palisade end in a stone wall without changing the wall", () => {
		const nodes = [
			node(5, 5),
			node(6, 5),
			node(7, 5),
			node(6, 6, "palisade"),
			node(6, 7, "palisade"),
		];
		const shapes = shapeWalls(nodes, HOMES);
		expect(shapes.slice(0, 3).map(({ kind }) => kind)).toEqual([
			"run",
			"run",
			"run",
		]);
		const [{ from, to }] = (shapes[3] as WallShape).runs as [Run];
		// The wall is 2.8 m thick: 0.35 tiles from its middle to its face.
		expect(Math.min(from.y, to.y)).toBeLessThan(5.5 + 0.35);
		expect(Math.max(from.y, to.y)).toBe(7);
	});

	it("builds no stairs into the rubble beside a breach", () => {
		const beside = node(9, 38, "wall", ["south", "east"]);
		expect(builtStairs(beside, [{ x: 9, y: 39 }])).toEqual(["east"]);
		expect(builtStairs(beside, [{ x: 12, y: 39 }])).toEqual(["south", "east"]);
	});

	it("keeps its outside around a whole ring", () => {
		const ring: WallNode[] = [];
		for (let i = 0; i < 6; i++) {
			ring.push(node(10 + i, 10), node(16, 10 + i));
			ring.push(node(16 - i, 16), node(10, 16 - i));
		}
		const shapes = shapeWalls(ring, HOMES);
		expect(shapes).toHaveLength(24);
		for (const { runs, kind } of shapes) {
			if (kind === "corner") continue;
			const [{ from, to }] = runs as [Run];
			const out = outside({ from, to });
			const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
			// The house lies outside of this ring, but a ring protects what is in it.
			const away = (middle.x - 13.5) * out.x + (middle.y - 13.5) * out.y;
			expect(away).toBeGreaterThan(0);
		}
	});

	it("sets a pillar with two short arms into a corner", () => {
		const nodes = [node(5, 5), node(6, 5), node(7, 5), node(7, 6), node(7, 7)];
		const corner = shapeWalls(nodes, HOMES)[2];
		expect(corner?.kind).toBe("corner");
		expect(corner?.runs).toHaveLength(2);
		expect(corner?.sides.map(({ isOuter }) => isOuter)).toEqual([true, true]);
	});

	it("leads diagonally over steps in one straight line", () => {
		const nodes = [
			node(5, 5),
			node(6, 5),
			node(6, 6),
			node(7, 6),
			node(7, 7),
			node(8, 7),
		];
		const steps = shapeWalls(nodes, HOMES).slice(1, 5);
		expect(steps.map(({ kind }) => kind)).toEqual(Array(4).fill("run"));
		for (const { runs } of steps) {
			const [{ from, to }] = runs as [Run];
			expect(from.x - from.y).toBeCloseTo(0.5);
			expect(to.x - to.y).toBeCloseTo(0.5);
		}
	});

	it("fills the bend where a diagonal meets a straight piece", () => {
		const nodes = [node(5, 5), node(6, 5), node(6, 6), node(7, 6)];
		const joints = shapeWalls(nodes, HOMES).flatMap(({ joints }) => joints);
		expect(joints.map(key).sort()).toEqual(["6 5.5", "7 6.5"]);
	});

	it("lets palisades cut each corner", () => {
		const nodes = [node(5, 5), node(6, 5), node(6, 6)].map((at) => ({
			...at,
			part: "palisade" as const,
		}));
		expect(shapeWalls(nodes, HOMES)[1]?.kind).toBe("run");
	});
});

describe("models of walls", () => {
	const triangles = (name: WallModelName, isFine: boolean) =>
		wallModel(name, isFine).indices.length / 3;

	it("cost weak graphics little", () => {
		for (const name of ["wall", "wallSlit", "palisade", "arm"] as const) {
			expect(triangles(name, false), name).toBeLessThanOrEqual(96);
		}
	});

	it.each(WALL_MODELS)("%s is sound", (name) => {
		for (const isFine of [false, true]) {
			const { positions, normals } = wallModel(name, isFine);
			expect(positions.length).toBeGreaterThan(0);
			expect(positions.every(Number.isFinite)).toBe(true);
			expect(normals.every(Number.isFinite)).toBe(true);
		}
		expect(triangles(name, true)).toBeLessThan(1800);
	});

	it.each([
		"wall",
		"wallDamaged",
		"wallBrittle",
		"palisade",
		"palisadeDamaged",
		"palisadeBrittle",
		"gateShut",
		"tower",
	] as const)("%s reaches deep enough for slopes", (name) => {
		const { positions } = wallModel(name, false);
		const low = Math.min(...positions.filter((_, i) => i % 3 === 1));
		expect(low).toBeLessThan(-0.9);
	});

	it("lose their crown stage by stage", () => {
		const top = (name: WallModelName) => {
			const { positions } = wallModel(name, false);
			// In the middle of the piece.
			let high = 0;
			for (let i = 0; i < positions.length; i += 3) {
				if (Math.abs(positions[i] as number) > 0.7) continue;
				high = Math.max(high, positions[i + 1] as number);
			}
			return high;
		};
		expect(top("wall")).toBeGreaterThan(top("wallBrittle") + 1);
		expect(top("heap")).toBeLessThan(1.8);
	});
});

describe("men on the crown", () => {
	const flat = { heightAt: () => 2 };
	const setup = (parts = wallsOf()) => {
		const crown = createCrown(flat);
		const figures = new FigureTracker();
		const show = (x: number, y: number, now: number) => {
			figures.update(snapshotOf(now / 100, [{ id: 7, x, y }]), now);
			figures.advance(now + 100);
		};
		crown.setWalls(parts, HOMES);
		return { crown, figures, show };
	};

	it("climb and stand at the height of the walk", () => {
		const walls = wallsOf({ pieces: row(), menOnTop: new Set([7]) });
		const { crown, figures, show } = setup(walls);
		show(32.5, 40.5, 0);
		crown.update(0, figures);
		crown.update(0.3, figures);
		const early = crown.lift[0] as number;
		expect(early).toBeGreaterThan(0);
		expect(early).toBeLessThan(5);
		for (let i = 0; i < 40; i++) crown.update(0.1, figures);
		expect(crown.lift[0]).toBeCloseTo(5, 1);
	});

	it("stand 8 m high on a tower", () => {
		const pieces = row().map((at, i) =>
			i === 2 ? { ...at, part: "tower" as const } : at,
		);
		const walls = wallsOf({ pieces, menOnTop: new Set([7]) });
		const { crown, figures, show } = setup(walls);
		show(32.5, 40.5, 0);
		for (let i = 0; i < 50; i++) crown.update(0.1, figures);
		expect(crown.lift[0]).toBeCloseTo(8, 1);
	});

	it("fall fast when the piece breaks under them", () => {
		const walls = wallsOf({ pieces: row(), menOnTop: new Set([7]) });
		const { crown, figures, show } = setup(walls);
		show(32.5, 40.5, 0);
		for (let i = 0; i < 50; i++) crown.update(0.1, figures);
		const pieces = row().filter((_, i) => i !== 2);
		crown.setWalls(wallsOf({ pieces, rubble: [{ x: 32, y: 40 }] }), HOMES);
		for (let i = 0; i < 11; i++) crown.update(0.1, figures);
		expect(crown.lift[0]).toBe(0);
	});

	it("stand at the ground without walls", () => {
		const { crown, figures, show } = setup();
		show(32.5, 40.5, 0);
		crown.update(0.1, figures);
		expect(crown.lift[0]).toBe(0);
		expect(crown.shiftX[0]).toBe(0);
	});

	it("move onto the walk where the wall cuts the tile diagonally", () => {
		const steps = [
			[30, 40],
			[31, 40],
			[31, 41],
			[32, 41],
			[32, 42],
		].map(([x, y], i) =>
			piece({ id: 200 + i, x: x as number, y: y as number }),
		);
		const walls = wallsOf({ pieces: steps, menOnTop: new Set([7]) });
		const { crown, figures, show } = setup(walls);
		show(31.75, 40.3, 0);
		for (let i = 0; i < 50; i++) crown.update(0.1, figures);
		const x = 31.75 + (crown.shiftX[0] as number);
		const y = 40.3 + (crown.shiftY[0] as number);
		// The middle line runs through (31, 40.5) and (31.5, 41).
		const aside = Math.abs(x - y + 9.5) / Math.SQRT2;
		expect(aside * 4).toBeLessThan(1.1);
	});
});

describe("the land under walls", () => {
	it("bears no plants, and has them again without walls", () => {
		const nature = plantNature(groundOf(riverMap(48), 5), 5);
		const walls = Array.from({ length: 48 }, (_, x) => ({ x, y: 12 }));
		const standing = () =>
			Object.values(nature).reduce((sum: number, scatter) => {
				for (let i = 0; i < scatter.count; i++) {
					const x = Math.floor((scatter.x[i] as number) / 4);
					const y = Math.floor((scatter.z[i] as number) / 4);
					const isOnWall = y === 12 && x >= 0 && x < 48;
					if (isOnWall && !scatter.hidden[i]) sum += 1;
				}
				return sum;
			}, 0);
		expect(standing()).toBeGreaterThan(0);
		clearPlots(nature, [], undefined, walls);
		expect(standing()).toBe(0);
		clearPlots(nature, []);
		expect(standing()).toBeGreaterThan(0);
	});
});

describe("loading", () => {
	it("draws every model of the walls once before the match", () => {
		expect([...WARM_WALLS].sort()).toEqual([...WALL_MODELS].sort());
	});
});
