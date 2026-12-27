/** Fields, workshops, market and landing in the world. */
import { describe, expect, it } from "vitest";
import {
	type BuildingKind,
	TERRAINS,
	WARES,
	WORKS,
} from "../../src/sim/protocol";
import { baseHeight, facing } from "../../src/world/building-look";
import { buildingModel } from "../../src/world/building-models";
import { visitors } from "../../src/world/bystanders";
import { loadModel } from "../../src/world/figure-models";
import { createGround, MARGIN } from "../../src/world/ground";
import type { ModelMesh } from "../../src/world/model-builder";
import { WARM_BUILDINGS } from "../../src/world/warm-up";
import { paintWear, WEAR_SIZE } from "../../src/world/wear";
import { building, castles } from "../support/state";
import { riverMap, snapshotOf } from "./world-fixtures";

const SIZES: Partial<Record<BuildingKind, number>> = {
	bakery: 2,
	weaver: 2,
	smithy: 2,
	landing: 2,
};
const sizeOf = (kind: BuildingKind) => SIZES[kind] ?? 3;
const ground = createGround(riverMap(), 8);

/** Vertices whose colour the test wants to see. */
const colored = (
	{ colors }: ModelMesh,
	fits: (r: number, g: number, b: number) => boolean,
) => {
	let count = 0;
	for (let i = 0; i < colors.length; i += 4) {
		const [r = 0, g = 0, b = 0] = colors.subarray(i, i + 3);
		if (fits(r, g, b)) count++;
	}
	return count;
};

/** Highest surface at a point that is not above `limit`. */
function surfaceBelow(
	{ positions, indices }: ModelMesh,
	x: number,
	z: number,
	limit: number,
): number {
	let highest = 0;
	const at = (corner: number, axis: number) =>
		positions[(indices[corner] ?? 0) * 3 + axis] ?? 0;
	for (let t = 0; t < indices.length; t += 3) {
		const [ax, ay, az] = [at(t, 0), at(t, 1), at(t, 2)];
		const [bx, by, bz] = [at(t + 1, 0), at(t + 1, 1), at(t + 1, 2)];
		const [cx, cy, cz] = [at(t + 2, 0), at(t + 2, 1), at(t + 2, 2)];
		const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
		if (Math.abs(area) < 1e-9) continue;
		const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
		const v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
		if (u < 0 || v < 0 || u + v > 1) continue;
		const y = ay + u * (by - ay) + v * (cy - ay);
		if (y <= limit) highest = Math.max(highest, y);
	}
	return highest;
}

describe("models of the works", () => {
	it.each(WORKS)("%s is a sound mesh on its plot", (kind) => {
		for (const size of [2, 3]) {
			const { mesh, height } = buildingModel(kind, size, 0);
			const { positions, normals, indices } = mesh;
			expect(positions.every(Number.isFinite)).toBe(true);
			expect(positions.length / 3).toBeLessThan(65536);
			expect(indices.length / 3).toBeLessThan(6000);
			expect(height).toBeGreaterThan(1.5);
			const reach = size * 2 + 0.6;
			let beyond = 0;
			let wrong = 0;
			for (let i = 0; i < positions.length; i += 3) {
				const [x = 0, , z = 0] = positions.subarray(i, i + 3);
				// Only the pier of the landing leaves the plot, towards the water.
				const isOut =
					Math.abs(x) > reach ||
					z < -reach ||
					(z > reach && kind !== "landing");
				if (isOut) beyond++;
				const [nx = 0, ny = 0, nz = 0] = normals.subarray(i, i + 3);
				if (Math.abs(Math.hypot(nx, ny, nz) - 1) > 1e-3) wrong++;
			}
			expect(beyond).toBe(0);
			expect(wrong).toBe(0);
		}
	});

	it.each(WORKS)("%s turns its triangles outwards", (kind) => {
		const { mesh } = buildingModel(kind, sizeOf(kind), 0);
		const { positions: p, normals: n, indices } = mesh;
		let bad = 0;
		for (let t = 0; t < indices.length; t += 3) {
			const [a = 0, b = 0, c = 0] = indices.subarray(t, t + 3);
			const side = (to: number) =>
				[0, 1, 2].map((k) => (p[to * 3 + k] ?? 0) - (p[a * 3 + k] ?? 0));
			const [ux = 0, uy = 0, uz = 0] = side(b);
			const [vx = 0, vy = 0, vz = 0] = side(c);
			const dot =
				(uy * vz - uz * vy) * (n[a * 3] ?? 0) +
				(uz * vx - ux * vz) * (n[a * 3 + 1] ?? 0) +
				(ux * vy - uy * vx) * (n[a * 3 + 2] ?? 0);
			if (dot < -1e-9) bad++;
		}
		expect(bad / (indices.length / 3)).toBeLessThan(0.001);
	});

	it("tell every work apart by its outline", () => {
		const seen = WORKS.map((kind) => {
			const { mesh, height } = buildingModel(kind, 3, 0);
			return `${mesh.indices.length}/${height.toFixed(2)}`;
		});
		expect(new Set(seen).size).toBe(WORKS.length);
	});

	it.each(WORKS)("%s burns on its surfaces, not in the air", (kind) => {
		const { mesh, fires } = buildingModel(kind, sizeOf(kind), 0);
		expect(fires.length).toBeGreaterThanOrEqual(3);
		for (const [x, y, z] of fires) {
			expect(y).toBeGreaterThan(0.3);
			const surface = surfaceBelow(mesh, x, z, y + 0.4);
			expect(Math.abs(y - surface), `${x}/${y}/${z}`).toBeLessThan(0.45);
		}
	});

	it("show ripe grain on one field and blue flax on the other", () => {
		const gold = (r: number, g: number, b: number) =>
			r > 0.8 && r > g && g > b * 1.4;
		const blue = (r: number, g: number, b: number) => b > r * 1.3 && b > g;
		const grain = buildingModel("grainField", 3, 0).mesh;
		const flax = buildingModel("flaxField", 3, 0).mesh;
		expect(colored(grain, gold)).toBeGreaterThan(400);
		expect(colored(grain, blue)).toBe(0);
		expect(colored(flax, blue)).toBeGreaterThan(200);
	});

	it("smoke where a fire is kept", () => {
		for (const kind of ["bakery", "smithy"] as const) {
			expect(buildingModel(kind, 2, 0).smoke.length, kind).toBeGreaterThan(0);
		}
		expect(buildingModel("market", 3, 0).smoke).toEqual([]);
	});

	it("give only the mill a wheel, before its wall and above its foot", () => {
		const { wheel } = buildingModel("mill", 3, 0);
		expect(wheel).toBeDefined();
		if (!wheel) return;
		const [, y, z] = wheel.at;
		// It dips below the ground of the mill, into its race.
		expect(y).toBeLessThan(wheel.radius + 0.1);
		expect(z).toBeGreaterThan(3);
		expect(z + wheel.width / 2).toBeLessThan(6.6);
		for (const kind of WORKS) {
			if (kind === "mill") continue;
			expect(buildingModel(kind, 3, 0).wheel, kind).toBeUndefined();
		}
	});

	it("are drawn once while loading", () => {
		for (const kind of WORKS) expect(WARM_BUILDINGS).toContain(kind);
	});
});

