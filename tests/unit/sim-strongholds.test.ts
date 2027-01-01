/**
 * Portcullises, masons and moats, from `sim.wasm` to the client. Needs `npm run build:sim`.
 * The rules are tested in `tests/sim/research_portcullis.rs`, `_mending.rs` and `_moat.rs`.
 */
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeStrongholds } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	COMMANDS,
	EVERY_LINE,
	EVERY_REASON,
	type FromWorker,
	type Snapshot,
} from "../../src/sim/protocol";
import { goods } from "../support/state";

const SETUP = {
	seed: 9,
	difficulty: "easy",
	land: { size: 128, seats: 2 },
	houses: { own: "sturmhut", foe: "binsenfurt" },
} as const;

async function begin(research: boolean) {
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
	return { client, first: seen.at(-1) };
}

const tile = (x: number, y: number) => y * 128 + x;

it("reads gates, damaged pieces and moats", () => {
	const ready = EVERY_REASON.indexOf("notReady");
	const near = EVERY_REASON.indexOf("enemyNear");
	const words = [
		...[200, 4, 20, 128],
		...[1, 31, 120, ready, 3],
		...[2, 32, near, 33, 0],
		...[1, 50, 1, 700, 40, 2, tile(30, 41), tile(31, 41)],
	];
	expect(decodeStrongholds(Int32Array.from(words))).toEqual({
		gateRestTicks: 200,
		moatPrice: goods({ wood: 4 }),
		gates: new Map([[31, { rest: 120, answer: "notReady", thrown: 3 }]]),
		damaged: new Map([
			[32, "enemyNear"],
			[33, "ok"],
		]),
		moats: [
			{
				id: 50,
				owner: 1,
				line: "moat",
				begunTick: 700,
				buildTicks: 40,
				tiles: [
					{ x: 30, y: 41 },
					{ x: 31, y: 41 },
				],
			},
		],
	});
});

it("refuses words of another length", () => {
	for (const words of [
		[200, 4, 20, 128, 0, 0],
		[200, 4, 20, 128, 0, 0, 0, 7],
		[],
	]) {
		expect(() => decodeStrongholds(Int32Array.from(words))).toThrow(
			/strongholds/,
		);
	}
});

it("comes with every snapshot of a match with research and only there", async () => {
	expect((await begin(true)).first?.strongholds).toEqual({
		gateRestTicks: 200,
		moatPrice: goods({ wood: 4 }),
		gates: new Map(),
		damaged: new Map(),
		moats: [],
	});
	expect((await begin(false)).first?.strongholds).toBeUndefined();
});

it("asks for moats and orders them by the ids of the simulation", async () => {
	expect(EVERY_LINE).toEqual(["way", "palisade", "wall", "moat"]);
	expect(COMMANDS.dropGate).toBe(42);
	expect(COMMANDS.buildMoat).toBe(43);
	const { client } = await begin(true);
	const at = { x: 40, y: 40 };
	expect((await client.planLine("moat", at, at)).reason).toBe("notResearched");
	const drop = client.command({ kind: "dropGate", a: 1 });
	expect(await drop).toBe("notResearched");
});
