import { describe, expect, it } from "vitest";
import {
	BUILDINGS,
	type BuildingKind,
	METERS_PER_TILE,
} from "../../src/sim/protocol";
import { buildingModel } from "../../src/world/building-models";
import { DARK } from "../../src/world/building-parts";
import { createGround, MARGIN } from "../../src/world/ground";
import { groundSteps, paintGround } from "../../src/world/ground-paint";
import { clothOf } from "../../src/world/houses";
import { spreadLabels } from "../../src/world/labels";
import type { ModelMesh, Vec3 } from "../../src/world/model-builder";
import { broadleafModel } from "../../src/world/nature-models";
import { arrowModel } from "../../src/world/site-models";
import { finishSlowly } from "../../src/world/steps";
import { layerIndex } from "../../src/world/surface-layers";
import { layerSteps, paintLayers } from "../../src/world/surface-textures";
import { layOutWays, paintWays } from "../../src/world/ways";
import { WEAR_SIZE } from "../../src/world/wear";
import { riverMap } from "./world-fixtures";

const corner = ({ positions: p, indices }: ModelMesh, i: number): Vec3 => {
	const at = (indices[i] ?? 0) * 3;
	return [p[at] ?? 0, p[at + 1] ?? 0, p[at + 2] ?? 0];
};
const minus = (a: Vec3, b: Vec3): Vec3 => [
	a[0] - b[0],
	a[1] - b[1],
	a[2] - b[2],
];
const cross = (a: Vec3, b: Vec3): Vec3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Nearest triangle along the unit vector `ray`: distance and first vertex. */
function hit(
	mesh: ModelMesh,
	from: Vec3,
	ray: Vec3,
	only?: (vertex: number) => boolean,
) {
	let far = Number.POSITIVE_INFINITY;
	let vertex = -1;
	for (let t = 0; t < mesh.indices.length; t += 3) {
		if (only && !only(mesh.indices[t] ?? 0)) continue;
		const a = corner(mesh, t);
		const u = minus(corner(mesh, t + 1), a);
		const v = minus(corner(mesh, t + 2), a);
		const h = cross(ray, v);
		const det = dot(u, h);
		if (Math.abs(det) < 1e-9) continue;
		const s = minus(from, a);
		const q = cross(s, u);
		const [f, g] = [dot(s, h) / det, dot(ray, q) / det];
		const distance = dot(v, q) / det;
		if (f < 0 || g < 0 || f + g > 1 || distance <= 0 || distance >= far) {
			continue;
		}
		far = distance;
		vertex = mesh.indices[t] ?? 0;
	}
	return { far, vertex };
}

const layerOf = ({ details }: ModelMesh, vertex: number) =>
	details[vertex * 4 + 2];

describe("trees seen from afar", () => {
	it("are made of many small leaf clusters, but stay cheap", () => {
		const mesh = broadleafModel(false);
		const leaves = layerIndex("leaves");
		let widest = 0;
		let clusters = 0;
		for (let from = 0; from < mesh.positions.length / 3; from += 5) {
			while (layerOf(mesh, from) !== leaves) from++;
			clusters++;
			const points = Array.from({ length: 5 }, (_, i): Vec3 => {
				const at = (from + i) * 3;
				const [x = 0, y = 0, z = 0] = mesh.positions.subarray(at, at + 3);
				return [x, y, z];
			});
			for (const a of points) {
				for (const b of points)
					widest = Math.max(widest, Math.hypot(...minus(a, b)));
			}
		}
		expect(clusters).toBeGreaterThanOrEqual(80);
		expect(widest).toBeLessThan(2.2);
		expect(mesh.indices.length / 3).toBeLessThan(340);
	});
});

describe("ford", () => {
	const map = { ...riverMap(), castles: [] };
	const size = 1408;
	const perTile = size / (map.width + 2 * MARGIN);
	const pixels = paintGround(createGround(map), size);
	const green = (x: number, y: number) => {
		const at = (n: number) => Math.floor((n + MARGIN) * perTile);
		return pixels[(at(y) * size + at(x)) * 4] ?? 0;
	};

	it("runs out into the river bed without a straight edge", () => {
		// The row of tiles 16 is the ford; its upper edge lies at y = 16.
		let step = 0;
		let count = 0;
		for (let x = 11.6; x < 13.4; x += 1 / perTile) {
			step += green(x, 16 + 0.5 / perTile) - green(x, 16 - 0.5 / perTile);
			count++;
		}
		expect(Math.abs(step / count)).toBeLessThan(12);
	});

	it("still shows gravel in the middle", () => {
		expect(green(12.5, 16.5)).toBeGreaterThan(green(12.5, 12.5) + 25);
	});
});

