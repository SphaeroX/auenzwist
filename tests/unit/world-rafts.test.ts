/** Rafts on the river: where they are drawn, what lies on them, which way they will take. */
import { describe, expect, it } from "vitest";
import { FLOW, type RaftState } from "../../src/sim/protocol";
import { raftCourse } from "../../src/world/raft-course";
import { cargoModel, raftModel } from "../../src/world/raft-models";
import { isInFairway, piles, raftPlaces } from "../../src/world/rafts";
import { building } from "../support/state";
import { tradeSnapshot } from "../support/trade-state";
import { riverMap } from "./world-fixtures";

const raft = (rest: Partial<RaftState> = {}): RaftState => ({
	id: 7,
	owner: 0,
	ware: "cloth",
	amount: 10,
	x: 12.5,
	y: 10.5,
	heading: 0,
	ticksLeft: 200,
	...rest,
});
const at = (rafts: RaftState[], rest = {}) => tradeSnapshot({ rafts }, rest);
const sizeOf = () => 2;

describe("rafts between two states", () => {
	it("glide instead of jumping", () => {
		const before = at([raft()]);
		const now = at([raft({ y: 11.5 })]);
		const [half] = raftPlaces(now, before, 0.5, sizeOf);
		expect(half?.x).toBeCloseTo(12.5);
		expect(half?.y).toBeCloseTo(11);
	});

	it("turn the short way round", () => {
		const before = at([raft({ heading: 1000 })]);
		const now = at([raft({ heading: 24 })]);
		const [half] = raftPlaces(now, before, 0.5, sizeOf);
		// Straight on, between a little left and a little right of it.
		expect(half?.cos).toBeCloseTo(1, 2);
		expect(Math.abs(half?.sin ?? 1)).toBeLessThan(0.08);
	});

	it("start where they are when they are new, and are gone when sold", () => {
		const [fresh] = raftPlaces(at([raft()]), at([]), 0.3, sizeOf);
		expect(fresh?.y).toBeCloseTo(10.5);
		expect(raftPlaces(at([]), at([raft()]), 0.3, sizeOf)).toEqual([]);
		expect(raftPlaces(null, null, 0.3, sizeOf)).toEqual([]);
	});

	it("keep clear of the pier they come from", () => {
		const landing = building({ id: 5, kind: "landing", x: 9, y: 10 });
		const near = at([raft({ x: 11.5, y: 11 })], { buildings: [landing] });
		const far = at([raft({ x: 11.5, y: 16 })], { buildings: [landing] });
		expect(raftPlaces(near, null, 1, sizeOf)[0]?.x).toBeGreaterThan(11.9);
		expect(raftPlaces(far, null, 1, sizeOf)[0]?.x).toBeCloseTo(11.5);
	});
});

describe("cargo", () => {
	it("lies in one pile for ten pieces and in two for twenty", () => {
		expect(piles(10)).toHaveLength(1);
		expect(piles(20)).toHaveLength(2);
	});

	it("shows the ware, one like no other", () => {
		const wares = [
			"wood",
			"stone",
			"iron",
			"grain",
			"flour",
			"flax",
			"cloth",
			"tools",
			"arms",
		] as const;
		const seen = wares.map((ware) => {
			const { positions, colors } = cargoModel(ware);
			return `${positions.length}/${colors.slice(0, 3).join()}`;
		});
		expect(new Set(seen).size).toBe(wares.length);
	});

	it("floats: the logs reach into the water, the deck is above it", () => {
		const { positions, indices, details } = raftModel();
		const heights = positions.filter((_, i) => i % 3 === 1);
		expect(Math.min(...heights)).toBeLessThan(0);
		expect(Math.max(...heights)).toBeGreaterThan(1.5);
		expect(indices.length / 3).toBeLessThan(1500);
		// The man at the oar wears the colour of his lord.
		expect(Math.max(...details.filter((_, i) => i % 4 === 3))).toBe(1);
	});
});

describe("way of a raft", () => {
	const south = FLOW.courses.findIndex(([x, y]) => x === 0 && y > 0) + 1;
	const river = () => {
		const map = riverMap();
		const flow = new Uint8Array(map.width * map.height).fill(FLOW.dry);
		for (let y = 0; y < map.height; y++) {
			for (let x = 11; x <= 13; x++) flow[y * map.width + x] = south;
		}
		return { ...map, flow };
	};

	it("follows the water from the best tile at the landing", () => {
		const course = raftCourse(river(), { x: 9, y: 4 }, 2);
		expect(course?.[0]).toEqual({ x: 11, y: 3 });
		expect(course?.[1]).toEqual({ x: 11, y: 4 });
	});

	it("does not exist away from the water", () => {
		expect(raftCourse(river(), { x: 3, y: 4 }, 2)).toBeNull();
	});
});

describe("vessels that lie in the way of the rafts", () => {
	// Straight south through the column 12.
	const land = riverMap(48);
	const flow = new Uint8Array(land.width * land.height).fill(FLOW.dry);
	const south = FLOW.courses.findIndex(([dx, dy]) => dx === 0 && dy === 1) + 1;
	for (let y = 0; y < land.height; y++) flow[y * land.width + 12] = south;
	const map = { ...land, flow };
	const landing = building({ id: 5, kind: "landing", x: 10, y: 10 });
	const middle = { x: 12, y: 18 };
	const lying = (at: { x: number; y: number }, off = 0) => ({
		x: at.x + 0.5 + off,
		y: at.y + 0.5,
		sin: 0,
		cos: 1,
		halfLength: 1.5,
		halfWidth: 0.5,
	});

	it("leave as soon as a landing stands", () => {
		expect(isInFairway(lying(middle), [landing], map, sizeOf)).toBe(true);
		expect(isInFairway(lying(middle), [], map, sizeOf)).toBe(false);
	});

	it("stay when the rafts pass far off or never come by", () => {
		expect(isInFairway(lying(middle, 12), [landing], map, sizeOf)).toBe(false);
		const mill = building({ id: 6, kind: "mill", x: 10, y: 10 });
		expect(isInFairway(lying(middle), [mill], map, sizeOf)).toBe(false);
	});
});
