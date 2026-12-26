/** Dairy, well and green in the world: what stands there, who visits, how far water reaches. */
import { describe, expect, it } from "vitest";
import type { BuildingKind } from "../../src/sim/protocol";
import { buildingModel } from "../../src/world/building-models";
import { visitors } from "../../src/world/bystanders";
import { createGround, MARGIN } from "../../src/world/ground";
import { WARM_BUILDINGS } from "../../src/world/warm-up";
import { housesWithin, reachRing } from "../../src/world/water-reach";
import { paintWear, WEAR_SIZE } from "../../src/world/wear";
import { folkSnapshot, folkState } from "../support/folk-state";
import { building, castles } from "../support/state";
import { riverMap } from "./world-fixtures";

const SIZES: Partial<Record<BuildingKind, number>> = {
	castle: 8,
	dairy: 3,
	well: 2,
	green: 4,
	house: 2,
};
const sizeOf = (kind: BuildingKind) => SIZES[kind] ?? 2;

describe("models", () => {
	it("show the owner on the banners of the green", () => {
		const { flags, height } = buildingModel("green", 4, 0);
		expect(flags).toHaveLength(2);
		// The wreath stands above every banner.
		expect(height).toBeGreaterThan(Math.max(...flags.map(([, y]) => y)));
	});

	it("give the well a roof that is seen over the houses around", () => {
		expect(buildingModel("well", 2, 0).height).toBeGreaterThan(5);
	});

	it("carry loaves of cheese at the dairy", () => {
		const { mesh } = buildingModel("dairy", 3, 0);
		const isCheese = (at: number) => {
			const [r = 0, g = 0, b = 0] = mesh.colors.subarray(at * 4, at * 4 + 3);
			return r > 0.6 && r > g * 1.1 && g > b * 1.4;
		};
		const count = mesh.colors.length / 4;
		const loaves = Array.from({ length: count }, (_, i) => i).filter(isCheese);
		expect(loaves.length).toBeGreaterThan(200);
	});

	it("stay light enough for a village full of them", () => {
		for (const kind of ["dairy", "well", "green"] as const) {
			const { mesh } = buildingModel(kind, sizeOf(kind), 0);
			expect(mesh.indices.length / 3, kind).toBeLessThan(6000);
		}
	});

	it("are drawn once while loading", () => {
		for (const kind of ["dairy", "well", "green"] as const) {
			expect(WARM_BUILDINGS).toContain(kind);
		}
	});
});

describe("visitors", () => {
	const ground = createGround(riverMap(), 8);
	const green = building({ id: 40, kind: "green", x: 20, y: 40 });
	const well = building({ id: 41, kind: "well", x: 26, y: 40 });
	const at = (
		buildings: Parameters<typeof folkSnapshot>[1],
		effectTicks = 0,
	) => {
		const feast = { ...folkState().feast, effectTicks };
		return visitors(ground, folkSnapshot({ feast }, buildings), ({ kind }) =>
			sizeOf(kind),
		);
	};

	it("come to finished wells and greens only", () => {
		const some = at({ buildings: [...castles, green, well] });
		expect(some.length).toBeGreaterThanOrEqual(3);
		const sites = [green, well].map((b) => ({ ...b, progress: 0.5 }));
		expect(at({ buildings: [...castles, ...sites] })).toEqual([]);
	});

	it("are more while the feast is on everybody's lips", () => {
		const buildings = [...castles, green];
		expect(at({ buildings }, 900).length).toBeGreaterThan(
			at({ buildings }).length,
		);
	});

	it("stand on the plot and have numbers of their own", () => {
		const all = at({ buildings: [...castles, green, well] }, 900);
		const ids = all.map(({ id }) => id);
		expect(new Set(ids).size).toBe(ids.length);
		// The people below the castles have -1 to -12.
		expect(Math.max(...ids)).toBeLessThan(-12);
		for (const { x, y } of all) {
			const isOn = [green, well].some(
				(b) =>
					x > b.x &&
					x < b.x + sizeOf(b.kind) &&
					y > b.y &&
					y < b.y + sizeOf(b.kind),
			);
			expect(isOn).toBe(true);
		}
	});
});

describe("ground under the green", () => {
	const map = riverMap();
	const wearAt = (kind: BuildingKind, x: number, y: number) => {
		const pixels = new Uint8Array(WEAR_SIZE * WEAR_SIZE * 4);
		const place = building({ id: 1, kind, x: 2, y: 4 });
		paintWear(pixels, map, [place], () => 4);
		const scale = WEAR_SIZE / (map.width + 2 * MARGIN);
		const [column, row] = [x, y].map((at) => Math.floor((at + MARGIN) * scale));
		return pixels[((row ?? 0) * WEAR_SIZE + (column ?? 0)) * 4] ?? 0;
	};

	it("stays a meadow, trodden only where people dance", () => {
		for (const [x, y] of [
			[2.3, 4.3],
			[5.7, 7.7],
			[1.7, 6],
		] as const) {
			expect(wearAt("green", x, y)).toBe(0);
			expect(wearAt("barracks", x, y)).toBeGreaterThan(60);
		}
		expect(wearAt("green", 4, 6)).toBeGreaterThan(60);
	});
});

describe("reach of a well", () => {
	it("counts from middle to middle, the edge included", () => {
		const houses = [
			building({ id: 1, kind: "house", x: 29, y: 20 }),
			building({ id: 2, kind: "house", x: 30, y: 20 }),
			building({ id: 3, kind: "house", x: 20, y: 25, progress: 0.9 }),
			building({ id: 4, kind: "house", x: 20, y: 25, owner: 1 }),
			building({ id: 5, kind: "tavern", x: 20, y: 25 }),
		];
		const near = housesWithin(houses, 0, sizeOf, { x: 21, y: 21 }, 9);
		expect(near.map(({ id }) => id)).toEqual([1]);
	});

	it("is a closed ring of short pieces", () => {
		const ring = reachRing({ x: 21, y: 21 }, 9);
		for (const { x, y } of ring) {
			expect(Math.hypot(x - 21, y - 21)).toBeCloseTo(9);
		}
		expect(ring[0]?.x).toBeCloseTo(ring.at(-1)?.x ?? 0);
		expect(ring[0]?.y).toBeCloseTo(ring.at(-1)?.y ?? 0);
		const [a, b] = ring;
		// Short enough to follow the ground.
		expect(
			Math.hypot((a?.x ?? 0) - (b?.x ?? 9), (a?.y ?? 0) - (b?.y ?? 9)),
		).toBeLessThan(1);
	});
});
