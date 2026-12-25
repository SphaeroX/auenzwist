import { describe, expect, it } from "vitest";
import {
	type BuildingState,
	METERS_PER_TILE,
	type Snapshot,
} from "../../src/sim/protocol";
import { buildingModel, VARIANTS } from "../../src/world/building-models";
import {
	bystanders,
	hasResidents,
	undisturbed,
} from "../../src/world/bystanders";
import { cropAt, layOutFields } from "../../src/world/fields";
import { createGround } from "../../src/world/ground";
import { clearPlots, plantNature } from "../../src/world/nature";
import { layerIndex } from "../../src/world/surface-layers";
import { paintLayers } from "../../src/world/surface-textures";
import { riverMap } from "./world-fixtures";

const CASTLE = 8;

function castleAt(x: number, y: number, owner = 0): BuildingState {
	return {
		id: 1 + owner,
		kind: "castle",
		owner,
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

/** River land of a real size with bumps and two castles of eight tiles. */
function wideMap() {
	const map = riverMap(96);
	map.castles = [
		{ x: 18, y: 40 },
		{ x: 70, y: 40 },
	];
	const stride = map.width + 1;
	for (let i = 0; i < map.heights.length; i++) {
		const x = i % stride;
		const y = Math.floor(i / stride);
		if (Math.abs(x - 48) > 4) {
			map.heights[i] = 2 + Math.sin(x * 0.7) * 0.6 + Math.cos(y * 0.9) * 0.6;
		}
	}
	return map;
}

describe("fields", () => {
	const map = wideMap();
	const ground = createGround(map, CASTLE);
	const fields = layOutFields(ground, CASTLE);

	it("lie near both castles and leave room for walls of any size", () => {
		expect(fields.length).toBeGreaterThanOrEqual(4);
		for (const { x, y } of map.castles) {
			const near = fields.filter(
				(field) => Math.hypot(field.x - x - 4, field.y - y - 4) < 30,
			);
			expect(near.length).toBeGreaterThan(0);
			for (let dy = -2; dy <= CASTLE + 2; dy += 0.5) {
				for (let dx = -2; dx <= CASTLE + 2; dx += 0.5) {
					for (const field of fields) {
						expect(cropAt(field, x + dx, y + dy)).toBeNull();
					}
				}
			}
		}
	});

	it("fade out at their edges instead of ending in a line", () => {
		const [field] = fields;
		if (!field) throw new Error("no field");
		const shares = new Set<number>();
		let before = 0;
		for (let step = 0; step <= 400; step++) {
			const along = (step / 400) * (field.halfLength + 2);
			const share =
				cropAt(field, field.x + field.cos * along, field.y + field.sin * along)
					?.share ?? 0;
			if (step > 0) expect(Math.abs(share - before)).toBeLessThan(0.2);
			before = share;
			shares.add(share);
		}
		expect(before).toBe(0);
		expect(shares.size).toBeGreaterThan(5);
	});

	it("carry no trees and no bushes", () => {
		const nature = plantNature(ground, CASTLE);
		for (const plants of [nature.conifers, nature.broadleaves, nature.bushes]) {
			for (let i = 0; i < plants.count; i++) {
				const x = (plants.x[i] as number) / METERS_PER_TILE;
				const y = (plants.z[i] as number) / METERS_PER_TILE;
				for (const field of fields) expect(cropAt(field, x, y)).toBeNull();
			}
		}
		expect(nature.crops.count).toBeGreaterThan(50);
	});
});

describe("castle ground", () => {
	it("is level under the whole yard, whatever its size", () => {
		const map = wideMap();
		const ground = createGround(map, CASTLE);
		const heights: number[] = [];
		for (let y = 40; y <= 48; y += 0.5) {
			for (let x = 18; x <= 26; x += 0.5) heights.push(ground.bedAt(x, y));
		}
		expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.02);
		expect(ground.bedAt(34, 20)).toBeCloseTo(
			createGround(map).bedAt(34, 20),
			5,
		);
	});

	it("keeps crowns of trees off the walls", () => {
		const map = wideMap();
		map.terrain.fill(4);
		const nature = plantNature(createGround(map, CASTLE), CASTLE);
		clearPlots(nature, [castleAt(18, 40)], () => CASTLE);
		for (const trees of [nature.conifers, nature.broadleaves]) {
			for (let i = 0; i < trees.count; i++) {
				if (trees.hidden[i]) continue;
				const x = (trees.x[i] as number) / METERS_PER_TILE;
				const y = (trees.z[i] as number) / METERS_PER_TILE;
				const inside = x > 17.2 && x < 26.8 && y > 39.2 && y < 48.8;
				expect(inside).toBe(false);
			}
		}
	});
});

describe("village houses", () => {
	it("come in at least four shapes", () => {
		const count = VARIANTS.house ?? 1;
		expect(count).toBeGreaterThanOrEqual(4);
		const shapes = new Set(
			Array.from({ length: count }, (_, variant) => {
				const { mesh, height } = buildingModel("house", 2, variant);
				return `${mesh.indices.length}/${height.toFixed(2)}`;
			}),
		);
		expect(shapes.size).toBe(count);
	});

	it("have steep roofs of reed or shingles", () => {
		const roofs = [layerIndex("thatch"), layerIndex("shingle")];
		for (let variant = 0; variant < (VARIANTS.house ?? 1); variant++) {
			const { mesh } = buildingModel("house", 2, variant);
			let steepest = 1;
			for (let v = 0; v < mesh.positions.length / 3; v++) {
				const up = mesh.normals[v * 3 + 1] as number;
				if (!roofs.includes(mesh.details[v * 4 + 2] as number)) continue;
				if ((mesh.positions[v * 3 + 1] as number) < 5 || up < 0.2) continue;
				steepest = Math.min(steepest, up);
			}
			// At least 52 degrees.
			expect(steepest).toBeLessThan(Math.cos((52 * Math.PI) / 180));
		}
	});
});

describe("leaf pictures", () => {
	it("keep their color beside the holes, so that no dark outline shows", () => {
		const size = 64;
		const pixels = paintLayers(size);
		for (const layer of ["leaves", "needles"] as const) {
			const at = layerIndex(layer) * size * size * 4;
			let holes = 0;
			for (let i = 0; i < size * size; i++) {
				const green = pixels[at + i * 4 + 1] as number;
				const blue = pixels[at + i * 4 + 2] as number;
				expect(green).toBeGreaterThan(40);
				if (blue < green * 0.5) holes++;
			}
			expect(holes / size / size).toBeGreaterThan(0.03);
			expect(holes / size / size).toBeLessThan(0.45);
		}
	});
});

describe("bystanders", () => {
	const ground = createGround(wideMap(), CASTLE);
	const castles = [castleAt(18, 40), castleAt(70, 40, 1)];

	it("stand by the way outside of the castle", () => {
		const people = bystanders(ground, castles, () => CASTLE);
		expect(people.filter(({ owner }) => owner === 0).length).toBeGreaterThan(2);
		for (const { x, y } of people) {
			for (const castle of castles) {
				const inside =
					x > castle.x &&
					x < castle.x + CASTLE &&
					y > castle.y &&
					y < castle.y + CASTLE;
				expect(inside).toBe(false);
			}
			expect(ground.terrainAt(x, y)).toBe("grass");
		}
	});

	it("make room for new buildings", () => {
		const [first] = bystanders(ground, castles, () => CASTLE);
		if (!first) throw new Error("nobody there");
		const house = {
			...castleAt(Math.floor(first.x) - 1, Math.floor(first.y) - 1),
			id: 9,
			kind: "house" as const,
		};
		const people = bystanders(ground, [...castles, house], ({ kind }) =>
			kind === "castle" ? CASTLE : 2,
		);
		expect(people).not.toContainEqual(first);
	});
});

describe("bridge ends", () => {
	it("are free of trees and reeds, so that squads stay in sight", () => {
		const map = riverMap(48);
		map.terrain.forEach((kind, i) => {
			if (kind === 0) map.terrain[i] = 4;
		});
		const ground = createGround(map);
		const { conifers, broadleaves, reeds } = plantNature(ground);
		const [bridge] = ground.bridges;
		if (!bridge) throw new Error("no bridge");
		for (const plants of [conifers, broadleaves, reeds]) {
			for (let i = 0; i < plants.count; i++) {
				const x = (plants.x[i] as number) / METERS_PER_TILE;
				const y = (plants.z[i] as number) / METERS_PER_TILE;
				const beside =
					x > bridge.x0 - 0.8 &&
					x < bridge.x1 + 0.8 &&
					y > bridge.y0 &&
					y < bridge.y1;
				expect(beside).toBe(false);
			}
		}
	});
});

describe("bridge deck", () => {
	it("has no bushes growing through it", () => {
		const map = riverMap(48);
		map.terrain.forEach((kind, i) => {
			if (kind === 0) map.terrain[i] = 4;
		});
		const ground = createGround(map);
		const { bushes } = plantNature(ground);
		expect(bushes.count).toBeGreaterThan(20);
		expect(ground.bridges.length).toBeGreaterThan(0);
		for (const { x0, y0, x1, y1 } of ground.bridges) {
			for (let i = 0; i < bushes.count; i++) {
				const x = (bushes.x[i] as number) / METERS_PER_TILE;
				const y = (bushes.z[i] as number) / METERS_PER_TILE;
				const inside =
					x > x0 - 0.8 && x < x1 + 0.8 && y > y0 - 0.3 && y < y1 + 0.3;
				expect(inside).toBe(false);
			}
		}
	});
});

describe("bystanders beside the simulation", () => {
	it("are needed only while the simulation shows few own residents", () => {
		const figures = new Int32Array(4 * 9);
		for (let i = 0; i < 4; i++) figures[i * 9 + 2] = -1;
		const first = { figures, figureCount: 2 } as unknown as Snapshot;
		expect(hasResidents(first)).toBe(false);
		expect(hasResidents({ ...first, figureCount: 4 })).toBe(true);
		// Soldiers are no residents.
		figures[2] = figures[11] = 0;
		expect(hasResidents({ ...first, figureCount: 4 })).toBe(false);
	});

	it("leave when an enemy squad is near", () => {
		const people = [{ id: -1, owner: 0, x: 20, y: 20, yaw: 0 }];
		const near = (owner: number, x: number) =>
			undisturbed(people, {
				squads: [{ owner, x, y: 20 }],
			} as unknown as Snapshot);
		expect(near(1, 25)).toHaveLength(0);
		expect(near(0, 25)).toHaveLength(1);
		expect(near(1, 60)).toHaveLength(1);
	});
});
