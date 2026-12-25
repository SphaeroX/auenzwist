import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import {
	BUILDINGS,
	type FromWorker,
	PROTOCOL_VERSION,
	SNAPSHOT_HEADER,
	type ToWorker,
} from "../../src/sim/protocol";

function fakeWorker() {
	const sent: ToWorker[] = [];
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => sent.push(message),
		terminate: vi.fn(),
	};
	const reply = (data: FromWorker) =>
		worker.onmessage?.({ data } as MessageEvent<FromWorker>);
	return { worker, sent, reply };
}

const map = Int32Array.from([
	PROTOCOL_VERSION,
	1,
	1,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
	0,
]);
const definitions = Int32Array.of(PROTOCOL_VERSION, 0, 0);

describe("createSimClient", () => {
	it("starts and decodes map and definitions", async () => {
		const { worker, sent, reply } = fakeWorker();
		const client = createSimClient(worker);
		const started = client.start({ seed: 3, difficulty: "medium" });
		expect(sent).toEqual([{ type: "start", seed: 3, difficulty: "medium" }]);
		reply({ type: "started", map, definitions });
		await expect(started).resolves.toMatchObject({ map: { width: 1 } });
	});

	it("matches answers to their requests", async () => {
		const { worker, sent, reply } = fakeWorker();
		const client = createSimClient(worker);
		const first = client.command({ kind: "hold", a: 1, b: 1 });
		const second = client.canPlace(BUILDINGS[1], 4, 5, 0);
		const [a, b] = sent as { request: number }[];
		reply({ type: "answer", request: b?.request ?? 0, reason: "blocked" });
		reply({ type: "answer", request: a?.request ?? 0, reason: "ok" });
		expect(await first).toBe("ok");
		expect(await second).toBe("blocked");
	});

	it("hands the latest snapshot to a late listener", () => {
		const { worker, reply } = fakeWorker();
		const client = createSimClient(worker);
		const data = new Int32Array(SNAPSHOT_HEADER.length);
		data[SNAPSHOT_HEADER.version] = PROTOCOL_VERSION;
		data[SNAPSHOT_HEADER.tick] = 3;
		reply({ type: "snapshot", data });
		const listener = vi.fn();
		client.onSnapshot(listener);
		expect(listener).toHaveBeenCalledOnce();
		expect(listener.mock.calls[0]?.[0]).toMatchObject({ tick: 3 });
	});

	it("delivers snapshots until unsubscribed", () => {
		const { worker, reply } = fakeWorker();
		const client = createSimClient(worker);
		const listener = vi.fn();
		const stop = client.onSnapshot(listener);
		const data = new Int32Array(SNAPSHOT_HEADER.length);
		data[SNAPSHOT_HEADER.version] = PROTOCOL_VERSION;
		data[SNAPSHOT_HEADER.tick] = 12;
		reply({ type: "snapshot", data });
		stop();
		reply({ type: "snapshot", data });
		expect(listener).toHaveBeenCalledTimes(1);
		expect(listener.mock.calls[0]?.[0]).toMatchObject({ tick: 12 });
	});

	it("rejects the start and tells listeners when the worker fails", async () => {
		const { worker, reply } = fakeWorker();
		const client = createSimClient(worker);
		const failure = vi.fn();
		client.onFailure(failure);
		const started = client.start({ seed: 1, difficulty: "easy" });
		reply({ type: "failed", message: "no wasm" });
		await expect(started).rejects.toThrow("no wasm");
		expect(failure).toHaveBeenCalledWith("no wasm");
		client.dispose();
		expect(worker.terminate).toHaveBeenCalled();
	});
});
