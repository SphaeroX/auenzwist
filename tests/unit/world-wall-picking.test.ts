import { describe, expect, it } from "vitest";
import { CameraRig } from "../../src/world/camera-rig";
import { createCrown } from "../../src/world/crown";
import { FigureTracker } from "../../src/world/figure-tracker";
import { pickAt, pickSquadsIn } from "../../src/world/picking";
import { squad } from "../support/state";
import { row, wallsOf } from "../support/wall-fakes";
import { snapshotOf } from "./world-fixtures";

const HOMES = [{ x: 32, y: 60 }];

function setup(menOnTop: readonly number[] = []) {
	const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
	rig.setViewport(1600, 900);
	rig.lookAt(32.5, 40.5, true);
	const at = squad({ id: 7, owner: 0, x: 32.5, y: 40.5 });
	const men = menOnTop.length > 0;
	const snapshot = snapshotOf(
		1,
		men ? [{ id: 9, x: 32.5, y: 40.5, squad: 7 }] : [],
		{ buildings: [], squads: men ? [at] : [] },
	);
	const figures = new FigureTracker();
	figures.update(snapshot, 0);
	figures.advance(1000);
	const walls = wallsOf({ pieces: row(), menOnTop: new Set(menOnTop) });
	const ground = { heightAt: () => 0 };
	const crown = createCrown(ground);
	crown.setWalls(walls, HOMES);
	for (let i = 0; i < 60; i++) crown.update(0.1, figures);
	const shapeOf = () => ({ size: 2, height: 9 });
	return { rig, figures, snapshot, ground, shapeOf, crown, walls };
}

describe("choosing on walls", () => {
	it("finds the piece whose face lies under the pointer", () => {
		const world = setup();
		for (const [x, id] of [
			[30.5, 200],
			[34.5, 204],
		] as const) {
			const at = world.rig.toScreen(x, 40.8, 2.5);
			const pick = pickAt(world, at?.x ?? 0, at?.y ?? 0);
			expect(pick).toMatchObject({ type: "wall", id });
		}
	});

	it("still finds the meadow beside it", () => {
		const world = setup();
		const at = world.rig.toScreen(32.5, 44, 0);
		expect(pickAt(world, at?.x ?? 0, at?.y ?? 0)?.type).toBe("ground");
	});

	it("finds men where they stand on the crown", () => {
		const world = setup([9]);
		const at = world.rig.toScreen(32.5, 40.5, 5.9);
		expect(pickAt(world, at?.x ?? 0, at?.y ?? 0)).toMatchObject({
			type: "squad",
			id: 7,
		});
		const [x, y] = [at?.x ?? 0, at?.y ?? 0];
		expect(pickSquadsIn(world, x - 9, y - 9, x + 9, y + 9)).toEqual([7]);
	});
});
