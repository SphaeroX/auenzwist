/** Saving and loading between display and worker, with the real simulation. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	createSimClient,
	SaveRefused,
	type WorkerLike,
} from "../../src/sim/client";
import { type Engine, loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	type FromWorker,
	PROTOCOL_VERSION,
	RECEIPTS,
	SAVE_PROBLEMS,
	SNAPSHOT_HEADER,
	type Snapshot,
	type ToWorker,
} from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.resetModules();
});

async function setup() {
	const engine = await loadEngine(wasm);
	const sent: FromWorker[] = [];
	const host = new SimHost(engine, (message) => sent.push(message), engine);
	let now = 0;
	const types = () => sent.splice(0).map((message) => message.type);
	return {
		engine,
		host,
		sent,
		types,
		wake: (ms: number) => {
			now += ms;
			host.wake(now);
		},
	};
}

/** Client and host with nothing but a queue between them. */
async function connected() {
	const engine = await loadEngine(wasm);
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) =>
			queueMicrotask(() => host.receive(structuredClone(message))),
		terminate: () => {},
	};
	const host = new SimHost(
		engine,
		(data) => worker.onmessage?.({ data } as MessageEvent<FromWorker>),
		engine,
	);
	return { engine, client: createSimClient(worker) };
}

const run = (engine: Engine, ticks: number) => {
	for (let tick = 0; tick < ticks; tick++) engine.tick();
};

describe("state access of the engine", () => {
	it("goes on exactly like the saved match", async () => {
		const first = await loadEngine(wasm);
		first.create(5, 2);
		run(first, 300);
		const save = first.save();
		const second = await loadEngine(wasm);
		expect(second.load(save)).toBe(0);
		expect(second.map()).toEqual(first.map());
		run(first, 200);
		run(second, 200);
		expect(second.checksums()).toEqual(first.checksums());
		expect(second.checksums()[0]).toBe(500);
	});

	it("writes nothing when there is no room for a save", async () => {
		const engine = await loadEngine(wasm);
		engine.create(5, 2);
		const before = engine.save();
		const set = vi.spyOn(Int32Array.prototype, "set");
		const problem = engine.load(new Int32Array(2 ** 22 + 1).fill(-1));
		const written = set.mock.calls.length;
		set.mockRestore();
		expect(SAVE_PROBLEMS[problem]).toBe("notASave");
		expect(written).toBe(0);
		expect(engine.save()).toEqual(before);
	});

	it("lets commands wait for their step", async () => {
		const engine = await loadEngine(wasm);
		engine.create(5, 0);
		const surrender = { tick: 3, player: 0, number: 0, kind: "surrender" };
		const answer = (change: object) =>
			RECEIPTS[
				engine.schedule({ ...surrender, ...change } as Parameters<
					typeof engine.schedule
				>[0])
			];
		expect(answer({})).toBe("accepted");
		expect(answer({})).toBe("waiting");
		expect(answer({ kind: "hold", a: 1 })).toBe("conflict");
		expect(answer({ tick: 9999 })).toBe("tooFarAhead");
		expect(answer({ player: 2 })).toBe("unknown");
		run(engine, 10);
		expect(engine.checksums()[0]).toBe(3);
		expect(engine.snapshot()[SNAPSHOT_HEADER.winner]).toBe(1);
		expect(answer({ tick: 2 })).toBe("tooLate");
	});
});

describe("SimHost", () => {
	it("sends open events to the display before it saves", async () => {
		const { engine, host, sent } = await setup();
		host.receive({ type: "start", seed: 5, difficulty: "easy" });
		sent.length = 0;
		host.receive({ type: "save", request: 4 });
		expect(sent.map((message) => message.type)).toEqual(["snapshot", "saved"]);
		expect(sent[1]).toEqual({ type: "saved", request: 4, data: engine.save() });
	});

	it("begins a loaded match like a new one", async () => {
		const { engine, host, sent, types, wake } = await setup();
		engine.create(5, 2);
		run(engine, 120);
		const data = engine.save();
		const map = engine.map();
		engine.create(6, 0);

		host.receive({ type: "load", data, tempo: 3 });
		expect(sent[0]).toEqual({
			type: "started",
			map,
			definitions: engine.definitions(),
		});
		expect(types()).toEqual(["started", "snapshot"]);
		wake(0);
		wake(1000);
		expect(engine.checksums()[0]).toBe(120);
		host.receive({ type: "speed", speed: "normal" });
		wake(100);
		expect(engine.checksums()[0]).toBe(123);
	});

	it("does not run on after loading a finished match", async () => {
		const { engine, host, sent, wake } = await setup();
		engine.create(5, 0);
		engine.command(0, 12, 0, 0, 0, 0);
		host.receive({ type: "load", data: engine.save() });
		host.receive({ type: "speed", speed: "normal" });
		sent.length = 0;
		wake(0);
		wake(500);
		expect(sent).toEqual([]);
	});

	it("goes on with the running match when a save is refused", async () => {
		const { engine, host, sent, types, wake } = await setup();
		host.receive({ type: "start", seed: 5, difficulty: "hard" });
		host.receive({ type: "speed", speed: "normal" });
		wake(0);
		wake(300);
		const save = engine.save();
		types();
		const cases: [Int32Array, string][] = [
			[Int32Array.of(1, 2, 3), "notASave"],
			[new Int32Array(0), "notASave"],
			[save.with(1, 7), "otherFormat"],
			[save.slice(0, -1), "damaged"],
		];
		for (const [data, problem] of cases) {
			host.receive({ type: "load", data, tempo: 5 });
			expect(sent.splice(0)).toEqual([{ type: "refused", problem }]);
		}
		expect(engine.save()).toEqual(save);
		wake(200);
		expect(types()).toEqual(["snapshot"]);
		expect(engine.checksums()[0]).toBe(5);
	});
});

