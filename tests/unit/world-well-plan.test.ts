/** Which houses a planned well would help: those without water, so that sign and words agree. */
import { describe, expect, it } from "vitest";
import type { BuildingKind } from "../../src/sim/protocol";
import { housesToServe } from "../../src/world/water-reach";
import { folkSnapshot } from "../support/folk-state";
import { building } from "../support/state";

const sizeOf = (kind: BuildingKind) => (kind === "castle" ? 8 : 2);
const middle = { x: 21, y: 21 };
const houses = [20, 24, 28].map((x, i) =>
	building({ id: i + 1, kind: "house", x, y: 20 }),
);
const plan = (
	buildings: ReturnType<typeof building>[],
	served: number[] = [],
) => {
	const homes = new Map(
		houses.map(({ id }) => [
			id,
			{ residents: 8, hasWater: served.includes(id) },
		]),
	);
	const snapshot = folkSnapshot({}, { buildings, homes });
	const { near, dry } = housesToServe(snapshot, 0, sizeOf, middle, 9);
	return [near.map(({ id }) => id), dry.map(({ id }) => id)];
};

describe("houses of a planned well", () => {
	it("are those in reach, and the dry ones among them", () => {
		expect(plan(houses)).toEqual([
			[1, 2, 3],
			[1, 2, 3],
		]);
		expect(plan(houses, [2])).toEqual([
			[1, 2, 3],
			[1, 3],
		]);
	});

	it("leave out what another well that is being built will serve", () => {
		const well = building({ id: 9, kind: "well", x: 32, y: 20, progress: 0.1 });
		expect(plan([...houses, well])).toEqual([[1, 2, 3], [1]]);
		expect(plan([...houses, { ...well, owner: 1 }])[1]).toEqual([1, 2, 3]);
	});
});
