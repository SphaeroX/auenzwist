/**
 * The people, their needs and the later buildings from `sim.wasm` to the client of the worker.
 * Needs `npm run build:sim`. The rules are tested in `tests/sim/folk.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeDefinitions, decodeFolk } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	BUILDINGS,
	CAUSES,
	DISHES,
	type FromWorker,
	NEED_OF,
	PROTOCOL_VERSION,
	type Snapshot,
} from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");

/** The real simulation behind the client, without a worker in between. */
async function connected() {
	const engine = await loadEngine(wasm);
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
	const { definitions } = await client.start({
		seed: 5,
		difficulty: "easy",
		land: { size: 128, seats: 2 },
	});
	return { client, host, engine, definitions };
}

describe("definitions", () => {
	it("contain every building, also the later ones", async () => {
		const { definitions } = await connected();
		expect(definitions.buildings.map(({ kind }) => kind)).toEqual(BUILDINGS);
		const of = (kind: (typeof BUILDINGS)[number]) =>
			definitions.buildings[BUILDINGS.indexOf(kind)];
		expect(of("dairy")).toMatchObject({
			size: 3,
			workers: 3,
			produces: "food",
			dish: "cheese",
		});
		expect(of("dairy")?.cost).toMatchObject({ wood: 40, stone: 15 });
		expect(of("well")).toMatchObject({ size: 2, workers: 0, produces: null });
		expect(of("green")).toMatchObject({ size: 4, workers: 0 });
		expect(of("fisher")?.dish).toBe("fish");
		expect(of("garden")?.dish).toBe("vegetables");
		expect(of("woodcutter")?.dish).toBeUndefined();
		expect(definitions.folk).toEqual({
			moodBase: 50,
			leavingMood: 35,
			arrivalMood: 45,
			wellReachTiles: 9,
		});
	});

	it("do without the later ones when nobody tells them", () => {
		const first = Int32Array.of(PROTOCOL_VERSION, 0, 0);
		expect(decodeDefinitions(first).folk).toBeUndefined();
	});
});

describe("people", () => {
	it("come with every snapshot and their reasons give the shown mood", async () => {
		const { client, host } = await connected();
		const seen: Snapshot[] = [];
		client.onSnapshot((snapshot) => seen.push(snapshot));
		client.setSpeed("fast");
		host.wake(0);
		for (let now = 400; now < 60_000; now += 400) host.wake(now);
		expect(seen.length).toBeGreaterThan(100);
		for (const { players, folk } of seen) {
			expect(folk?.players).toHaveLength(2);
			players.forEach(({ mood, goods }, at) => {
				const people = folk?.players[at];
				const sum = CAUSES.reduce((n, c) => n + (people?.parts[c] ?? 0), 50);
				expect(sum).toBe(mood);
				const food = DISHES.reduce(
					(n, dish) => n + (people?.larder[dish] ?? 0),
					people?.castleStock ?? 0,
				);
				expect(food).toBe(goods.food);
			});
		}
		// Nobody works for the player: his 60 food soon do not count as supplies any more.
		const last = seen.at(-1)?.folk?.players[0];
		expect(last?.movement).toBe("full");
		expect(last?.onTable).toEqual([]);
	});

	it("tell homes, water and missing hands", async () => {
		const { client } = await connected();
		let latest: Snapshot | undefined;
		client.onSnapshot((snapshot) => {
			latest = snapshot;
		});
		const own = latest?.buildings.find(({ owner }) => owner === 0);
		expect(latest?.folk?.homes.get(own?.id ?? 0)).toEqual({
			residents: 12,
			hasWater: true,
		});
		expect(latest?.folk?.wells.size).toBe(0);
		expect(latest?.folk?.players[0]).toMatchObject({
			target: 62,
			missingWorkers: 0,
			dryHomes: 0,
			hasFoes: false,
			feast: { effectTicks: 0, pauseTicks: 0, cost: 3, missingFood: 0 },
		});
	});

	it("are there again after loading", async () => {
		const { client } = await connected();
		const data = await client.save();
		const other = await connected();
		await other.client.load(data);
		let latest: Snapshot | undefined;
		other.client.onSnapshot((snapshot) => {
			latest = snapshot;
		});
		expect(latest?.folk?.players).toHaveLength(2);
	});
});

describe("damaged lists", () => {
	it("are noticed", async () => {
		const { engine } = await connected();
		const folk = engine.folk();
		expect(() => decodeFolk(folk.slice(0, -1))).toThrow();
		expect(() => decodeFolk(folk.with(0, 99))).toThrow();
		const definitions = engine.definitions();
		expect(() => decodeDefinitions(definitions.slice(0, -1))).toThrow();
	});
});

it("every cause belongs to one of the three needs", () => {
	expect(CAUSES.map((cause) => NEED_OF[cause])).toEqual([
		...["food", "food", "food"],
		...["safety", "safety", "safety"],
		...["company", "company"],
	]);
});
