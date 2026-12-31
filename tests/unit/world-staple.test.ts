/** What a landing with a staple shows: a pile for ten pieces, and two rafts one behind the other. */
import { describe, expect, it } from "vitest";
import type { RaftState, StapleState } from "../../src/sim/protocol";
import { raftPlaces } from "../../src/world/rafts";
import { staplePlaces } from "../../src/world/staple-piles";
import { building } from "../support/state";
import { site, tradeSnapshot } from "../support/trade-state";

const sizeOf = () => 2;
const raft = (part: Partial<RaftState> = {}): RaftState => ({
	id: 7,
	owner: 0,
	ware: "wood",
	amount: 20,
	x: 12.5,
	y: 10.5,
	heading: 0,
	ticksLeft: 200,
	...part,
});

describe("two rafts of one landing", () => {
	const places = (rafts: RaftState[]) =>
		raftPlaces(tradeSnapshot({ rafts }), null, 1, sizeOf);

	it("sail one behind the other", () => {
		const [first, second] = places([raft(), raft({ id: 8, ware: "cloth" })]);
		if (!first || !second) throw new Error("two rafts expected");
		expect(first).toMatchObject({ x: 12.5, y: 10.5, ware: "wood" });
		// A raft is eight metres long with its oar, a tile four.
		expect(second.x).toBeCloseTo(12.5);
		expect(first.y - second.y).toBeGreaterThan(1.9);
		expect(first.y - second.y).toBeLessThan(3);
	});

	it("stay where they are when they are of different landings or times", () => {
		for (const other of [{ ticksLeft: 190 }, { owner: 1 }, { x: 14.5 }]) {
			const [, second] = places([raft(), raft({ id: 8, ...other })]);
			expect(second?.y).toBe(10.5);
		}
	});
});

describe("the piles at the jetty", () => {
	const LANDING = 40;
	const rights = (part: Partial<StapleState>) => ({
		exchange: { isOn: false, perThousand: { wood: 1120, stone: 1820 } },
		presets: {} as never,
		pile: 60,
		shares: new Map(),
		staples: new Map([
			[LANDING, { second: null, reserve: 0, piles: [0, 0] as const, ...part }],
		]),
	});
	const places = (part: Partial<StapleState>, angle = 0) =>
		staplePlaces(
			{
				...tradeSnapshot(
					{ sites: new Map([[LANDING, site({ cargo: "wood" })]]) },
					{
						buildings: [
							building({ id: LANDING, kind: "landing", x: 10, y: 20 }),
						],
					},
				),
				tradeRights: rights(part),
			},
			sizeOf,
			() => angle,
		);
	const count = (part: Partial<StapleState>) =>
		places(part).map(({ ware }) => ware);

	it("are one for every ten pieces begun", () => {
		expect(count({})).toEqual([]);
		expect(count({ piles: [4, 0] })).toEqual(["wood"]);
		expect(count({ piles: [60, 0] })).toHaveLength(6);
		expect(count({ second: "cloth", piles: [20, 10] })).toEqual([
			"wood",
			"wood",
			"cloth",
		]);
	});

	it("lie apart on the plot, whichever way it is turned", () => {
		for (const angle of [0, Math.PI / 2, Math.PI]) {
			const all = places({ second: "cloth", piles: [30, 30] }, angle);
			expect(all).toHaveLength(6);
			for (const [i, { x, y }] of all.entries()) {
				expect(x).toBeGreaterThan(10);
				expect(x).toBeLessThan(12);
				expect(y).toBeGreaterThan(20);
				expect(y).toBeLessThan(22);
				for (const other of all.slice(i + 1)) {
					expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(0.3);
				}
			}
		}
	});

	it("are nowhere without research", () => {
		expect(staplePlaces(tradeSnapshot(), sizeOf, () => 0)).toEqual([]);
		expect(staplePlaces(null, sizeOf, () => 0)).toEqual([]);
	});
});
