/** Gear of a siege in the picture: models, movements, men at the grips, picking. */
import { describe, expect, it } from "vitest";
import { ACTIVITIES } from "../../src/sim/protocol";
import { CameraRig } from "../../src/world/camera-rig";
import { createCrown } from "../../src/world/crown";
import { FigureTracker } from "../../src/world/figure-tracker";
import { pickAt } from "../../src/world/picking";
import { SIEGE_MODELS, siegeModel } from "../../src/world/siege-models";
import {
	clockOf,
	faceOf,
	footOf,
	ladderTilt,
	ramSwing,
	SLING,
	shadowOf,
	slingArm,
	stationsOf,
	stoneAt,
} from "../../src/world/siege-motion";
import { SPRITES } from "../../src/world/sprite-atlas";
import { WALL_MODELS, wallModel } from "../../src/world/wall-models";
import { WARM_SIEGE, WARM_WALLS } from "../../src/world/warm-up";
import { device, siegeOf } from "../support/siege-fakes";
import { piece, row, wallsOf } from "../support/wall-fakes";
import { snapshotOf } from "./world-fixtures";

const HOMES = [{ x: 32, y: 60 }];
const flat = { heightAt: () => 0 };
const heights = (positions: Float32Array) =>
	[...positions].filter((_, i) => i % 3 === 1);

describe("the models of a siege", () => {
	it("are sound and light, near and far", () => {
		for (const name of SIEGE_MODELS) {
			const [fine, plain] = [siegeModel(name, true), siegeModel(name, false)];
			for (const { positions, normals, indices } of [fine, plain]) {
				expect(indices.length, name).toBeGreaterThan(0);
				expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
				expect([...positions, ...normals].every(Number.isFinite)).toBe(true);
			}
			expect(plain.indices.length).toBeLessThanOrEqual(fine.indices.length);
			expect(fine.indices.length / 3, name).toBeLessThan(2600);
		}
	});

	it("are drawn once while loading, the postern too", () => {
		expect([...WARM_SIEGE].sort()).toEqual([...SIEGE_MODELS].sort());
		expect(WALL_MODELS).toContain("posternShut");
		expect(WALL_MODELS).toContain("posternOpen");
		expect(WARM_WALLS).toEqual(WALL_MODELS);
	});

	it("carry a pole for the flag on a tower", () => {
		const top = Math.max(...heights(wallModel("tower", true).positions));
		expect(top).toBeGreaterThan(12);
	});
});

describe("the movements of gear", () => {
	it("swings the ram back and lets it hit when the stroke is full", () => {
		const swings = Array.from({ length: 101 }, (_, i) => ramSwing(i / 100));
		expect(Math.min(...swings)).toBeLessThan(-0.5);
		expect(swings.at(-1)).toBeGreaterThan(0.5);
		expect(Math.max(...swings)).toBe(swings.at(-1));
		// A blow follows the other without a jump.
		expect(swings[0]).toBeCloseTo(swings.at(-1) as number, 1);
	});

	it("throws the arm up at once and winds it down slowly", () => {
		expect(slingArm(0, true)).toBeCloseTo(SLING.loaded, 1);
		expect(slingArm(6, true)).toBeLessThan(0.1);
		expect(slingArm(200, true)).toBeCloseTo(SLING.loaded, 2);
		expect(slingArm(90, true)).toBeGreaterThan(0.2);
		expect(slingArm(90, true)).toBeLessThan(SLING.loaded);
		// A new one has not thrown yet.
		expect(slingArm(0, false)).toBeLessThan(0.1);
	});

	it("leads a stone in a high arc from the sling to its goal", () => {
		const stone = {
			id: 1,
			owner: 0,
			from: { x: 10, y: 10 },
			to: { x: 20, y: 10 },
			startTick: 100,
			landTick: 128,
		};
		expect(stoneAt(stone, 100, 7, 3)).toMatchObject({ x: 10, y: 10, up: 7 });
		expect(stoneAt(stone, 128, 7, 3)).toMatchObject({ x: 20, y: 10, up: 3 });
		const middle = stoneAt(stone, 114, 7, 3);
		expect(middle.x).toBeCloseTo(15);
		// Half a second of free fall for each second of flight: g t²/8.
		expect(middle.up).toBeCloseTo(5 + (9.81 * 2.8 ** 2) / 8, 1);
	});

	it("leans a ladder at the wall and tips it away while men push", () => {
		const lying = ladderTilt({ raised: 0, pushed: 0 });
		const leaning = ladderTilt({ raised: 1, pushed: 0 });
		expect(lying).toBeCloseTo(-Math.PI / 2);
		expect(leaning).toBeGreaterThan(0.2);
		const pushed = ladderTilt({ raised: 1, pushed: 1 });
		expect(pushed).toBeLessThan(leaning);
		expect(pushed).toBeGreaterThan(-0.3);
	});

	it("writes the time that is left like the panels do", () => {
		expect(clockOf(139)).toEqual(["0", ":", "1", "4"]);
		expect(clockOf(1)).toEqual(["0", ":", "0", "1"]);
		for (const sign of new Set("0123456789:")) {
			expect(SPRITES).toHaveProperty(sign === ":" ? "colon" : `digit${sign}`);
		}
	});
});

