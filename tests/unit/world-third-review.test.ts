/** What a third look at the world found: ruins, camera, ways, beds, slits. */
import { describe, expect, it } from "vitest";
import type { BuildingKind, BuildingState } from "../../src/sim/protocol";
import { TERRAINS } from "../../src/sim/protocol";
import { baseHeight } from "../../src/world/building-look";
import { buildingModel } from "../../src/world/building-models";
import { CameraRig } from "../../src/world/camera-rig";
import { TOWER_PLACES, wallSlits } from "../../src/world/castle-model";
import { castleRuinBeams, castleRuinModel } from "../../src/world/castle-ruin";
import { createGround } from "../../src/world/ground";
import type { ModelMesh } from "../../src/world/model-builder";
import { Ruins } from "../../src/world/ruins";
import { rubbleModel } from "../../src/world/site-models";
import { distanceToWays, layOutWays } from "../../src/world/ways";
import { riverMap } from "./world-fixtures";

const sizeOf = (kind: BuildingKind) => (kind === "castle" ? 8 : 2);
const building = (
	id: number,
	kind: BuildingKind,
	x: number,
	y: number,
	hp = 100,
): BuildingState => ({
	...({} as BuildingState),
	id,
	owner: 0,
	kind,
	x,
	y,
	rotation: 0,
	hp,
	maxHp: 400,
	progress: 1,
	workers: 0,
});

/** Highest surface at a point that is not above `limit`, in metres. */
function surfaceBelow(
	{ positions: p, indices }: ModelMesh,
	x: number,
	z: number,
	limit: number,
): number {
	let highest = 0;
	for (let t = 0; t < indices.length; t += 3) {
		const at = (k: number, axis: number) =>
			p[(indices[t + k] ?? 0) * 3 + axis] ?? 0;
		const [ax, az] = [at(0, 0), at(0, 2)];
		const [bx, bz] = [at(1, 0) - ax, at(1, 2) - az];
		const [cx, cz] = [at(2, 0) - ax, at(2, 2) - az];
		const area = bx * cz - cx * bz;
		if (Math.abs(area) < 1e-9) continue;
		const u = ((x - ax) * cz - cx * (z - az)) / area;
		const v = (bx * (z - az) - (x - ax) * bz) / area;
		if (u < 0 || v < 0 || u + v > 1) continue;
		const y = at(0, 1) + u * (at(1, 1) - at(0, 1)) + v * (at(2, 1) - at(0, 1));
		if (y <= limit) highest = Math.max(highest, y);
	}
	return highest;
}

describe("ruins", () => {
	it("of houses vanish after a minute and say so", () => {
		const ruins = new Ruins(sizeOf);
		ruins.fall(building(1, "house", 10, 10), 0);
		expect(ruins.all).toHaveLength(1);
		expect(ruins.settle([], 59_000)).toBe(false);
		expect(ruins.settle([], 61_000)).toBe(true);
		expect(ruins.all).toHaveLength(0);
	});

	it("of a castle stay, and everything that lies about with it", () => {
		const ruins = new Ruins(sizeOf);
		ruins.fall(building(1, "house", 10, 10), 0);
		ruins.fall(building(2, "castle", 30, 30), 30_000);
		expect(ruins.settle([], 10_000_000)).toBe(false);
		expect(ruins.all.map(({ state }) => state.kind)).toEqual([
			"house",
			"castle",
		]);
	});

	it("leave none behind when pulled down in good order", () => {
		const ruins = new Ruins(sizeOf);
		ruins.fall(building(1, "house", 10, 10, 400), 0);
		expect(ruins.all).toHaveLength(0);
	});

	it("make room for a new building on the same ground", () => {
		const ruins = new Ruins(sizeOf);
		ruins.fall(building(1, "house", 10, 10), 0);
		ruins.fall(building(2, "house", 20, 10), 0);
		expect(ruins.settle([building(3, "tower", 11, 11)], 100)).toBe(true);
		expect(ruins.all.map(({ state }) => state.id)).toEqual([2]);
	});

	it("of a castle still show towers and walls, but no roof", () => {
		const { positions } = castleRuinModel(8);
		const axis = (which: number) => positions.filter((_, i) => i % 3 === which);
		const width = Math.max(...axis(0)) - Math.min(...axis(0));
		expect(width).toBeGreaterThan(26);
		expect(width).toBeLessThan(36);
		const top = Math.max(...axis(1));
		expect(top).toBeGreaterThan(5);
		expect(top).toBeLessThan(9);
		// Every tower left a stump.
		for (const [x, z] of TOWER_PLACES) {
			let highest = 0;
			for (let i = 0; i < positions.length; i += 3) {
				const away = Math.hypot(
					(positions[i] ?? 0) - x,
					(positions[i + 2] ?? 0) - z,
				);
				if (away < 3.6) highest = Math.max(highest, positions[i + 1] ?? 0);
			}
			expect(highest, `${x}/${z}`).toBeGreaterThan(2);
		}
	});

	it("have beams that rest on the ground or on stones", () => {
		const stones = castleRuinModel(8, false);
		const beams = castleRuinBeams(8);
		expect(beams.length).toBeGreaterThan(10);
		for (const { from, to } of beams) {
			for (const [x, y, z] of [from, to]) {
				const below = surfaceBelow(stones, x, z, y + 0.3);
				expect(y - below, `${x}/${y}/${z}`).toBeLessThan(0.45);
			}
		}
	});

	it.each([2, 3])("of %i tiles have no beam in the air", (size) => {
		const { positions, colors, details } = rubbleModel(size);
		let lowest = Number.POSITIVE_INFINITY;
		let beams = 0;
		let vertices = 0;
		const oak = details[(positions.length / 3 - 1) * 4 + 2];
		for (let i = 0; i < positions.length / 3; i++) {
			if (details[i * 4 + 2] !== oak || (colors[i * 4] ?? 1) > 0.5) continue;
			lowest = Math.min(lowest, positions[i * 3 + 1] ?? 0);
			if (++vertices % 24 > 0) continue;
			beams++;
			expect(lowest).toBeLessThan(0.3);
			lowest = Number.POSITIVE_INFINITY;
		}
		expect(beams).toBe(size * 5);
	});
});

