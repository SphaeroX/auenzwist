/** Around the castles the drawn map shows what a player needs first, on every size of land. */
import { describe, expect, it } from "vitest";
import { type GameMap, TERRAINS, type Terrain } from "../../src/sim/protocol";
import {
	type LandPlan,
	PICTURE_SIDE,
	type Point,
	planPicture,
} from "../../src/ui/land-picture";
import { newLand } from "../support/new-land";

const lands: [string, GameMap][] = [];
for (const [size, seats, seeds] of [
	[128, 2, [1, 2, 3]],
	[128, 3, [4]],
	[128, 4, [5, 6]],
	[256, 2, [1, 2, 3, 11, 12, 13]],
	[256, 3, [7]],
	[256, 4, [8, 9]],
] as const) {
	for (const seed of seeds) {
		const name = `${size} tiles, ${seats} seats, seed ${seed}`;
		lands.push([name, await newLand(seed, size, seats)]);
	}
}

/** Middles of all connected patches of a kind, in pixels of the picture. */
function patches(map: GameMap, kind: Terrain): Point[] {
	const { width, height, terrain } = map;
	const id = TERRAINS.indexOf(kind);
	const seen = new Set<number>();
	const found: Point[] = [];
	for (let start = 0; start < width * height; start++) {
		if (terrain[start] !== id || seen.has(start)) continue;
		seen.add(start);
		const open = [start];
		const sum = { x: 0, y: 0 };
		for (const tile of open) {
			const [x, y] = [tile % width, Math.floor(tile / width)];
			sum.x += x + 0.5;
			sum.y += y + 0.5;
			for (let dy = -1; dy <= 1; dy++) {
				for (let dx = -1; dx <= 1; dx++) {
					if (x + dx < 0 || x + dx >= width) continue;
					const next = tile + dy * width + dx;
					if (terrain[next] !== id || seen.has(next)) continue;
					seen.add(next);
					open.push(next);
				}
			}
		}
		const scale = PICTURE_SIDE / width / open.length;
		found.push({ x: sum.x * scale, y: sum.y * scale });
	}
	return found;
}

const middleOf = (map: GameMap, castle: Point): Point => ({
	x: ((castle.x + 4) * PICTURE_SIDE) / map.width,
	y: ((castle.y + 4) * PICTURE_SIDE) / map.width,
});

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Walls and towers of the drawn castle, without flags and grass. */
const covers = (castle: Point, { x, y }: Point) =>
	Math.abs(x - castle.x) < 46 && y > castle.y - 44 && y < castle.y + 24;

/** The crest that `minimap.ts` draws beside a castle, twice as large as in 448 CSS pixels. */
const isUnderCrest = (castle: Point, { x, y }: Point) =>
	Math.abs(x - castle.x + 58) < 22 && Math.abs(y - castle.y + 34) < 26;

describe.each(lands)("the drawn map of %s", (_, map) => {
	// All seats, as in the choice of a land.
	const castles = (map.starts ?? []).map((start) => middleOf(map, start));
	const plan: LandPlan = planPicture(map, map.starts);

	it("shows every deposit of stone and iron near its place", () => {
		for (const kind of ["stone", "iron"] as const) {
			const signs = plan.rocks.filter((r) => r.isIron === (kind === "iron"));
			const deposits = patches(map, kind);
			expect(signs).toHaveLength(deposits.length);
			const free = [...signs];
			for (const deposit of deposits) {
				free.sort((a, b) => distance(a, deposit) - distance(b, deposit));
				const sign = free.shift() as Point;
				expect(distance(sign, deposit)).toBeLessThan(110);
			}
		}
	});

	it("hides no sign behind a castle, beyond the edge or behind another", () => {
		for (const [i, sign] of plan.rocks.entries()) {
			expect(castles.some((castle) => covers(castle, sign))).toBe(false);
			for (const side of [sign.x, sign.y]) {
				expect(side).toBeGreaterThan(8);
				expect(side).toBeLessThan(PICTURE_SIDE - 8);
			}
			for (const other of plan.rocks.slice(0, i)) {
				expect(distance(sign, other)).toBeGreaterThan(16);
			}
		}
	});

	it("leaves every sign uncovered by the crests of the houses", () => {
		for (const sign of plan.rocks) {
			expect(castles.some((castle) => isUnderCrest(castle, sign))).toBe(false);
		}
	});

	it("sets no grove in front of a sign", () => {
		for (const tree of plan.groves) {
			const nearest = Math.min(...plan.rocks.map((r) => distance(r, tree)));
			expect(nearest).toBeGreaterThan(24);
		}
	});

	it("shows wood beside every castle that has some", () => {
		const woods = patches(map, "forest");
		const trees = [...plan.trees, ...plan.groves];
		for (const castle of castles) {
			const near = woods.filter((wood) => distance(wood, castle) < 80);
			if (near.length === 0) continue;
			const seen = trees.filter((tree) => distance(tree, castle) < 130);
			expect(seen.length).toBeGreaterThanOrEqual(3);
			expect(seen.every((tree) => !covers(castle, tree))).toBe(true);
		}
	});
});
