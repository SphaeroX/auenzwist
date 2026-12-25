import { describe, expect, it } from "vitest";
import type { BuildingState, SquadState } from "../../src/sim/protocol";
import { CameraRig } from "../../src/world/camera-rig";
import { FigureTracker } from "../../src/world/figure-tracker";
import { pickAt, pickSquadsIn } from "../../src/world/picking";
import { snapshotOf } from "./world-fixtures";

const building = (id: number, x: number, y: number): BuildingState => ({
	id,
	kind: "house",
	owner: 0,
	x,
	y,
	rotation: 0,
	hp: 10,
	maxHp: 10,
	progress: 1,
	workers: 0,
	maxWorkers: 0,
	priority: false,
	stall: "none",
	training: null,
	trainingProgress: 0,
	queue: 0,
	output: 0,
});
const squad = (
	id: number,
	owner: number,
	x: number,
	y: number,
): SquadState => ({
	id,
	owner,
	kind: "spearman",
	x,
	y,
	figures: 1,
	maxFigures: 1,
	health: 1,
	morale: 100,
	order: "idle",
	targetX: 0,
	targetY: 0,
	formation: "line",
});

function setup() {
	const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
	rig.setViewport(1600, 900);
	rig.lookAt(40, 40, true);
	const snapshot = snapshotOf(
		1,
		[
			{ id: 1, x: 36, y: 40, squad: 11 },
			{ id: 2, x: 44, y: 40, squad: 12, owner: 1 },
		],
		{
			buildings: [building(5, 39, 36)],
			squads: [squad(11, 0, 36, 40), squad(12, 1, 44, 40)],
		},
	);
	const figures = new FigureTracker();
	figures.update(snapshot, 0);
	figures.advance(1000);
	return {
		rig,
		figures,
		snapshot,
		ground: { heightAt: () => 0 },
		shapeOf: () => ({ size: 2, height: 8 }),
	};
}

describe("picking", () => {
	it("finds a squad by one of its figures", () => {
		const world = setup();
		const screen = world.rig.toScreen(36, 40, 0.9);
		expect(pickAt(world, screen?.x ?? 0, screen?.y ?? 0)).toMatchObject({
			type: "squad",
			id: 11,
		});
	});

	it("finds a building at its foot and at its roof", () => {
		const world = setup();
		for (const height of [0.5, 7]) {
			const screen = world.rig.toScreen(40, 37, height);
			expect(pickAt(world, screen?.x ?? 0, screen?.y ?? 0)).toMatchObject({
				type: "building",
				id: 5,
			});
		}
	});

	it("falls back to the ground", () => {
		const world = setup();
		const screen = world.rig.toScreen(40, 45, 0);
		const pick = pickAt(world, screen?.x ?? 0, screen?.y ?? 0);
		expect(pick?.type).toBe("ground");
		expect(pick?.x).toBeCloseTo(40, 1);
		expect(pick?.y).toBeCloseTo(45, 1);
	});

	it("collects own squads in a rectangle, drawn in any direction", () => {
		const world = setup();
		expect(pickSquadsIn(world, 1600, 900, 0, 0)).toEqual([11]);
		expect(pickSquadsIn(world, 0, 0, 10, 10)).toEqual([]);
	});

	it("can look past own squads, but never past hostile ones", () => {
		const world = setup();
		const at = (x: number, lift: number) => {
			const screen = world.rig.toScreen(x, 40, lift);
			return pickAt(world, screen?.x ?? 0, screen?.y ?? 0, true);
		};
		// Man and sign.
		for (const lift of [0.9, 5]) {
			expect(at(36, lift)?.type, `${lift}`).not.toBe("squad");
		}
		expect(at(44, 0.9)).toMatchObject({ type: "squad", id: 12 });
	});
});
