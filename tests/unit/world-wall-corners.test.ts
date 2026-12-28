/** Where four tiles of a wall form a square, their crowns are one platform. */
import { describe, expect, it } from "vitest";
import type { WallPart } from "../../src/sim/protocol";
import { shapeWalls, type WallNode } from "../../src/world/wall-shape";

const HOMES = [{ x: 0, y: 40 }];
const node = (x: number, y: number, part: WallPart = "wall"): WallNode => ({
	x,
	y,
	part,
	owner: 0,
	stairs: [],
});
/** A slanting wall that meets a straight one, with a square from (6, 6) to (7, 7). */
const meeting = (part: WallPart = "wall") => [
	...[node(5, 5), node(5, 6), node(6, 6), node(6, 7)],
	...[node(7, 5), node(7, 6, part), node(7, 7), node(7, 8)],
];

/** Free edges as points: where a parapet or railing would stand, a little off the middle. */
function edges(nodes: WallNode[]) {
	return shapeWalls(nodes, HOMES).flatMap(({ kind, runs, bare }) =>
		kind !== "corner"
			? []
			: runs.flatMap(({ from, to }, i) => {
					const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
					const far = Math.hypot(to.x - from.x, to.y - from.y);
					const out = {
						x: -(to.y - from.y) / far,
						y: (to.x - from.x) / far,
					};
					const at = (side: number) => ({
						x: middle.x + out.x * 0.35 * side,
						y: middle.y + out.y * 0.35 * side,
					});
					const free = bare[i];
					return [
						...(free?.outer ? [] : [at(1)]),
						...(free?.inner ? [] : [at(-1)]),
					];
				}),
	);
}
const isInSquare = ({ x, y }: { x: number; y: number }) =>
	Math.abs(x - 7) < 0.5 && Math.abs(y - 7) < 0.5;

describe("four tiles of a wall in a square", () => {
	it("have neither parapet nor railing in their middle", () => {
		expect(edges(meeting()).filter(isInSquare)).toEqual([]);
		// Towards the outside both stay.
		expect(edges(meeting()).length).toBeGreaterThan(4);
	});

	it("get one floor over the gap in the middle", () => {
		const floors = shapeWalls(meeting(), HOMES).flatMap(({ floor }) =>
			floor ? [floor] : [],
		);
		expect(floors).toEqual([{ x: 7, y: 7 }]);
	});

	it("keep their parapets beside a higher tower", () => {
		const shapes = shapeWalls(meeting("tower"), HOMES);
		expect(shapes.some(({ floor }) => floor)).toBe(false);
		expect(edges(meeting("tower")).some(isInSquare)).toBe(true);
	});

	it("change nothing at a plain corner", () => {
		const nodes = [node(5, 5), node(6, 5), node(7, 5), node(7, 6), node(7, 7)];
		const corner = shapeWalls(nodes, HOMES)[2];
		expect(corner?.bare).toEqual([
			{ outer: false, inner: false },
			{ outer: false, inner: false },
		]);
		expect(corner?.floor).toBeNull();
	});
});