describe("tower", () => {
	it("shows its whole door, high above the ground", () => {
		const { mesh } = buildingModel("tower", 2, 0);
		const planks = layerIndex("planks");
		let best = 0;
		for (let x = -2; x <= 2; x += 0.1) {
			let free = 0;
			for (let y = 2.05; y < 6; y += 0.1) {
				const { far, vertex } = hit(mesh, [x, y, 9], [0, 0, -1]);
				if (9 - far < 2.6 && layerOf(mesh, vertex) === planks) free += 0.1;
			}
			best = Math.max(best, free);
		}
		expect(best).toBeGreaterThan(1.4);
	});
});

describe("openings of the castle", () => {
	it("lie on the wall and are covered by nothing", () => {
		const { mesh } = buildingModel("castle", 4, 0);
		const dark = DARK.color ?? [0, 0, 0];
		const isDarkAt = (vertex: number) =>
			dark.every(
				(value, i) =>
					Math.abs((mesh.colors[vertex * 4 + i] ?? 0) - value) < 1e-3,
			);
		const isRubble = (vertex: number) =>
			layerOf(mesh, vertex) === layerIndex("rubble");
		const troubles: string[] = [];
		for (let t = 0; t < mesh.indices.length; t += 3) {
			const v = mesh.indices[t] ?? 0;
			const isDark = isDarkAt(v);
			const normal: Vec3 = [
				mesh.normals[v * 3] ?? 0,
				mesh.normals[v * 3 + 1] ?? 0,
				mesh.normals[v * 3 + 2] ?? 0,
			];
			const [a, b, c] = [0, 1, 2].map((i) => corner(mesh, t + i)) as [
				Vec3,
				Vec3,
				Vec3,
			];
			const area = Math.hypot(...cross(minus(b, a), minus(c, a))) / 2;
			if (!isDark || Math.abs(normal[1]) > 0.1 || area < 0.06) continue;
			const at = (share: number): Vec3 =>
				[0, 1, 2].map(
					(i) =>
						((a[i] ?? 0) + (b[i] ?? 0) + (c[i] ?? 0)) / 3 +
						(normal[i] ?? 0) * share,
				) as unknown as Vec3;
			// Only what looks outwards; the yard is full of roofs and stairs.
			const place = at(0);
			if (dot([place[0], 0, place[2]], normal) < 5) continue;
			const { far: front, vertex } = hit(mesh, at(0.01), normal);
			// The two bars of a cross-shaped slit may cover each other.
			if (vertex >= 0 && isDarkAt(vertex)) continue;
			const back: Vec3 = [-normal[0], 0, -normal[2]];
			const wall = hit(mesh, at(0.01), back, isRubble).far;
			// Rear of a bar whose other side is seen: nobody looks at this one.
			const isBar = hit(mesh, at(-0.01), back, isDarkAt).far < 0.2;
			if (isBar && hit(mesh, at(-0.25), back).far > 1) continue;
			if (front < 0.3 || wall > 0.16) {
				troubles.push(place.map((n) => n.toFixed(1)).join("/"));
			}
		}
		expect(troubles).toEqual([]);
	});
});

describe("crests", () => {
	it("hang free on the front of everything that belongs to the lord", () => {
		for (const kind of ["castle", "tower", "barracks"] as const) {
			const size = { castle: 4, tower: 2, barracks: 3 }[kind];
			const { mesh, crests } = buildingModel(kind, size, 0);
			expect(crests.length, kind).toBeGreaterThan(0);
			for (const { x, y, z } of crests) {
				expect(hit(mesh, [x, y, z], [0, 0, 1]).far, kind).toBeGreaterThan(2);
				const { far, vertex } = hit(mesh, [x, y, z], [0, 0, -1]);
				expect(far, kind).toBeLessThan(0.12);
				expect(mesh.details[vertex * 4 + 3], kind).toBe(1);
			}
		}
	});
});

describe("work places", () => {
	it.each(["quarry", "ironMine"] as const)(
		"%s stands on the ground and not on a square plate",
		(kind: BuildingKind) => {
			expect(BUILDINGS).toContain(kind);
			const { mesh } = buildingModel(kind, 2, 0);
			const edge = METERS_PER_TILE - 0.5;
			for (const [x, z] of [
				[edge, edge],
				[-edge, edge],
				[edge, -edge],
			] as const) {
				expect(hit(mesh, [x, 9, z], [0, -1, 0]).far).toBeGreaterThan(9.2);
			}
		},
	);
});

describe("house colors", () => {
	it("are those of the crests from near and lighter from afar", () => {
		const crests = [
			[0x26, 0x3a, 0x50],
			[0x5e, 0x21, 0x1b],
		] as const;
		for (const [owner, crest] of crests.entries()) {
			const near = clothOf(owner, 0);
			for (const [i, value] of crest.entries()) {
				expect((near[i] ?? 0) * 255).toBeCloseTo(value, 0);
			}
			const sum = (color: readonly number[]) =>
				color.reduce((total, value) => total + value);
			expect(sum(clothOf(owner, 300))).toBeGreaterThan(sum(near) * 1.25);
		}
	});
});