describe("camera near buildings", () => {
	const map = { width: 96, height: 96 };
	const close = (obstacles: CameraRig["obstacles"]) => {
		const rig = new CameraRig({ heightAt: () => 0 }, map);
		rig.obstacles = obstacles;
		rig.zoom(1);
		rig.lookAt(40, 40, true);
		for (let now = 0; now < 4000; now += 16) rig.update(now);
		return rig;
	};
	/** In metres, right where the eye would be: 20 m south of the target, 9 m up. */
	const house = { x0: 154, x1: 166, z0: 172, z1: 186, top: 12 };
	const isInside = (rig: CameraRig) => {
		const [x = 0, y = 0, z = 0] = rig.eye.position;
		const { x0, x1, z0, z1, top } = house;
		return x > x0 && x < x1 && z > z0 && z < z1 && y < top;
	};

	it("rises above a roof instead of standing inside", () => {
		expect(isInside(close([]))).toBe(true);
		const rig = close([house]);
		expect(isInside(rig)).toBe(false);
		// It still looks at the same place from the same distance.
		const at = rig.toScreen(40, 40, 0);
		const free = close([]).toScreen(40, 40, 0);
		expect(at?.x).toBeCloseTo(free?.x ?? 0);
		expect(at?.y).toBeCloseTo(free?.y ?? 0);
	});

	it("stays as low as ever where nothing stands in its way", () => {
		const far = { x0: 10, x1: 20, z0: 10, z1: 20, top: 12 };
		expect(close([far]).eye.position[1]).toBeCloseTo(
			close([]).eye.position[1] ?? 0,
		);
	});

	it("rises smoothly", () => {
		const rig = close([]);
		rig.obstacles = [house];
		let before = rig.eye.position[1] ?? 0;
		for (let now = 4000; now < 7000; now += 16) {
			rig.update(now);
			const height = rig.eye.position[1] ?? 0;
			expect(Math.abs(height - before)).toBeLessThan(3);
			before = height;
		}
		expect(isInside(rig)).toBe(false);
	});
});

describe("ways to a broad bridge", () => {
	it("end in the middle of its head", () => {
		const map = riverMap(48);
		const middle = 24;
		for (const y of [5, 6, 7, 8]) {
			for (let x = middle - 1; x <= middle + 1; x++) {
				map.terrain[y * 48 + x] = TERRAINS.indexOf("bridge");
			}
		}
		const ways = layOutWays(createGround(map), 4);
		for (const x of [middle - 1.6, middle + 2.6]) {
			expect(distanceToWays(ways, x, 7, 3)).toBeLessThan(0.35);
		}
	});
});

describe("garden on a slope", () => {
	it("lies as high as the highest corner of its plot", () => {
		const map = riverMap(48);
		for (let y = 0; y <= 48; y++) {
			for (let x = 0; x < 20; x++) map.heights[y * 49 + x] = 1 + y * 0.2;
		}
		const ground = createGround(map);
		const corners = [
			[8, 30],
			[11, 30],
			[8, 33],
			[11, 33],
		] as const;
		const highest = Math.max(...corners.map(([x, y]) => ground.bedAt(x, y)));
		expect(baseHeight(ground, "garden", 8, 30, 3)).toBeGreaterThanOrEqual(
			highest,
		);
		expect(baseHeight(ground, "house", 8, 30, 3)).toBeLessThan(highest);
	});

	it("has beds and posts that reach down to the lower side", () => {
		const { positions } = buildingModel("garden", 3, 0).mesh;
		// Bed in the south west and the fence in front of it.
		const lowest = (x0: number, x1: number, z0: number, z1: number) => {
			let y = 0;
			for (let i = 0; i < positions.length; i += 3) {
				const [px = 0, py = 0, pz = 0] = positions.slice(i, i + 3);
				if (px > x0 && px < x1 && pz > z0 && pz < z1) y = Math.min(y, py);
			}
			return y;
		};
		expect(lowest(-5, -1, 0.4, 5)).toBeLessThan(-1);
		expect(lowest(-6, 6, 5.4, 5.8)).toBeLessThan(-1);
	});
});

describe("slits of the curtain wall", () => {
	it("keep clear of the towers", () => {
		const slits = wallSlits(8);
		expect(slits.length).toBeGreaterThan(6);
		for (const [x, z] of slits) {
			for (const [tx, tz, radius] of TOWER_PLACES) {
				expect(Math.hypot(x - tx, z - tz), `${x}/${z}`).toBeGreaterThan(
					radius + 0.25,
				);
			}
		}
	});
});
