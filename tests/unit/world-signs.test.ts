import { describe, expect, it } from "vitest";
import type { BuildingState, SquadState } from "../../src/sim/protocol";
import { buildingModel } from "../../src/world/building-models";
import { CameraRig } from "../../src/world/camera-rig";
import { castleSolids } from "../../src/world/castle-model";
import { FigureTracker } from "../../src/world/figure-tracker";
import { barHeight, SIGN } from "../../src/world/labels";
import { pickAt } from "../../src/world/picking";
import { building as baseBuilding, squad as baseSquad } from "../support/state";
import { snapshotOf } from "./world-fixtures";

const CASTLE = 8;
const castle = baseBuilding({ id: 1, kind: "castle", x: 40, y: 40 });
const model = buildingModel("castle", CASTLE, 0);

function setup(
	buildings: readonly BuildingState[],
	squads: readonly SquadState[],
	angle = 0,
) {
	const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
	rig.setViewport(1600, 900);
	rig.lookAt(44, 44, true);
	rig.rotate(angle);
	const snapshot = snapshotOf(
		1,
		squads.map(({ id, owner, x, y }) => ({ id, owner, x, y, squad: id })),
		{ buildings, squads },
	);
	const figures = new FigureTracker();
	figures.update(snapshot, 0);
	figures.advance(1000);
	return {
		rig,
		figures,
		snapshot,
		ground: { heightAt: () => 0 },
		shapeOf: (kind: string) =>
			kind === "castle"
				? { size: CASTLE, height: model.height }
				: { size: 2, height: 9 },
	};
}

/** Middle of the sign above a squad that stands alone. */
function signOf(rig: CameraRig, x: number, y: number) {
	const at = rig.toScreen(x, y, 2.4);
	return { x: at?.x ?? 0, y: (at?.y ?? 0) - 12 - SIGN.height / 2 };
}

describe("signs of squads", () => {
	it.each([0, 1])("choose the squad of house %i behind the keep", (owner) => {
		const hidden = baseSquad({ id: 7, owner, x: 42.8, y: 38.5 });
		const world = setup([castle], [hidden]);
		const at = signOf(world.rig, hidden.x, hidden.y);
		for (const [dx, dy] of [
			[0, 0],
			[-13, -20],
			[13, 20],
		] as const) {
			expect(pickAt(world, at.x + dx, at.y + dy)).toMatchObject({
				type: "squad",
				id: 7,
			});
		}
		expect(pickAt(world, at.x + 24, at.y)?.type).not.toBe("squad");
	});

	it("can be told apart when squads stand close together", () => {
		const squads = [
			baseSquad({ id: 7, x: 44, y: 52 }),
			baseSquad({ id: 8, x: 44.1, y: 52 }),
		];
		const world = setup([], squads);
		const at = signOf(world.rig, 44.05, 52);
		// The signs moved apart to both sides.
		expect(pickAt(world, at.x - 17, at.y)).toMatchObject({ id: 7 });
		expect(pickAt(world, at.x + 17, at.y)).toMatchObject({ id: 8 });
	});
});

