/** Moats in the world: a flat band of water between low banks, with reeds. */
import { describe, expect, it } from "vitest";
import type { Tile } from "../../src/sim/protocol";
import { moatPieces, reedsOf } from "../../src/world/moat-mesh";
import { WALL_MODELS } from "../../src/world/wall-models";

const row = (x0: number, x1: number, y: number): Tile[] =>
	Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
const flat = () => 2;

/** Depth of the water at a point in tiles, from the nearest vertex. */
function depthAt(tiles: readonly Tile[], x: number, y: number): number {
	let [best, depth] = [0.3, -1];
	for (const { water } of moatPieces(tiles, flat)) {
		const { positions, details } = water;
		for (let i = 0; i < positions.length / 3; i++) {
			const [px, pz] = [positions[i * 3], positions[i * 3 + 2]] as [
				number,
				number,
			];
			const far = Math.hypot(px / 4 - x, pz / 4 - y);
			if (far < best) [best, depth] = [far, details[i * 4 + 2] as number];
		}
	}
	return depth;
}

describe("the water of a moat", () => {
	it("fills the middle of its tiles and ends at the banks", () => {
		const tiles = row(30, 34, 40);
		expect(depthAt(tiles, 32.5, 40.5)).toBeGreaterThan(0.8);
		expect(depthAt(tiles, 33, 40.5)).toBeGreaterThan(0.8);
		expect(depthAt(tiles, 32.5, 41.05)).toBeLessThanOrEqual(0);
	});

	it("goes on around corners and askew without a dam", () => {
		const corner = [...row(30, 34, 40), { x: 34, y: 41 }, { x: 34, y: 42 }];
		expect(depthAt(corner, 34.5, 41)).toBeGreaterThan(0.8);
		const askew = [
			{ x: 30, y: 40 },
			{ x: 31, y: 41 },
		];
		expect(depthAt(askew, 31, 41)).toBeGreaterThan(0.8);
	});

	it("leaves a dry tile between two moats dry", () => {
		const tiles = [...row(30, 32, 40), ...row(34, 36, 40)];
		expect(depthAt(tiles, 33.5, 40.5)).toBeLessThanOrEqual(0);
	});

	it("lies flat on the ground, also on a slope", () => {
		const slope = (x: number) => x / 2;
		for (const { water, bank } of moatPieces(row(30, 34, 40), slope)) {
			for (const { positions, indices, normals } of [water, bank]) {
				expect(positions.every(Number.isFinite)).toBe(true);
				expect(normals.every(Number.isFinite)).toBe(true);
				expect(Math.max(...indices)).toBeLessThan(positions.length / 3);
				for (let i = 0; i < positions.length; i += 3) {
					const above =
						(positions[i + 1] as number) - slope((positions[i] as number) / 4);
					expect(Math.abs(above)).toBeLessThan(0.5);
				}
			}
		}
	});

	it("falls into pieces that the camera can leave out", () => {
		const pieces = moatPieces(row(2, 90, 40), flat);
		expect(pieces.length).toBeGreaterThan(3);
		for (const { radius } of pieces) expect(radius).toBeLessThan(60);
		expect(moatPieces([], flat)).toEqual([]);
	});
});

it("reeds stand at the banks and never in the middle", () => {
	const reeds = reedsOf(row(30, 49, 40));
	expect(reeds.length).toBeGreaterThan(8);
	for (const { y } of reeds) {
		expect(Math.abs(y - 40.5)).toBeGreaterThan(0.2);
		expect(Math.abs(y - 40.5)).toBeLessThan(0.45);
	}
	expect(reedsOf(row(30, 49, 40))).toEqual(reeds);
});

it("a gate has a grate of its own that can fall", () => {
	expect(WALL_MODELS).toContain("gateBare");
	expect(WALL_MODELS).toContain("grate");
});
