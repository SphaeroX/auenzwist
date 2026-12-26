/** Ways of the simulation in the world: their course, their ground and what makes room. */
import { describe, expect, it } from "vitest";
import {
	bareEarthBox,
	knotsOf,
	laidTiles,
	paintPieces,
	piecesOf,
} from "../../src/world/built-ways";
import { coursesOf } from "../../src/world/course";
import { createGround, MARGIN } from "../../src/world/ground";
import { clearPlots, clearWays, plantNature } from "../../src/world/nature";
import { adoptTrails, layOutWays } from "../../src/world/ways";
import { paintWear } from "../../src/world/wear";
import { building, castles, createMap } from "../support/state";
import { stretch } from "../support/way-fakes";

const row = (x0: number, x1: number, y: number) =>
	Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const SIDE = 512;
const map = createMap();

/** Bare earth at a point in tiles, 0 to 1. */
const earthAt = (pixels: Uint8Array, x: number, y: number) => {
	const scale = SIDE / (map.width + 2 * MARGIN);
	const [column, line] = [x, y].map((at) => Math.floor((at + MARGIN) * scale));
	return (pixels[((line ?? 0) * SIDE + (column ?? 0)) * 4] ?? 0) / 255;
};

describe("course of a line", () => {
	it("covers exactly its tiles on a straight line", () => {
		const [course] = coursesOf(row(30, 34, 40));
		expect(course?.points).toHaveLength(5);
		expect(course?.left[0]).toEqual({ x: 30, y: 40 });
		expect(course?.right[5]).toEqual({ x: 35, y: 41 });
	});

	it("divides a straight line into equal fields, also askew", () => {
		const askew = [0, 1, 2, 3, 4].map((i) => ({
			x: 30 + i,
			y: 40 + Math.round(i / 2),
		}));
		for (const tiles of [row(30, 34, 40), askew]) {
			const points = coursesOf(tiles)[0]?.points ?? [];
			const steps = points
				.slice(1)
				.map(({ x, y }, i) =>
					Math.hypot(x - (points[i]?.x ?? 0), y - (points[i]?.y ?? 0)),
				);
			expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.001);
		}
	});

	it("falls into parts where tiles lay there before", () => {
		const tiles = [...row(30, 31, 40), ...row(34, 35, 40)];
		expect(coursesOf(tiles).map(({ points }) => points.length)).toEqual([2, 2]);
	});

	it("runs evenly although the tiles step", () => {
		const tiles = row(30, 41, 40).map(({ x }) => ({
			x,
			y: x < 36 ? 40 : 41,
		}));
		const [course] = coursesOf(tiles);
		const rises = (course?.points ?? []).map(
			({ y }, i, all) => y - (all[i - 1]?.y ?? y),
		);
		expect(Math.max(...rises)).toBeLessThan(0.5);
	});

	it("knows a way of a single tile", () => {
		expect(coursesOf([{ x: 3, y: 4 }])[0]?.right).toEqual([
			{ x: 3, y: 5 },
			{ x: 4, y: 5 },
		]);
	});
});

describe("ground of built ways", () => {
	const isWet = () => false;
	const paint = (ways: Parameters<typeof piecesOf>[0], trails = [[]]) => {
		const pixels = new Uint8Array(SIDE * SIDE * 4);
		const pieces = piecesOf(ways, knotsOf(ways, trails), isWet);
		paintPieces(pixels, map, pieces, () => 1, null);
		return pixels;
	};

	it("lies tile by tile while it is being built", () => {
		const way = stretch({ begunTick: 100, buildTicks: 50 });
		expect(laidTiles(way, 100)).toBe(0);
		expect(laidTiles(way, 129)).toBe(2);
		expect(laidTiles(way, 150)).toBe(5);
		const pixels = paint([{ ...way, laid: 2, isReady: false }]);
		expect(earthAt(pixels, 31, 40.5)).toBeGreaterThan(0.2);
		expect(earthAt(pixels, 33.5, 40.5)).toBe(0);
		const ready = paint([{ ...way, laid: 5, isReady: true }]);
		expect(earthAt(ready, 31, 40.5)).toBeGreaterThan(
			earthAt(pixels, 31, 40.5) * 1.3,
		);
	});

	it("joins the next piece, a branch and a trodden way without a gap", () => {
		const ready = { laid: 5, isReady: true };
		const pixels = paint(
			[
				{ ...stretch(), ...ready },
				{ ...stretch({ id: 71, tiles: row(35, 39, 40) }), ...ready },
				{
					...stretch({
						id: 72,
						tiles: [41, 42, 43, 44, 45].map((y) => ({ x: 32, y })),
					}),
					...ready,
				},
			],
			[row(40, 44, 40)] as never,
		);
		for (let x = 30.5; x <= 40; x += 0.25) {
			expect(earthAt(pixels, x, 40.5)).toBeGreaterThan(0.7);
		}
		for (let y = 40.5; y <= 45; y += 0.25) {
			expect(earthAt(pixels, 32.5, y)).toBeGreaterThan(0.7);
		}
	});

	it("paints only inside the box that changed", () => {
		const way = { ...stretch(), laid: 5, isReady: true };
		const pixels = new Uint8Array(SIDE * SIDE * 4);
		const box = bareEarthBox([{ x: 34, y: 40 }], map, SIDE);
		const pieces = piecesOf([way], knotsOf([way], []), isWet);
		paintPieces(pixels, map, pieces, () => 1, box);
		expect(earthAt(pixels, 34.5, 40.5)).toBeGreaterThan(0.7);
		expect(earthAt(pixels, 30.5, 40.5)).toBe(0);
		expect(box.x1 - box.x0).toBeLessThan(SIDE / 8);
	});
});

describe("only ways that help can be seen", () => {
	it("treads none from house to house", () => {
		const pixels = new Uint8Array(SIDE * SIDE * 4);
		paintWear(pixels, map, [castles[0] ?? building(), building({ x: 30 })]);
		for (let x = 20; x < 27; x++) {
			const strip = Array.from({ length: 96 }, (_, y) => earthAt(pixels, x, y));
			expect(Math.max(...strip)).toBe(0);
		}
	});

	it("takes the trodden ways from the simulation", () => {
		const ground = createGround(map, 4);
		adoptTrails(ground, 4, [row(20, 40, 50)]);
		const ways = layOutWays(ground, 4);
		expect(ways).toHaveLength(1);
		expect(ways[0]?.[0]).toEqual({ x: 20.5, y: 50.5 });
	});
});

describe("plants on a way", () => {
	it("make room and come back, but not under a building", () => {
		const nature = plantNature(createGround(map, 4), 4);
		const trees = nature.conifers;
		// Trees grow beyond the edge of the map as well.
		const inside = (at = -1) => at > 0 && at < 90 * 4;
		const first = trees.x.findIndex((x, i) => inside(x) && inside(trees.z[i]));
		const tile = {
			x: Math.floor((trees.x[first] ?? 0) / 4),
			y: Math.floor((trees.z[first] ?? 0) / 4),
		};
		clearPlots(nature, []);
		clearWays(nature, map, [tile]);
		expect(trees.hidden[first]).toBeTruthy();
		clearWays(nature, map, []);
		expect(trees.hidden[first]).toBeFalsy();
		clearPlots(nature, [building({ x: tile.x, y: tile.y })]);
		clearWays(nature, map, [tile]);
		clearWays(nature, map, []);
		expect(trees.hidden[first]).toBeTruthy();
	});
});