describe("men at the gear", () => {
	const men = Array.from({ length: 10 }, (_, i) => ({
		id: 40 + i,
		x: 32 + i * 0.2,
		y: 46.5,
		squad: 60,
	}));

	it("gives eight of them a grip each, the others stay where they are", () => {
		const places = stationsOf("ram", "work", men);
		expect(places.size).toBe(8);
		const spots = [...places.values()].map(({ x, z }) => `${x} ${z}`);
		expect(new Set(spots).size).toBe(8);
		// Beside the log, never in it.
		for (const { x } of places.values()) {
			expect(Math.abs(x)).toBeGreaterThan(0.4);
		}
	});

	it("moves them there and shows them at work", () => {
		const figures = new FigureTracker();
		figures.update(snapshotOf(1, men), 0);
		figures.advance(1000);
		const crown = createCrown(flat);
		crown.stations = new Map([
			[40, { x: 33, y: 47, yaw: 1, activity: ACTIVITIES.indexOf("work") }],
		]);
		for (let i = 0; i < 40; i++) crown.update(0.1, figures);
		const slot = [...figures.id].indexOf(40);
		expect((figures.x[slot] ?? 0) + (crown.shiftX[slot] ?? 0)).toBeCloseTo(33);
		expect((figures.y[slot] ?? 0) + (crown.shiftY[slot] ?? 0)).toBeCloseTo(47);
		crown.stations = new Map();
		for (let i = 0; i < 40; i++) crown.update(0.1, figures);
		expect(crown.shiftX[slot]).toBeCloseTo(0);
	});

	it("lets men climb along a ladder instead of through the wall", () => {
		const figures = new FigureTracker();
		const man = { id: 9, owner: 1, x: 32.5, y: 40.5, squad: 7 };
		figures.update(snapshotOf(1, [man]), 0);
		figures.advance(1000);
		const crown = createCrown(flat);
		crown.setWalls(wallsOf({ pieces: row(), menOnTop: new Set([9]) }), HOMES);
		crown.ladders = [{ x: 32.5, y: 39.5, side: "north", owner: 1 }];
		const slot = [...figures.id].indexOf(9);
		for (let i = 0; i < 12; i++) crown.update(0.1, figures);
		const lift = crown.lift[slot] ?? 0;
		expect(lift).toBeGreaterThan(1);
		expect(lift).toBeLessThan(3.5);
		// Still outside: the wall begins 0.35 tiles north of its middle.
		expect(40.5 + (crown.shiftY[slot] ?? 0)).toBeLessThan(40.15);
		expect(crown.climbs(9)).toBe(true);
		for (let i = 0; i < 40; i++) crown.update(0.1, figures);
		expect(crown.lift[slot]).toBeCloseTo(5, 1);
		expect(crown.climbs(9)).toBe(false);
	});
});

describe("men who leave the ladder's tile or the wall", () => {
	/** A man on the row of walls; `go` moves him in the simulation, `run` lets time pass. */
	const scene = (pieces = row(), owner = 1) => {
		const figures = new FigureTracker();
		const crown = createCrown(flat);
		let tick = 0;
		const go = (x: number, y: number, isUp: boolean) => {
			tick += 1;
			const man = { id: 9, owner, x, y, squad: 7 };
			figures.update(snapshotOf(tick, [man]), tick * 100);
			figures.advance(tick * 100 + 1000);
			const menOnTop = new Set(isUp ? [9] : []);
			crown.setWalls(wallsOf({ pieces, menOnTop }), HOMES);
		};
		const run = (steps: number) => {
			for (let i = 0; i < steps; i++) crown.update(0.1, figures);
			const slot = [...figures.id].indexOf(9);
			return {
				x: (figures.x[slot] ?? 0) + (crown.shiftX[slot] ?? 0),
				y: (figures.y[slot] ?? 0) + (crown.shiftY[slot] ?? 0),
				up: crown.lift[slot] ?? 0,
			};
		};
		return { crown, go, run };
	};

	it("keeps a man on the rungs until he is up, then leads him to his place", () => {
		const { crown, go, run } = scene();
		crown.ladders = [{ x: 32.5, y: 39.5, side: "north", owner: 1 }];
		go(32.5, 40.5, true);
		expect(run(10).up).toBeLessThan(3);
		go(33.6, 40.5, true);
		const onRungs = run(5);
		expect(onRungs.up).toBeLessThan(4);
		expect(onRungs.x).toBeCloseTo(32.5);
		expect(onRungs.y).toBeLessThan(40.15);
		expect(crown.climbs(9)).toBe(true);
		const above = run(40);
		expect(above.up).toBeCloseTo(5, 1);
		expect(above.x).toBeCloseTo(33.6, 1);
		expect(crown.climbs(9)).toBe(false);
	});

	it("lets him fall when the ladder goes over", () => {
		const { crown, go, run } = scene();
		crown.ladders = [{ x: 32.5, y: 39.5, side: "north", owner: 1 }];
		go(32.5, 40.5, true);
		run(10);
		crown.ladders = [];
		go(32.5, 39.4, false);
		expect(run(10).up).toBe(0);
		expect(crown.climbs(9)).toBe(false);
	});

	it("brings a sally down inside and out through the gate", () => {
		const gate = row().map((each) =>
			each.id === 202 ? piece({ ...each, part: "gate" }) : each,
		);
		const { crown, go, run } = scene(gate, 0);
		go(32.5, 40.5, true);
		expect(run(40).up).toBeCloseTo(5, 1);
		// The next step of the simulation has him before the gate, in the north.
		go(30.5, 39.4, false);
		let hasPassed = false;
		for (let i = 0; i < 60; i++) {
			const { x, y, up } = run(1);
			// Between the stones of the gate, however far aside he is wanted.
			if (y > 40.05 && y < 40.95) expect(x).toBeCloseTo(32.5, 1);
			// Close to the inner face, not in the air behind the wall.
			if (up > 0 && up < 4) expect(y).toBeGreaterThan(40.9);
			if (up > 0) expect(y).toBeLessThan(41.05);
			if (up === 0 && y < 40.8 && y > 40.2) {
				hasPassed = true;
				expect(crown.passes(32, 40)).toBe(true);
			}
		}
		expect(hasPassed).toBe(true);
		const { x, y, up } = run(1);
		expect([x, y, up]).toEqual([expect.closeTo(30.5), expect.closeTo(39.4), 0]);
		expect(crown.passes(32, 40)).toBe(false);
	});
});

