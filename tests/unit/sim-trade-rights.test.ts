/**
 * What the player set for market order, staple and exchange, from `sim.wasm` to the client.
 * Needs `npm run build:sim`. The rules are tested in `tests/sim/research_*.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeTradeRights } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	COMMANDS,
	type FromWorker,
	type Snapshot,
	WARES,
} from "../../src/sim/protocol";
import { goods } from "../support/state";

const SETUP = {
	seed: 9,
	difficulty: "easy",
	land: { size: 128, seats: 2 },
	houses: { own: "sturmhut", foe: "binsenfurt" },
} as const;

async function firstSnapshot(research: boolean) {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => host.receive(message),
		terminate: vi.fn(),
	};
	const host = new SimHost(
		engine,
		(data) => worker.onmessage?.({ data } as MessageEvent<FromWorker>),
		engine,
	);
	const client = createSimClient(worker);
	const seen: Snapshot[] = [];
	client.onSnapshot((snapshot) => seen.push(snapshot));
	await client.start({ ...SETUP, ...(research && { research }) });
	return { client, snapshot: seen.at(-1) };
}

/** Wood is sold, iron bought; one landing with two wares, one with none; two sites with coins. */
const WORDS = [
	...[1, 1120, 1820, 60],
	...WARES.flatMap((ware) =>
		ware === "wood" ? [2, -1, 100] : ware === "iron" ? [1, 0, 60] : [0, 0, 0],
	),
	...[2, 40, WARES.indexOf("cloth"), 10, 20, 10, 41, -1, 0, 60, 0],
	...[2, 50, 0, 16, 30, 51, 5, 0, 6],
];

describe("the trade rights", () => {
	it("have their orders", () => {
		const { preset, staple, exchange } = COMMANDS;
		expect([preset, staple, exchange]).toEqual([36, 37, 39]);
	});

	it("are read with presets, staples and coins of the sites", () => {
		const rights = decodeTradeRights(Int32Array.from(WORDS));
		expect(rights.presets.wood).toEqual({
			isSale: true,
			steps: -1,
			stock: 100,
		});
		expect(rights.presets.iron).toEqual({ isSale: false, steps: 0, stock: 60 });
		expect(rights.presets.stone).toBeNull();
		expect(rights.exchange).toEqual({
			isOn: true,
			perThousand: { wood: 1120, stone: 1820 },
		});
		expect(rights.pile).toBe(60);
		expect(rights.staples.get(40)).toEqual({
			second: "cloth",
			reserve: 10,
			piles: [20, 10],
		});
		expect(rights.staples.get(41)).toEqual({
			second: null,
			reserve: 0,
			piles: [60, 0],
		});
		expect(rights.shares.get(50)).toEqual(goods({ stone: 16, coins: 30 }));
		expect(rights.shares.get(51)).toEqual(goods({ wood: 5, coins: 6 }));
	});

	it("refuses words of another length", () => {
		expect(() => decodeTradeRights(Int32Array.from([...WORDS, 0]))).toThrow(
			/trade rights/,
		);
		expect(() =>
			decodeTradeRights(Int32Array.from(WORDS.slice(0, -1))),
		).toThrow(/trade rights/);
	});

	it("come with every snapshot of a match with research and only there", async () => {
		const { client, snapshot } = await firstSnapshot(true);
		expect(snapshot?.tradeRights).toMatchObject({
			exchange: { isOn: false, perThousand: { wood: 1120, stone: 1820 } },
			pile: 60,
			staples: new Map(),
			shares: new Map(),
		});
		expect(snapshot?.tradeRights?.presets.wood).toBeNull();
		const order = { kind: "exchange", a: 1 } as const;
		expect(await client.command(order)).toBe("notResearched");
		expect((await firstSnapshot(false)).snapshot?.tradeRights).toBeUndefined();
	});
});
