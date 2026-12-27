/** What is drawn of a distance field: a tinted tile and the direction in which it leads. */
import { describe, expect, it } from "vitest";
import { decodeWayField } from "../../src/sim/decode";
import { wayFieldSigns } from "../../src/world/way-field";

/** A row of grass to the west: 3 x 3 tiles, the target in the middle of the west edge. */
const field = decodeWayField(
	Int32Array.of(
		...[3],
		...[-1, -1, -1, -1, -1, -1],
		...[0, -1, 10, 3, 20, 4],
		...[-1, -1, -1, -1, 30, 5],
	),
);
if (!field) throw new Error("no field");

describe("signs of a distance field", () => {
	it("lie only on tiles that are known and near", () => {
		const signs = wayFieldSigns(field, { x: 1.5, y: 1.5 }, 5);
		expect(signs.map(({ x, y }) => [x, y])).toEqual([
			[0.5, 1.5],
			[1.5, 1.5],
			[2.5, 1.5],
			[2.5, 2.5],
		]);
		expect(wayFieldSigns(field, { x: 0.5, y: 1.5 }, 0.8)).toHaveLength(1);
	});

	it("point to the next tile, the target nowhere", () => {
		const signs = wayFieldSigns(field, { x: 1.5, y: 1.5 }, 5);
		expect(signs.map(({ towards }) => towards)).toEqual([
			null,
			{ x: -1, y: 0 },
			{ x: -1, y: 0 },
			{ x: 0, y: -1 },
		]);
	});

	it("take nothing from an empty field", () => {
		expect(decodeWayField(new Int32Array(0))).toBeUndefined();
	});

	it("refuse a list that is too short", () => {
		expect(() => decodeWayField(Int32Array.of(3, 1, 2))).toThrow("way field");
	});
});