describe("shadows of gear", () => {
	it("are drawn in full unless simple graphics look from far away", () => {
		expect(shadowOf(false, 60)).toBe("cast");
		expect(shadowOf(false, 150)).toBe("blot");
		expect(shadowOf(true, 150)).toBe("cast");
	});
});

describe("arrows from above", () => {
	it("begin where the archer stands", () => {
		const figures = new FigureTracker();
		const men = [{ id: 9, x: 32.5, y: 40.5, squad: 7 }];
		figures.update(snapshotOf(1, men), 0);
		figures.advance(1000);
		const crown = createCrown(flat);
		const pieces = row().map((each) =>
			each.id === 202 ? piece({ ...each, part: "tower" }) : each,
		);
		crown.setWalls(wallsOf({ pieces, menOnTop: new Set([9]) }), HOMES);
		for (let i = 0; i < 40; i++) crown.update(0.1, figures);
		expect(crown.topAt(32.4, 40.6)).toBeCloseTo(8, 1);
		expect(crown.topAt(30.5, 40.5)).toBeNull();
	});
});

describe("choosing gear", () => {
	it("finds it where it stands, before the meadow", () => {
		const rig = new CameraRig(flat, { width: 96, height: 96 });
		rig.setViewport(1600, 900);
		rig.lookAt(34.5, 46.5, true);
		const world = {
			rig,
			figures: new FigureTracker(),
			snapshot: snapshotOf(1, [], { buildings: [], squads: [] }),
			ground: flat,
			shapeOf: () => ({ size: 2, height: 9 }),
			crown: createCrown(flat),
			walls: wallsOf(),
			siege: siegeOf({ gear: [device()] }),
		};
		const at = rig.toScreen(34.5, 46.5, 1.2);
		expect(pickAt(world, at?.x ?? 0, at?.y ?? 0)).toMatchObject({
			type: "gear",
			id: 500,
		});
		const beside = rig.toScreen(37.5, 46.5, 0);
		expect(pickAt(world, beside?.x ?? 0, beside?.y ?? 0)?.type).toBe("ground");
	});
});

describe("raising a ladder", () => {
	it("happens at the foot of the wall, on the side of its men", () => {
		const wall = { x: 32, y: 40 };
		const south = footOf(wall, { x: 33, y: 43 });
		expect(south).toEqual({ x: 32.5, y: 41.5, side: "south" });
		const west = footOf(wall, { x: 30, y: 40.2 });
		expect(west).toEqual({ x: 31.5, y: 40.5, side: "west" });
	});
});

describe("a stone against a wall", () => {
	it("hits the face towards the sling, not the middle", () => {
		const wall = { x: 32.5, y: 40.5 };
		const hit = faceOf(wall, { x: 32.5, y: 50.5 }, 1.6);
		expect(hit.x).toBeCloseTo(32.5);
		expect(hit.y).toBeCloseTo(40.9);
		const slanted = faceOf(wall, { x: 35.5, y: 44.5 }, 2);
		expect(slanted.x).toBeCloseTo(32.8);
		expect(slanted.y).toBeCloseTo(40.9);
	});

	it("stays where it is when sling and goal are one place", () => {
		const wall = { x: 32.5, y: 40.5 };
		expect(faceOf(wall, wall, 1.6)).toEqual(wall);
	});
});
