/**
 * Set spears, run-ups and charges, from `sim.wasm` to the client. Needs `npm run build:sim`.
 * The rules are tested in `tests/sim/research_riders.rs`.
 */
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeFieldCraft } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import type { FromWorker, Snapshot } from "../../src/sim/protocol";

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
	return seen.at(-1);
}

it("reads what each squad does, by its id", () => {
	const words = Int32Array.from([40, 1, 0, 41, 2, 2048, 42, 3, 25]);
	expect(decodeFieldCraft(words)).toEqual(
		new Map([
			[40, { state: "spears", value: 0 }],
			[41, { state: "runUp", value: 2048 }],
			[42, { state: "charge", value: 25 }],
		]),
	);
	expect(decodeFieldCraft(new Int32Array())).toEqual(new Map());
});

it("refuses words of another length and states it does not know", () => {
	expect(() => decodeFieldCraft(Int32Array.from([40, 1]))).toThrow(
		/field craft/,
	);
	expect(() => decodeFieldCraft(Int32Array.from([40, 4, 0]))).toThrow();
	expect(() => decodeFieldCraft(Int32Array.from([40, 0, 0]))).toThrow();
});

it("comes with every snapshot of a match with research and only there", async () => {
	expect((await firstSnapshot(true))?.fieldCraft).toEqual(new Map());
	expect((await firstSnapshot(false))?.fieldCraft).toBeUndefined();
});