describe("arrows", () => {
	it("are as long as real ones", () => {
		const { positions } = arrowModel();
		const along = positions.filter((_, i) => i % 3 === 2);
		const length = Math.max(...along) - Math.min(...along);
		expect(length).toBeGreaterThan(0.8);
		expect(length).toBeLessThan(1.1);
	});
});

describe("ways", () => {
	const ground = createGround(riverMap(48));
	const ways = layOutWays(ground, 4);

	it("lead from every castle to every crossing, on dry land", () => {
		// Two castles, one bridge and one ford.
		expect(ways.length).toBe(4);
		for (const way of ways) {
			const [last] = way.slice(-1);
			const first = way[0];
			if (!first || !last) throw new Error("empty way");
			expect(Math.hypot(first.x - last.x, first.y - last.y)).toBeGreaterThan(5);
			for (const { x, y } of way) {
				expect(ground.terrainAt(x, y)).not.toBe("water");
			}
		}
	});

	it("are trodden, but paint nothing beside them", () => {
		const pixels = new Uint8Array(WEAR_SIZE * WEAR_SIZE * 4);
		paintWays(pixels, ground, ways);
		const at = (x: number, y: number) => {
			const scale = WEAR_SIZE / (ground.map.width + 2 * MARGIN);
			const column = Math.floor((x + MARGIN) * scale);
			const row = Math.floor((y + MARGIN) * scale);
			return pixels[(row * WEAR_SIZE + column) * 4] ?? 0;
		};
		const middle = ways[0]?.[Math.floor((ways[0]?.length ?? 0) / 2)];
		if (!middle) throw new Error("no way");
		const around = [-0.4, 0, 0.4].flatMap((dx) =>
			[-0.4, 0, 0.4].map((dy) => at(middle.x + dx, middle.y + dy)),
		);
		expect(Math.max(...around)).toBeGreaterThan(90);
		expect(at(2, 40)).toBe(0);
		for (const way of ways) {
			const end = way[way.length - 1];
			if (end && ground.terrainAt(end.x, end.y) === "ford") {
				expect(at(end.x, end.y)).toBeLessThan(20);
			}
		}
	});
});

describe("signs of squads", () => {
	it("move apart until none covers another, and stay near their squad", () => {
		const labels = [
			{ x: 100, y: 100 },
			{ x: 104, y: 102 },
			{ x: 110, y: 98 },
			{ x: 400, y: 100 },
		];
		const spread = spreadLabels(labels, 34, 50);
		expect(spread[3]).toEqual({ x: 400, y: 100 });
		for (const [i, a] of spread.entries()) {
			for (const b of spread.slice(i + 1)) {
				const isApart = Math.abs(a.x - b.x) > 33 || Math.abs(a.y - b.y) > 49;
				expect(isApart).toBe(true);
			}
			const from = labels[i];
			if (!from) throw new Error("no label");
			expect(Math.hypot(a.x - from.x, a.y - from.y)).toBeLessThan(80);
		}
	});

	it("find room even for eight squads in one place", () => {
		const labels = Array.from({ length: 8 }, (_, i) => ({
			x: 100 + (i % 3) * 5,
			y: 100 + (i % 2) * 6 + i * 0.1,
		}));
		const spread = spreadLabels(labels, 34, 50);
		for (const [i, a] of spread.entries()) {
			for (const b of spread.slice(i + 1)) {
				expect(Math.abs(a.x - b.x) > 30 || Math.abs(a.y - b.y) > 44).toBe(true);
			}
		}
	});

	it("do not tremble when squads change their order in the list", () => {
		const labels = [
			{ x: 100, y: 100 },
			{ x: 104, y: 102 },
		];
		const [a, b] = spreadLabels(labels, 34, 50);
		const [c, d] = spreadLabels([...labels].reverse(), 34, 50);
		expect([a, b]).toEqual([d, c]);
	});
});

describe("start of a match", () => {
	it("paints in many short steps and comes to the same pictures", async () => {
		const ground = createGround(riverMap());
		let pauses = 0;
		const pause = async () => {
			pauses++;
		};
		expect(await finishSlowly(groundSteps(ground, 512), pause)).toEqual(
			paintGround(ground, 512),
		);
		expect(pauses).toBeGreaterThanOrEqual(12);
		pauses = 0;
		expect(await finishSlowly(layerSteps(32), pause)).toEqual(paintLayers(32));
		expect(pauses).toBeGreaterThanOrEqual(12);
	});
});
