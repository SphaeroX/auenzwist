/**
 * The distance field of a squad from `sim.wasm` to the display, for finding mistakes. Needs
 * `npm run build:sim`. The numbers in it are tested in `tests/sim/field_state.rs`.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import type { FromWorker, Snapshot } from "../../src/sim/protocol";
import { type March, marchesNatively } from "../support/native-march";

const wasm = readFileSync("src/sim/generated/sim.wasm");
let march: March;

beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	const [small] = marchesNatively();
	if (!small) throw new Error("no march");
	march = small;
}, 300_000);

async function onTheMarch() {
	const engine = await loadEngine(wasm);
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
	const client = createSimClient(worker);
	await client.load(Int32Array.from(march.save));
	let latest: Snapshot | undefined;
	client.onSnapshot((snapshot) => {
		latest = snapshot;
	});
	for (const [, player = 0, kind = 0, a = 0, b = 0, c = 0] of march.commands) {
		if (kind === march.commands[0]?.[2]) {
			engine.command(player, kind, a, b, c, 0);
		}
	}
	host.wake(0);
	client.setSpeed("normal");
	host.wake(200);
	const own = latest?.squads.find(({ owner }) => owner === 0);
	if (!own) throw new Error("no squad");
	return { client, engine, host, sent, own, latest: () => latest };
}

describe("the field of a squad", () => {
	it("is sent only while somebody watches it, also in the pause", async () => {
		const { client, sent, own, latest } = await onTheMarch();
		const hasField = (message?: FromWorker) =>
			message?.type === "snapshot" && message.wayField !== undefined;
		expect(sent.some(hasField)).toBe(false);
		client.setSpeed("paused");
		client.watchWay?.(own.id);
		expect(hasField(sent.at(-1))).toBe(true);
		client.watchWay?.(null);
		expect(hasField(sent.at(-1))).toBe(false);
		expect(latest()?.wayField).toBeUndefined();
	});

	it("leads tile by tile to the target", async () => {
		const { client, own, latest } = await onTheMarch();
		client.watchWay?.(own.id);
		const field = latest()?.wayField;
		if (!field) throw new Error("no field");
		expect(field.size).toBe(128);
		let at = Math.floor(own.y) * field.size + Math.floor(own.x);
		let steps = 0;
		while (field.wayOf(at) !== 0) {
			const next = field.nextOf(at);
			expect(next).not.toBeNull();
			if (next === null) return;
			expect(field.wayOf(next)).toBeLessThan(field.wayOf(at) ?? 0);
			at = next;
			steps += 1;
		}
		expect(steps).toBeGreaterThan(40);
		const target = Math.floor(own.targetY) * field.size;
		expect(at).toBe(target + Math.floor(own.targetX));
	});

	it("does not change the match", async () => {
		const [watched, alone] = [await onTheMarch(), await onTheMarch()];
		for (let time = 300; time <= 3000; time += 100) {
			const id = watched.own.id + (time % 700) / 100;
			watched.client.watchWay?.(id);
			watched.host.wake(time);
			alone.host.wake(time);
		}
		expect(watched.engine.checksums()).toEqual(alone.engine.checksums());
	});
});
