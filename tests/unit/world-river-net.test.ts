/** Rivers with feeders and lakes: current, surface in chunks and what floats on it. */
import { describe, expect, it } from "vitest";
import { FLOW } from "../../src/sim/protocol";
import { createGround, MARGIN } from "../../src/world/ground";
import { waterChunks, waterMesh } from "../../src/world/land-mesh";
import { createRiver } from "../../src/world/river";
import { layOutBoats } from "../../src/world/scenery";
import { newLand } from "../support/new-land";
import { riverMap } from "./world-fixtures";

const lands = [
	await newLand(1),
	await newLand(2),
	await newLand(7, 128, 4),
	await newLand(3, 256, 3),
].map((map) => {
	const ground = createGround(map, 8);
	return { map, ground, river: createRiver(ground) };
});

describe("the current of a new land", () => {
	it("runs with the course of the simulation", () => {
		for (const { map, river } of lands) {
			let with_ = 0;
			let all = 0;
			for (let y = 0; y < map.height; y++) {
				for (let x = 0; x < map.width; x++) {
					const course = map.flow?.[y * map.width + x] ?? 0;
					const [dx, dy] = FLOW.courses[course - 1] ?? [0, 0];
					if (dx === 0 && dy === 0) continue;
					all++;
					const step =
						river.along(x + 0.5 + dx, y + 0.5 + dy) -
						river.along(x + 0.5, y + 0.5);
					if (step > 0) with_++;
				}
			}
			expect(all).toBeGreaterThan(200);
			expect(with_ / all).toBeGreaterThan(0.97);
		}
	});

	it("shows waves of nearly the same size everywhere", () => {
		for (const { map, river } of lands) {
			let odd = 0;
			let wet = 0;
			for (let y = 1; y < map.height - 1; y++) {
				for (let x = 1; x < map.width - 1; x++) {
					if (!river.isWet(x, y)) continue;
					wet++;
					const [px, py] = [x + 0.5, y + 0.5];
					for (const read of [river.along, river.across]) {
						const steep = Math.hypot(
							read(px + 0.5, py) - read(px - 0.5, py),
							read(px, py + 0.5) - read(px, py - 0.5),
						);
						if (steep < 0.35 || steep > 2) odd++;
					}
				}
			}
			expect(odd / wet / 2).toBeLessThan(0.08);
		}
	});

	it("counts from zero on", () => {
		for (const { map, river } of lands) {
			for (let y = 0; y < map.height; y += 3) {
				for (let x = 0; x < map.width; x += 3) {
					expect(river.along(x, y)).toBeGreaterThanOrEqual(0);
				}
			}
		}
	});
});

describe("the surface of the water", () => {
	it("lies in chunks that cover every wet tile once", () => {
		for (const { map, ground, river } of lands) {
			const chunks = waterChunks(ground, river);
			const covered = new Map<string, number>();
			for (const { mesh, x, z, radius } of chunks) {
				expect(mesh.positions.length / 3).toBeLessThan(65_536);
				for (let i = 0; i < mesh.indices.length; i += 6) {
					const at = (mesh.indices[i] as number) * 3;
					const [px, pz] = [
						mesh.positions[at] ?? 0,
						mesh.positions[at + 2] ?? 0,
					];
					expect(Math.hypot(px - x, pz - z)).toBeLessThanOrEqual(radius + 1e-3);
					const key = `${px},${pz}`;
					covered.set(key, (covered.get(key) ?? 0) + 1);
				}
			}
			expect(Math.max(...covered.values())).toBe(1);
			for (let y = 0; y < map.height; y++) {
				for (let x = 0; x < map.width; x++) {
					if (river.isWet(x, y))
						expect(covered.has(`${x * 4},${y * 4}`)).toBe(true);
				}
			}
		}
	});

	it("is the same as in one piece", () => {
		const ground = createGround(riverMap());
		const river = createRiver(ground);
		const whole = waterMesh(ground, river).indices.length;
		const parts = waterChunks(ground, river);
		expect(parts.length).toBeGreaterThan(1);
		expect(parts.reduce((sum, { mesh }) => sum + mesh.indices.length, 0)).toBe(
			whole,
		);
	});

	it("runs on beyond the edge of the land", () => {
		const [{ map, ground, river }] = lands as [(typeof lands)[number]];
		const edge = Array.from({ length: map.width }, (_, i) => i);
		const leaves = edge.some(
			(i) =>
				(river.isWet(i, 0) && ground.bedAt(i + 0.5, -MARGIN / 2) < 0) ||
				(river.isWet(i, map.height - 1) &&
					ground.bedAt(i + 0.5, map.height + MARGIN / 2) < 0) ||
				(river.isWet(0, i) && ground.bedAt(-MARGIN / 2, i + 0.5) < 0) ||
				(river.isWet(map.width - 1, i) &&
					ground.bedAt(map.width + MARGIN / 2, i + 0.5) < 0),
		);
		expect(leaves).toBe(true);
	});
});

describe("boats on a new land", () => {
	it("float, and the fisherman never leaps from one arm to another", () => {
		for (const { ground, river } of lands) {
			const boats = layOutBoats(ground, river);
			expect(boats.mill).not.toBeNull();
			const { course } = boats;
			if (!course) continue;
			for (let at = 0; at < course.length; at += 0.2) {
				const here = course.at(at);
				const next = course.at(at + 0.2);
				expect(ground.terrainAt(here.x, here.y)).toBe("water");
				expect(Math.hypot(next.x - here.x, next.y - here.y)).toBeLessThan(0.6);
			}
		}
	});
});
