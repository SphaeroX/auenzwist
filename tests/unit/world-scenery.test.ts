import { describe, expect, it } from "vitest";
import type { BuildingState } from "../../src/sim/protocol";
import { bridgeModel } from "../../src/world/bridge-model";
import { createGround, MARGIN } from "../../src/world/ground";
import { terrainChunks, waterMesh } from "../../src/world/land-mesh";
import { clearPlots, plantNature } from "../../src/world/nature";
import { createRiver } from "../../src/world/river";
import { layerIndex } from "../../src/world/surface-layers";
import { paintWear, WEAR_SIZE } from "../../src/world/wear";
import { riverMap } from "./world-fixtures";

const FOREST = 4;

function forestMap() {
	const map = riverMap();
	for (let y = 2; y < 10; y++) {
		for (let x = 2; x < 8; x++) map.terrain[y * map.width + x] = FOREST;
	}
	return map;
}

function building(x: number, y: number): BuildingState {
	return {
		id: 1,
		kind: "house",
		owner: 0,
		x,
		y,
		rotation: 0,
		hp: 100,
		maxHp: 100,
		progress: 1,
		workers: 0,
		maxWorkers: 0,
		priority: false,
		stall: "none",
		training: null,
		trainingProgress: 0,
		queue: 0,
		output: 0,
	};
}

/** Height of the triangle normals' y component, all have to look up. */
function looksUp(positions: Float32Array, indices: Uint16Array): boolean {
	const at = (vertex: number, axis: number) =>
		positions[vertex * 3 + axis] as number;
	for (let i = 0; i < indices.length; i += 3) {
		const [a = 0, b = 0, c = 0] = indices.subarray(i, i + 3);
		const up =
			(at(b, 2) - at(a, 2)) * (at(c, 0) - at(a, 0)) -
			(at(b, 0) - at(a, 0)) * (at(c, 2) - at(a, 2));
		if (up <= 0) return false;
	}
	return true;
}

describe("land meshes", () => {
	const ground = createGround(riverMap());

	it("cuts the ground into chunks without gaps", () => {
		const chunks = terrainChunks(ground);
		const cells = chunks.reduce(
			(sum, { mesh }) => sum + mesh.indices.length / 6,
			0,
		);
		expect(cells).toBe((ground.side - 1) * (ground.rows - 1));
		for (const { mesh } of chunks) {
			expect(looksUp(mesh.positions, mesh.indices)).toBe(true);
		}
	});

	it("lays the water flat over the river and its banks only", () => {
		const mesh = waterMesh(ground, createRiver(ground));
		expect(looksUp(mesh.positions, mesh.indices)).toBe(true);
		for (let i = 0; i < mesh.positions.length; i += 3) {
			expect(mesh.positions[i + 1]).toBe(0);
			const x = (mesh.positions[i] as number) / 4;
			expect(x).toBeGreaterThan(8);
			expect(x).toBeLessThan(18);
		}
	});

	it("leads the bridge deck where figures walk", () => {
		const bridge = ground.bridges[0];
		if (!bridge) throw new Error("no bridge");
		const mesh = bridgeModel(ground, bridge);
		const middle = (bridge.y0 + bridge.y1) / 2;
		const walk = ground.heightAt((bridge.x0 + bridge.x1) / 2, middle);
		let deck = Number.NEGATIVE_INFINITY;
		for (let i = 0; i < mesh.positions.length; i += 3) {
			const x = (mesh.positions[i] as number) / 4;
			const z = (mesh.positions[i + 2] as number) / 4;
			if (Math.abs(x - (bridge.x0 + bridge.x1) / 2) > 0.2) continue;
			if (Math.abs(z - middle) > 0.5) continue;
			if (mesh.details[(i / 3) * 4 + 2] !== layerIndex("cobble")) continue;
			deck = Math.max(deck, mesh.positions[i + 1] as number);
		}
		expect(Math.abs(deck - walk)).toBeLessThan(0.12);
	});
});

describe("nature", () => {
	const map = forestMap();
	const ground = createGround(map);

	it("grows trees in the forest and none in the water", () => {
		const { conifers, broadleaves } = plantNature(ground);
		let inside = 0;
		for (const trees of [conifers, broadleaves]) {
			for (let i = 0; i < trees.count; i++) {
				const x = (trees.x[i] as number) / 4;
				const y = (trees.z[i] as number) / 4;
				expect(["water", "ford", "bridge"]).not.toContain(
					ground.terrainAt(x, y),
				);
				if (x > 2 && x < 8 && y > 2 && y < 10) inside++;
			}
		}
		expect(inside).toBeGreaterThan(40);
	});

	it("clears building plots and lets them grow again", () => {
		const nature = plantNature(ground);
		clearPlots(nature, [building(3, 3)]);
		const hidden = () =>
			nature.conifers.hidden.concat(nature.broadleaves.hidden).filter(Boolean)
				.length;
		expect(hidden()).toBeGreaterThan(3);
		clearPlots(nature, []);
		expect(hidden()).toBe(0);
	});
});

describe("trodden ground", () => {
	it("surrounds buildings and spares the open meadow", () => {
		const map = riverMap();
		const wear = new Uint8Array(WEAR_SIZE * WEAR_SIZE * 4);
		paintWear(wear, map, [building(4, 18)]);
		const at = (x: number, y: number) => {
			const side = map.width + 2 * MARGIN;
			const column = Math.floor(((x + MARGIN) / side) * WEAR_SIZE);
			const row = Math.floor(((y + MARGIN) / side) * WEAR_SIZE);
			return wear[(row * WEAR_SIZE + column) * 4] as number;
		};
		expect(at(5, 19)).toBeGreaterThan(200);
		expect(at(20, 20)).toBe(0);
	});
});

describe("things seen from afar", () => {
	it("shows rocks at every distance, because quarries and mines need them", () => {
		const nature = plantNature(createGround(riverMap()));
		expect(nature.rocks.visibleTo).toBe(Number.POSITIVE_INFINITY);
		expect(nature.reeds.visibleTo).toBeLessThan(300);
	});
});
