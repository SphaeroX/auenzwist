/**
 * Playing a save again and telling how a match was set up, from `sim.wasm` to the client of the
 * worker. Needs `npm run build:sim`. What counts as honest is tested in `tests/sim/save_prove.rs`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	createSimClient,
	SaveRefused,
	type WorkerLike,
} from "../../src/sim/client";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	COMMANDS,
	type FromWorker,
	type Houses,
	type Land,
	type MatchSetup,
	SAVE_PROBLEMS,
	SNAPSHOT_HEADER,
	type Snapshot,
} from "../../src/sim/protocol";
import { fromOtherRules } from "../support/save-words";

const wasm = readFileSync("src/sim/generated/sim.wasm");
const LAND: Land = { size: 128, seats: 2 };
const PAIR: Houses = { own: "binsenfurt", foe: "sturmhut" };
/** Too large for a signed word. */
const SEED = 4_000_000_000;
const SETUP: MatchSetup = {
	seed: SEED,
	difficulty: "hard",
	land: LAND,
	houses: PAIR,
};

let engine: Awaited<ReturnType<typeof loadEngine>>;

beforeEach(async () => {
	engine = await loadEngine(wasm);
});

const run = (ticks: number) => {
	for (let tick = 0; tick < ticks; tick++) engine.tick();
};

/** A match with one order and some events in it. */
function played(ticks = 600): Int32Array {
	engine.create(SEED, 2, LAND, PAIR);
	run(20);
	// Accepted at any time and part of the list of commands.
	expect(engine.command(0, COMMANDS.setPriority, 1, 1, 0, 0)).toBe(0);
	run(ticks - 20);
	return engine.save();
}

/** The real simulation behind the client, without a worker in between. */
function connected() {
	const sent: FromWorker[] = [];
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => host.receive(message),
		terminate: vi.fn(),
	};
	const host = new SimHost(
		engine,
		(data) => {
			sent.push(data);
			worker.onmessage?.({ data } as MessageEvent<FromWorker>);
		},
		engine,
	);
	return { client: createSimClient(worker), host, sent };
}

describe("a save that is played again", () => {
	it("gives the same match", () => {
		const save = played();
		engine.create(1, 0, LAND, PAIR);
		expect(SAVE_PROBLEMS[engine.prove(save)]).toBe("ok");
		expect(engine.save()).toEqual(save);
	});

	it("may come from other rules that change nothing", () => {
		const save = played();
		const old = fromOtherRules(save);
		expect(SAVE_PROBLEMS[engine.load(old)]).toBe("otherRules");
		expect(SAVE_PROBLEMS[engine.prove(old)]).toBe("ok");
		expect(engine.save()).toEqual(save);
	});

	it("leaves the running match alone when it is refused", () => {
		const save = played();
		engine.create(3, 1, LAND);
		run(50);
		const withoutHouses = engine.save();
		engine.create(7, 1, LAND, PAIR);
		run(50);
		const before = engine.save();
		const problems = [
			new Int32Array(0),
			Int32Array.of(1, 2, 3),
			new Int32Array(2 ** 22 + 1),
			save.with(1, 2),
			save.with(save.length - 1, 99),
			withoutHouses,
		].map((data) => SAVE_PROBLEMS[engine.prove(data)]);
		expect(problems).toEqual([
			...["notASave", "notASave", "notASave"],
			...["otherFormat", "damaged", "damaged"],
		]);
		expect(engine.save()).toEqual(before);
	});
});

describe("the setup of a match", () => {
	it("is told by a started, a loaded and a proved match", () => {
		expect(engine.setup()).toBeUndefined();
		const save = played(100);
		expect(engine.setup()).toEqual(SETUP);
		for (const read of [engine.load, engine.prove]) {
			engine.create(1, 0, { size: 256, seats: 3 }, PAIR);
			expect(engine.setup()).toEqual({
				seed: 1,
				difficulty: "easy",
				land: { size: 256, seats: 3 },
				houses: PAIR,
			});
			expect(read(save)).toBe(0);
			expect(engine.setup()).toEqual(SETUP);
		}
	});

	it("is unknown without houses, because nobody can choose such a match", () => {
		engine.create(5, 1, LAND);
		expect(engine.setup()).toBeUndefined();
		engine.create(5, 1);
		expect(engine.setup()).toBeUndefined();
	});
});

describe("the client", () => {
	it("begins a proved match like a started one", async () => {
		const save = played();
		engine.create(1, 0, LAND, PAIR);
		const { client, sent } = connected();
		const begun = await client.prove(save, { tempo: 3 });
		expect(begun.houses).toEqual(PAIR);
		expect(begun.setup).toEqual(SETUP);
		expect(sent.map((message) => message.type)).toEqual([
			"started",
			"snapshot",
		]);
		const ticks: number[] = [];
		client.onSnapshot((snapshot: Snapshot) => ticks.push(snapshot.tick));
		expect(ticks).toEqual([600]);
		await expect(client.save()).resolves.toEqual(save);
	});

	it("runs a proved match on only when it is told to, at the tempo asked for", async () => {
		const save = played();
		const { client, host } = connected();
		await client.prove(save, { tempo: 3 });
		host.wake(0);
		host.wake(1000);
		expect(engine.checksums()[0]).toBe(600);
		client.setSpeed("normal");
		host.wake(1100);
		expect(engine.checksums()[0]).toBe(603);
	});

	it("tells the setup of a started and a loaded match", async () => {
		const { client } = connected();
		const started = await client.start(SETUP);
		expect(started.setup).toEqual(SETUP);
		const save = await client.save();
		await client.start({ ...SETUP, seed: 2 });
		expect((await client.load(save)).setup).toEqual(SETUP);
	});

	it("tells no old events of a proved match", async () => {
		const save = played(3000);
		const told = engine.snapshot();
		expect(told[SNAPSHOT_HEADER.events]).toBeGreaterThan(0);
		const { client } = connected();
		let events = -1;
		await client.prove(save);
		client.onSnapshot((snapshot) => {
			events = snapshot.events.length;
		});
		expect(events).toBe(0);
	});

	it("tells why a match is refused and keeps the running one", async () => {
		const save = played();
		const { client } = connected();
		await client.start(SETUP);
		const before = await client.save();
		const problem = async (data: Int32Array) => {
			const error = await client.prove(data).catch((reason) => reason);
			expect(error).toBeInstanceOf(SaveRefused);
			return error.problem;
		};
		expect(await problem(Int32Array.of(7))).toBe("notASave");
		expect(await problem(save.slice(0, -1))).toBe("damaged");
		await expect(client.save()).resolves.toEqual(before);
	});

	it("leaves nobody waiting when the simulation breaks off", async () => {
		const failed = vi.fn();
		const { client } = connected();
		client.onFailure(failed);
		vi.spyOn(engine, "prove").mockImplementation(() => {
			throw new Error("unreachable");
		});
		await expect(client.prove(Int32Array.of(1))).rejects.toThrow("unreachable");
		expect(failed).toHaveBeenCalledWith("unreachable");
	});
});