describe("picking around a large castle", () => {
	const pickPoint = (
		world: ReturnType<typeof setup>,
		x: number,
		y: number,
		height: number,
	) => {
		const at = world.rig.toScreen(x, y, height);
		return pickAt(world, at?.x ?? 0, at?.y ?? 0);
	};

	it("takes walls, keep, hall and yard for the castle", () => {
		const world = setup([castle], []);
		for (const [x, y, height] of [
			[44, 47.5, 5],
			[42.8, 42.5, 14],
			[45.3, 42.3, 8],
			[44.5, 45, 0],
		] as const) {
			expect(pickPoint(world, x, y, height), `${x}/${y}`).toMatchObject({
				type: "building",
				id: 1,
			});
		}
	});

	/** True if the ray through a pixel meets the model. */
	const meetsModel = (rig: CameraRig, screenX: number, screenY: number) => {
		const { positions: p, indices } = model.mesh;
		const [dx = 0, dy = 0, dz = 0] = rig.rayThrough(screenX, screenY);
		const [ex = 0, ey = 0, ez = 0] = rig.eye.position;
		// The middle of the castle is the origin of its model.
		const [ox, oy, oz] = [ex - 176, ey, ez - 176];
		for (let t = 0; t < indices.length; t += 3) {
			const [a, b, c] = [0, 1, 2].map((k) => (indices[t + k] ?? 0) * 3) as [
				number,
				number,
				number,
			];
			const [ax = 0, ay = 0, az = 0] = p.slice(a, a + 3);
			const [bx = 0, by = 0, bz = 0] = p.slice(b, b + 3);
			const [cx = 0, cy = 0, cz = 0] = p.slice(c, c + 3);
			const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
			const [vx, vy, vz] = [cx - ax, cy - ay, cz - az];
			const [hx, hy, hz] = [
				dy * vz - dz * vy,
				dz * vx - dx * vz,
				dx * vy - dy * vx,
			];
			const det = ux * hx + uy * hy + uz * hz;
			if (Math.abs(det) < 1e-9) continue;
			const [sx, sy, sz] = [ox - ax, oy - ay, oz - az];
			const u = (sx * hx + sy * hy + sz * hz) / det;
			if (u < 0 || u > 1) continue;
			const [qx, qy, qz] = [
				sy * uz - sz * uy,
				sz * ux - sx * uz,
				sx * uy - sy * ux,
			];
			const v = (dx * qx + dy * qy + dz * qz) / det;
			if (v < 0 || u + v > 1) continue;
			if (vx * qx + vy * qy + vz * qz > 0 === det > 0) return true;
		}
		return false;
	};

	it.each([0, 1, 2, 3])("follows what can be seen, quarter turn %i", (turn) => {
		const world = setup([castle], [], (turn * Math.PI) / 2);
		let same = 0;
		let all = 0;
		for (let x = 450; x < 1150; x += 40) {
			for (let y = 60; y < 700; y += 40) {
				const { rig } = world;
				const ground = rig.groundAt(x, y);
				if (!ground) continue;
				const onPlot =
					Math.abs(ground.x - 44) < 4 && Math.abs(ground.y - 44) < 4;
				const isCastle = onPlot || meetsModel(rig, x, y);
				if (isCastle === (pickAt(world, x, y)?.type === "building")) same++;
				all++;
			}
		}
		expect(same / all).toBeGreaterThan(0.95);
	});

	it("finds a house that looks out behind the walls", () => {
		const house = baseBuilding({ id: 5, kind: "house", x: 44, y: 36 });
		const world = setup([castle, house], []);
		expect(pickPoint(world, 45, 37, 6)).toMatchObject({ id: 5 });
	});

	it("turns with the building", () => {
		const turned = { ...castle, rotation: 2 };
		const world = setup([turned], [], Math.PI);
		expect(pickPoint(world, 45.2, 45.5, 14)).toMatchObject({ id: 1 });
	});

	it("covers the model from all sides without much air", () => {
		const solids = castleSolids(CASTLE) ?? [];
		const { positions } = model.mesh;
		let inside = 0;
		for (let i = 0; i < positions.length; i += 3) {
			const [x = 0, y = 0, z = 0] = positions.slice(i, i + 3);
			const isInside = solids.some(
				(s) =>
					x > s.x0 - 0.5 &&
					x < s.x1 + 0.5 &&
					z > s.z0 - 0.5 &&
					z < s.z1 + 0.5 &&
					y < s.top + 0.5,
			);
			if (isInside) inside++;
		}
		expect(inside / (positions.length / 3)).toBeGreaterThan(0.95);
		const volume = solids.reduce(
			(sum, s) => sum + (s.x1 - s.x0) * (s.z1 - s.z0) * s.top,
			0,
		);
		expect(volume).toBeLessThan(32 * 32 * model.height * 0.65);
	});

	it("has one box for the compact castle", () => {
		expect(castleSolids(4)).toBeNull();
	});
});

describe("health bars", () => {
	it("stay in the picture as long as the foot of the building does", () => {
		// Heights on the screen, upwards from its middle.
		expect(barHeight(300, -100, 380)).toBe(300);
		expect(barHeight(520, -100, 380)).toBe(380);
		// The whole building lies above the picture.
		expect(barHeight(900, 500, 380)).toBe(900);
	});
});