describe("createSimClient", () => {
	it("saves and loads a match", async () => {
		const { engine, client } = await connected();
		const begun = await client.start({ seed: 5, difficulty: "medium" });
		run(engine, 80);
		const save = await client.save();
		const expected = engine.checksums();
		run(engine, 80);

		// The display must never get the old match for the new one.
		const loading = client.load(save, { tempo: 2 });
		const ticks: number[] = [];
		await expect(loading).resolves.toEqual(begun);
		client.onSnapshot((snapshot: Snapshot) => ticks.push(snapshot.tick));
		await Promise.resolve();
		expect(ticks.at(-1)).toBe(80);
		expect(engine.checksums()).toEqual(expected);
		// Still usable, for example for a second try.
		expect(save.length).toBeGreaterThan(100);
	});

	it("tells why a save is refused and keeps working", async () => {
		const { client } = await connected();
		await client.start({ seed: 5, difficulty: "medium" });
		const failure = vi.fn();
		client.onFailure(failure);
		const refused = await client.load(Int32Array.of(7)).catch((error) => error);
		expect(refused).toBeInstanceOf(SaveRefused);
		expect(refused.problem).toBe("notASave");
		expect(failure).not.toHaveBeenCalled();
		await expect(client.save()).resolves.toBeInstanceOf(Int32Array);
	});

	function silent() {
		const sent: ToWorker[] = [];
		const worker: WorkerLike = {
			onmessage: null,
			onerror: null,
			postMessage: (message) => sent.push(message),
			terminate: () => {},
		};
		const reply = (data: FromWorker) =>
			worker.onmessage?.({ data } as MessageEvent<FromWorker>);
		return { client: createSimClient(worker), sent, reply };
	}

	it("matches saves to their requests", async () => {
		const { client, sent, reply } = silent();
		const first = client.save();
		const second = client.save();
		const [a, b] = sent as { request: number }[];
		reply({ type: "saved", request: b?.request ?? 0, data: Int32Array.of(2) });
		reply({ type: "saved", request: a?.request ?? 0, data: Int32Array.of(1) });
		expect(await first).toEqual(Int32Array.of(1));
		expect(await second).toEqual(Int32Array.of(2));
	});

	it("hands out no snapshot of the match before", () => {
		const { client, reply } = silent();
		const data = new Int32Array(SNAPSHOT_HEADER.length);
		data[SNAPSHOT_HEADER.version] = PROTOCOL_VERSION;
		reply({ type: "snapshot", data });
		const map = Int32Array.of(PROTOCOL_VERSION, 1, 1, ...Array(9).fill(0));
		const definitions = Int32Array.of(PROTOCOL_VERSION, 0, 0);
		reply({ type: "started", map, definitions });
		const listener = vi.fn();
		client.onSnapshot(listener);
		expect(listener).not.toHaveBeenCalled();
	});

	it("leaves nobody waiting when the worker fails", async () => {
		const { client, reply } = silent();
		const waiting = [
			client.save(),
			client.load(Int32Array.of(1)),
			client.load(Int32Array.of(2)),
		];
		reply({ type: "failed", message: "unreachable" });
		const results = await Promise.allSettled(waiting);
		expect(results.map((result) => result.status)).toEqual(
			waiting.map(() => "rejected"),
		);
	});
});

describe("worker", () => {
	it("hands over all large buffers instead of copying them", async () => {
		vi.useFakeTimers();
		const sent: { message: FromWorker; transfer: Transferable[] }[] = [];
		vi.stubGlobal("postMessage", (message: FromWorker, transfer = []) =>
			sent.push({ message, transfer }),
		);
		vi.stubGlobal("fetch", async () => new Response(wasm));
		await import("../../src/sim/worker");
		const scope = globalThis as unknown as {
			onmessage(event: { data: ToWorker }): void;
		};
		const post = (data: ToWorker) => scope.onmessage({ data });
		post({ type: "start", seed: 5, difficulty: "easy" });
		post({ type: "save", request: 1 });
		await vi.waitFor(() => expect(sent.at(-1)?.message.type).toBe("saved"));
		const saved = sent.at(-1)?.message as { data: Int32Array };
		post({ type: "load", data: saved.data });
		post({ type: "load", data: Int32Array.of(1) });
		await vi.waitFor(() => expect(sent.at(-1)?.message.type).toBe("refused"));
		vi.stubGlobal("onmessage", null);

		expect(sent.map(({ message }) => message.type)).toEqual([
			...["started", "snapshot", "snapshot", "saved"],
			...["started", "snapshot", "refused"],
		]);
		for (const { message, transfer } of sent) {
			const buffers = Object.values(message)
				.filter((value) => value instanceof Int32Array)
				.map((value) => value.buffer);
			expect(transfer, message.type).toEqual(buffers);
		}
	});
});
