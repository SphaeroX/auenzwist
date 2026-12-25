/** What the display gets to know when the worker cannot answer. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { loadEngine } from "../../src/sim/engine";
import type { FromWorker, ToWorker } from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");

afterEach(() => {
	vi.unstubAllGlobals();
	vi.resetModules();
});

/** The real worker module and a client, joined without a thread. */
async function connected(response: () => Response) {
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (data) =>
			(globalThis as unknown as { onmessage(event: object): void }).onmessage({
				data,
			}),
		terminate: () => {},
	};
	const sent: FromWorker[] = [];
	vi.stubGlobal("onmessage", null);
	vi.stubGlobal("postMessage", (data: FromWorker) => {
		sent.push(data);
		worker.onmessage?.({ data } as MessageEvent<FromWorker>);
	});
	vi.stubGlobal("fetch", async () => response());
	vi.stubGlobal("setInterval", () => 0);
	const client = createSimClient(worker);
	await import("../../src/sim/worker");
	return { client, sent };
}

describe("a worker that never got its simulation", () => {
	it("rejects what comes before and after the failure", async () => {
		const { client, sent } = await connected(
			() => new Response("", { status: 404 }),
		);
		await expect(client.save()).rejects.toThrow("404");
		await expect(client.save()).rejects.toThrow("404");
		await expect(client.load(Int32Array.of(1))).rejects.toThrow("404");
		await expect(client.start({ seed: 1, difficulty: "easy" })).rejects.toThrow(
			"404",
		);
		expect(sent.map(({ type }) => type)).toEqual(["failed"]);
	});

	it("is not asked again", async () => {
		const sent: ToWorker[] = [];
		const worker: WorkerLike = {
			onmessage: null,
			onerror: null,
			postMessage: (message) => sent.push(message),
			terminate: () => {},
		};
		const client = createSimClient(worker);
		worker.onerror?.({ message: "gone" } as ErrorEvent);
		await expect(client.save()).rejects.toThrow("gone");
		expect(sent).toEqual([]);
	});
});

describe("saving without a match", () => {
	it("is rejected and disturbs nothing", async () => {
		const { client, sent } = await connected(() => new Response(wasm));
		const failure = vi.fn();
		client.onFailure(failure);
		await expect(client.save()).rejects.toThrow("no match");
		await expect(client.load(Int32Array.of(1))).rejects.toThrow("notASave");
		await expect(client.save()).rejects.toThrow("no match");
		expect(sent.map(({ type }) => type)).toEqual([
			"notSaved",
			"refused",
			"notSaved",
		]);
		expect(failure).not.toHaveBeenCalled();

		await client.start({ seed: 5, difficulty: "easy" });
		const engine = await loadEngine(wasm);
		expect(engine.load(await client.save())).toBe(0);
	});
});