describe("works at the river", () => {
	// Water runs along the columns 11 to 13.
	it.each(["mill", "landing"] as const)(
		"%s turns to the water whatever the order said",
		(kind) => {
			for (let rotation = 0; rotation < 4; rotation++) {
				const west = facing(
					ground,
					kind,
					11 - sizeOf(kind),
					9,
					sizeOf(kind),
					rotation,
				);
				expect(west).toBeCloseTo(Math.PI / 2);
				const east = facing(ground, kind, 14, 9, sizeOf(kind), rotation);
				expect(east).toBeCloseTo((3 * Math.PI) / 2);
			}
		},
	);

	it("reach for the open river, not for a wet corner beside it", () => {
		const map = riverMap();
		const set = (x: number, y: number, kind: "water" | "grass") => {
			map.terrain[y * map.width + x] = TERRAINS.indexOf(kind);
		};
		// One wet tile to the south, one to the east, but only there the river goes on.
		set(9, 11, "water");
		set(11, 9, "grass");
		const bank = createGround(map, 8);
		for (let rotation = 0; rotation < 4; rotation++) {
			const side = facing(bank, "landing", 9, 9, 2, rotation);
			expect(side).toBeCloseTo(Math.PI / 2);
		}
	});

	it("lay fields on the upper edge of a slope, so that no soil sinks", () => {
		const map = riverMap();
		const { width } = map;
		for (let y = 0; y <= map.height; y++) map.heights[y * (width + 1) + 4] = 2;
		const slope = createGround(map, 8);
		const bed = baseHeight(slope, "garden", 2, 9, 3);
		for (const kind of ["grainField", "flaxField"] as const) {
			expect(baseHeight(slope, kind, 2, 9, 3)).toBe(bed);
		}
	});
});

describe("ground around the fields", () => {
	const map = riverMap();
	const wearAt = (kind: BuildingKind, x: number, y: number) => {
		const pixels = new Uint8Array(WEAR_SIZE * WEAR_SIZE * 4);
		const place = building({ id: 1, kind, x: 2, y: 4 });
		paintWear(pixels, map, [place], () => 3);
		const scale = WEAR_SIZE / (map.width + 2 * MARGIN);
		const [column, row] = [x, y].map((at) => Math.floor((at + MARGIN) * scale));
		return pixels[((row ?? 0) * WEAR_SIZE + (column ?? 0)) * 4] ?? 0;
	};

	it("stays green up to the fence", () => {
		for (const kind of ["grainField", "flaxField"] as const) {
			expect(wearAt(kind, 1.7, 5.5)).toBe(0);
			expect(wearAt("market", 1.7, 5.5)).toBeGreaterThan(60);
		}
	});
});

describe("people of the works", () => {
	it("carry every ware so that it can be told from the others", () => {
		const seen = WARES.map((ware) => {
			const { positions, colors } = loadModel(ware);
			expect(positions.length).toBeGreaterThan(0);
			return `${positions.length}/${colors.slice(0, 3).join()}`;
		});
		expect(new Set(seen).size).toBe(WARES.length);
	});

	it("come to a finished market", () => {
		const market = building({ id: 40, kind: "market", x: 18, y: 12 });
		const at = (progress: number) =>
			visitors(
				ground,
				snapshotOf(1, [], {
					buildings: [...castles, { ...market, progress }],
				}),
				({ kind }) => sizeOf(kind),
			);
		expect(at(0.5)).toEqual([]);
		expect(at(1).length).toBeGreaterThanOrEqual(2);
	});
});
