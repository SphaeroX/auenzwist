/**
 * The market rights from `sim.wasm` to the client. Needs `npm run build:sim`. The rule itself is
 * tested in `tests/sim/rights.rs`, the order of the numbers in `tests/sim/rights_recording.rs`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeRights } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	type FromWorker,
	type Houses,
	type Land,
	RIGHT_TAKING_TICKS,
	RIGHT_TERM_TICKS,
	type Snapshot,
} from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");
const LAND: Land = { size: 128, seats: 2 };
const PAIR: Houses = { own: "sturmhut", foe: "binsenfurt" };
/** First step after the peace on "medium". */
const END = 4200;
const FREE = { owner: null, claimant: null, progress: 0, isContested: false };

let engine: Awaited<ReturnType<typeof loadEngine>>;

beforeEach(async () => {
	engine = await loadEngine(wasm);
});

function connected() {
	const messages: FromWorker[] = [];
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => host.receive(message),
		terminate: vi.fn(),
	};
	const host = new SimHost(
		engine,
		(data) => {
			messages.push(data);
			worker.onmessage?.({ data } as MessageEvent<FromWorker>);
		},
		engine,
	);
	const client = createSimClient(worker);
	const seen: Snapshot[] = [];
	client.onSnapshot((snapshot) => seen.push(snapshot));
	return { client, seen, messages };
}

describe("the market rights", () => {
	it("are read as markets and houses", () => {
		const words = [1, 1, -1, 0, 0, -1, 0, 120, 0, 0, 1, 30, 1, 17, 4];
		expect(decodeRights(Int32Array.from(words))).toEqual({
			isOpen: true,
			markets: [
				{ ...FREE, owner: 1 },
				{ ...FREE, claimant: 0, progress: 120 },
				{ owner: 0, claimant: 1, progress: 30, isContested: true },
			],
			held: [17, 4],
		});
	});

	it("are refused in another length", () => {
		expect(() => decodeRights(new Int32Array(14))).toThrow("rights");
	});

	it("take as long as in the simulation", () => {
		const rust = readFileSync("crates/sim/src/rights.rs", "utf8");
		const [, taking] = /TAKING: i32 = (\d+) \* SECOND/.exec(rust) ?? [];
		const [, term] = /TERM: i32 = (\d+) \* MINUTE/.exec(rust) ?? [];
		expect(RIGHT_TAKING_TICKS).toBe(Number(taking) * 10);
		expect(RIGHT_TERM_TICKS).toBe(Number(term) * 600);
	});

	it("reach the client and open with the end of the peace", async () => {
		const { client, seen, messages } = connected();
		const houses = PAIR;
		await client.start({ seed: 9, difficulty: "medium", land: LAND, houses });
		const closed = { isOpen: false, markets: [FREE, FREE, FREE], held: [0, 0] };
		expect(seen.at(-1)?.rights).toEqual(closed);
		for (let tick = 0; tick < END; tick++) engine.tick();
		await client.command({ kind: "answerFeud", a: 2 });
		expect(seen.at(-1)?.tick).toBe(END);
		expect(seen.at(-1)?.rights).toEqual({ ...closed, isOpen: true });
		const last = messages.findLast((message) => message.type === "snapshot");
		expect(last).toHaveProperty("rights.length", 15);
	});

	it("are missing where there are no markets to hold", async () => {
		const { client, seen } = connected();
		await client.start({ seed: 9, difficulty: "medium" });
		expect(seen.at(-1)?.rights).toBeUndefined();
	});
});
