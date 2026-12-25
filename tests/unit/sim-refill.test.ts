import { describe, expect, it } from "vitest";
import { decodeSnapshot } from "../../src/sim/decode";
import type { Engine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	type FromWorker,
	PLAYER,
	PROTOCOL_VERSION,
	REASONS,
	type TroopDefinition,
} from "../../src/sim/protocol";
import { refillCost } from "../../src/sim/refill";

const squad = (id: number) => [
	...[id, 0, 0, 2048, 1536, 4, 12, 300, 60, 0, 2048, 1536, 0],
];

const snapshot = (refills: number[]) =>
	Int32Array.from([
		...[PROTOCOL_VERSION, 77, -1, 1, 0, 2, 0, 0, 1, -1],
		...Array.from({ length: PLAYER.stride }, () => 0),
		...squad(4),
		...squad(9),
		...[5, 1, 512, 1024, 60],
		...refills,
	]);

describe("running refills", () => {
	it("are attached to their squad", () => {
		const missing = REASONS.indexOf("notEnoughGoods");
		const { squads, events } = decodeSnapshot(
			snapshot([4, 250, 0, 9, 1000, missing]),
		);
		expect(events).toHaveLength(1);
		expect(squads.map((s) => s.refill)).toEqual([
			{ progress: 0.25, waitsFor: null },
			{ progress: 1, waitsFor: "notEnoughGoods" },
		]);
	});

	it("are missing on all other squads", () => {
		expect(decodeSnapshot(snapshot([])).squads[0]?.refill).toBeUndefined();
		const { squads } = decodeSnapshot(snapshot([9, 0, 0]));
		expect(squads[0]?.refill).toBeUndefined();
		expect(squads[1]?.refill).toEqual({ progress: 0, waitsFor: null });
	});

	it("must be complete", () => {
		expect(() => decodeSnapshot(snapshot([9, 0]))).toThrow(/length/);
	});
});

describe("commands for squads", () => {
	it("reach the simulation with their numbers", () => {
		const calls: number[][] = [];
		const engine = {
			command: (...call: number[]) => {
				calls.push(call);
				return REASONS.indexOf("squadFull");
			},
			snapshot: () => snapshot([]),
		} as unknown as Engine;
		const sent: FromWorker[] = [];
		const host = new SimHost(engine, (message) => sent.push(message));
		host.receive({
			type: "command",
			request: 1,
			command: { kind: "refill", a: 4 },
		});
		host.receive({
			type: "command",
			request: 2,
			command: { kind: "merge", a: 4, b: 9 },
		});
		host.receive({
			type: "command",
			request: 3,
			command: { kind: "dismiss", a: 4 },
		});
		expect(calls).toEqual([
			[0, 13, 4, 0, 0, 0],
			[0, 14, 4, 9, 0, 0],
			[0, 15, 4, 0, 0, 0],
		]);
		expect(sent[0]).toEqual({
			type: "answer",
			request: 1,
			reason: "squadFull",
		});
	});
});

describe("refillCost", () => {
	const spearman = {
		figures: 12,
		cost: { wood: 30, stone: 0, iron: 0, food: 20, coins: 15 },
	} as TroopDefinition;

	it("is the share of the missing men, rounded like in the simulation", () => {
		expect(refillCost(spearman, 0)).toEqual(spearman.cost);
		expect(refillCost(spearman, 5)).toEqual({
			wood: 18,
			stone: 0,
			iron: 0,
			food: 12,
			coins: 9,
		});
		expect(refillCost(spearman, 12)).toEqual({
			wood: 0,
			stone: 0,
			iron: 0,
			food: 0,
			coins: 0,
		});
	});
});
