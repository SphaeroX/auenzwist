/**
 * What the computer plans from `sim.wasm` to the display, for finding mistakes, and the iron it
 * bought, which the market tells every player. Needs `npm run build:sim`. The numbers are tested
 * in `tests/sim/town.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeTownPlan } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import type { FromWorker, Snapshot } from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");

async function begin() {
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
	let latest: Snapshot | undefined;
	client.onSnapshot((snapshot) => {
		latest = snapshot;
	});
	await client.start({
		seed: 7,
		difficulty: "medium",
		land: { size: 128, seats: 2 },
	});
	host.wake(0);
	client.setSpeed("normal");
	return { client, engine, host, sent, latest: () => latest };
}

const hasPlan = (message?: FromWorker) =>
	message?.type === "snapshot" && message.townPlan !== undefined;

describe("the plan of the computer", () => {
	it("is sent only while somebody watches it, also in the pause", async () => {
		const { client, host, sent, latest } = await begin();
		host.wake(200);
		expect(sent.some(hasPlan)).toBe(false);
		client.setSpeed("paused");
		client.watchTown?.(true);
		expect(hasPlan(sent.at(-1))).toBe(true);
		expect(latest()?.townPlan?.player).toBe(1);
		client.watchTown?.(false);
		expect(hasPlan(sent.at(-1))).toBe(false);
		expect(latest()?.townPlan).toBeUndefined();
	});

	it("tells goal, reason and site, and the building then stands there", async () => {
		const { client, engine, latest } = await begin();
		client.watchTown?.(true);
		const plan = latest()?.townPlan;
		expect(plan).toMatchObject({
			residents: 12,
			beds: 14,
			residentsGoal: 52,
			food: { made: 4, eaten: 7.2 },
			siteLimit: 2,
			goal: { kind: "woodcutter", why: "wood", stage: 5 },
			missing: { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 },
		});
		expect(plan?.needs[0]).toMatchObject({ kind: "woodcutter", rest: 0 });
		const site = plan?.site;
		if (!site) throw new Error("no site");
		// It decides every few seconds.
		for (let step = 0; step < 50; step++) engine.tick();
		client.watchTown?.(true);
		const first = latest()?.buildings.find(
			({ owner, kind }) => owner === 1 && kind === site.kind,
		);
		expect(first).toMatchObject({ x: site.x, y: site.y });
	});

	it("does not change the match", async () => {
		const [watched, alone] = [await begin(), await begin()];
		watched.client.watchTown?.(true);
		for (let time = 100; time <= 20_000; time += 100) {
			watched.host.wake(time);
			alone.host.wake(time);
		}
		expect(watched.engine.checksums()).toEqual(alone.engine.checksums());
	});

	it("is nothing without a computer and refuses a wrong length", () => {
		expect(decodeTownPlan(new Int32Array(0))).toBeUndefined();
		expect(() => decodeTownPlan(new Int32Array(23))).toThrow("town plan");
	});
});

it("tells every player how much iron each side bought at the market", async () => {
	const { host, latest } = await begin();
	host.wake(200);
	expect(latest()?.boughtIron).toEqual([0, 0]);
});
