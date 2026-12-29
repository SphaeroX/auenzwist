/**
 * Matches with houses from `sim.wasm` to the client of the worker. Needs `npm run build:sim`.
 * The lineup itself is tested in `tests/sim/duel.rs`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	type FromWorker,
	HOUSES,
	type Houses,
	type Land,
} from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");
const LAND: Land = { size: 128, seats: 2 };
const PAIR: Houses = { own: "binsenfurt", foe: "sturmhut" };

let engine: Awaited<ReturnType<typeof loadEngine>>;

beforeEach(async () => {
	engine = await loadEngine(wasm);
});

/** The real simulation behind the client, without a worker in between. */
function connected() {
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
	return createSimClient(worker);
}

describe("a match with houses", () => {
	it("knows both houses in its save", () => {
		const saves = new Set<string>();
		for (const own of HOUSES) {
			for (const foe of HOUSES) {
				if (own === foe) continue;
				engine.create(3, 1, LAND, { own, foe });
				saves.add(engine.save().join());
			}
		}
		engine.create(3, 1, LAND);
		saves.add(engine.save().join());
		expect(saves.size).toBe(13);
	});

	it("comes back from a save and goes on the same", async () => {
		const client = connected();
		await client.start({
			seed: 9,
			difficulty: "hard",
			land: LAND,
			houses: PAIR,
		});
		for (let tick = 0; tick < 600; tick++) engine.tick();
		const save = await client.save();
		for (let tick = 0; tick < 300; tick++) engine.tick();
		const later = engine.save();
		await client.load(save);
		expect(engine.save()).toEqual(save);
		for (let tick = 0; tick < 300; tick++) engine.tick();
		expect(engine.save()).toEqual(later);
	});

	it("starts with the houses that the client asked for", async () => {
		const client = connected();
		await client.start({
			seed: 9,
			difficulty: "easy",
			land: LAND,
			houses: PAIR,
		});
		const started = engine.save();
		engine.create(9, 0, LAND, PAIR);
		expect(started).toEqual(engine.save());
		engine.create(9, 0, LAND);
		expect(started).not.toEqual(engine.save());
	});

	it("does not begin with the same or an unknown house, nor on an impossible land", () => {
		engine.create(1, 0, LAND, PAIR);
		const before = engine.save();
		const twice: Houses = { own: "garbenau", foe: "garbenau" };
		expect(() => engine.create(2, 0, LAND, twice)).toThrow("garbenau");
		const unknown = { own: "nobody", foe: "garbenau" } as unknown as Houses;
		expect(() => engine.create(2, 0, LAND, unknown)).toThrow("nobody");
		const land = { size: 100, seats: 2 } as unknown as Land;
		expect(() => engine.create(2, 0, land, PAIR)).toThrow("100");
		// The first land knows no houses.
		expect(() => engine.create(2, 0, undefined, PAIR)).toThrow("land");
		expect(engine.save()).toEqual(before);
	});

	it("answers 1 for an impossible land and 2 for impossible houses", async () => {
		const { instance } = await WebAssembly.instantiate(wasm);
		const begin = instance.exports.sim_new_houses as (
			...args: number[]
		) => number;
		expect(begin(1, 0, 128, 2, 0, 1)).toBe(0);
		expect(begin(1, 0, 100, 2, 0, 1)).toBe(1);
		for (const [house, foe] of [
			[2, 2],
			[-1, 1],
			[0, 4],
		] as const) {
			expect(begin(1, 0, 128, 2, house, foe)).toBe(2);
		}
	});
});
