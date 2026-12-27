/**
 * Fields, workshops, market and rafts from `sim.wasm` to the client of the worker. Needs
 * `npm run build:sim`. The rules are tested in `tests/sim/trade_*.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeDefinitions, decodeTrade } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	ALL_BUILDINGS,
	BUILDINGS,
	type FromWorker,
	PROTOCOL_VERSION,
	type Snapshot,
	WARES,
	WORKS,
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

/** Header, prices, two players, then what the test adds. Every number is another one. */
function tradeList(sites: number[], rafts: number[], lacks: number[]) {
	const prices = WARES.map((_, i) => i - 6);
	const player = (first: number) => [...WARES.map((_, i) => first + i), 3, 1];
	return Int32Array.of(
		...[PROTOCOL_VERSION, 2, sites.length / 9, rafts.length / 8],
		...[lacks.length / 8, ...prices, ...player(100), ...player(200)],
		...sites,
		...rafts,
		...lacks,
	);
}

describe("definitions", () => {
	it("tell the works apart from the buildings of the first tasks", async () => {
		const { definitions } = await connected();
		expect(ALL_BUILDINGS).toEqual([...BUILDINGS, ...WORKS]);
		const works = definitions.works;
		expect(works?.buildings.map(({ kind }) => kind)).toEqual(WORKS);
		const of = (kind: (typeof WORKS)[number]) =>
			works?.buildings[WORKS.indexOf(kind)];
		expect(of("mill")).toMatchObject({
			size: 3,
			workers: 3,
			produces: "flour",
			input: { ware: "grain", amount: 4 },
			load: 4,
		});
		expect(of("mill")?.cost).toMatchObject({ wood: 80, stone: 40 });
		expect(of("grainField")).toMatchObject({ produces: "grain", input: null });
		expect(of("market")).toMatchObject({ workers: 0, produces: null });
	});

	it("bring every price a lot can have", async () => {
		const { definitions } = await connected();
		const prices = definitions.works?.prices;
		expect(prices?.cloth?.buy).toHaveLength(11);
		// By hand from docs/research/Task_10-economy.md, section 5: 80 coins at rest.
		expect(prices?.cloth?.buy[0]).toBe(96);
		expect(prices?.cloth?.buy[10]).toBe(160);
		expect(prices?.cloth?.sell[0]).toBe(64);
		expect(prices?.cloth?.sell[10]).toBe(32);
		expect(prices?.cloth?.raft).toBe(88);
		expect(prices?.coins).toBeUndefined();
		expect(prices?.bread).toBeUndefined();
		expect(definitions.works).toMatchObject({
			lot: 10,
			largestRaft: 20,
			raftJourneyTicks: 300,
			raftPauseTicks: 1200,
			toolTicks: 2400,
			armedPercent: 110,
		});
	});

	it("do without them when nobody tells them", () => {
		const first = Int32Array.of(PROTOCOL_VERSION, 0, 0);
		expect(decodeDefinitions(first).works).toBeUndefined();
	});
});

describe("trade", () => {
	it("comes with every snapshot", async () => {
		const { client, host } = await connected();
		const seen: Snapshot[] = [];
		client.onSnapshot((snapshot) => seen.push(snapshot));
		client.setSpeed("fast");
		host.wake(0);
		for (let now = 400; now < 4000; now += 400) host.wake(now);
		expect(seen.length).toBeGreaterThan(5);
		for (const { trade, players } of seen) {
			expect(trade?.players).toHaveLength(2);
			expect(trade?.players[0]?.stock.wood).toBe(players[0]?.goods.wood);
			expect(trade?.players[0]?.stock.cloth).toBe(0);
			expect(trade?.priceSteps.cloth).toBe(0);
			expect(trade?.rafts).toEqual([]);
			expect(trade?.players[0]?.lacks).toEqual([]);
		}
	});

	it("puts every number under its name", () => {
		const trade = decodeTrade(
			tradeList(
				[41, 5, 6, WARES.indexOf("tools"), 70, 8, 90, 250, 12],
				[51, 1, 8, 20, 2048, 3584, 256, 299],
				[1, 41, 2, 6, 4, -1, 30, 12],
			),
		);
		expect(trade.priceSteps.wood).toBe(-6);
		expect(trade.players[1]?.stock.bread).toBe(211);
		expect(trade.players[0]).toMatchObject({ armed: 3, hasBread: true });
		expect(trade.sites.get(41)).toEqual({
			supply: 5,
			ready: 6,
			makes: "tools",
			toolTicks: 70,
			cargo: "cloth",
			reserve: 90,
			raftProgress: 0.25,
			riverTiles: 12,
		});
		expect(trade.rafts).toEqual([
			{
				id: 51,
				owner: 1,
				ware: "cloth",
				amount: 20,
				x: 2,
				y: 3.5,
				heading: 256,
				ticksLeft: 299,
			},
		]);
		expect(trade.players[0]?.lacks).toEqual([]);
		expect(trade.players[1]?.lacks).toEqual([
			{
				stalled: 41,
				ware: "iron",
				cause: "tooLittle",
				kind: "ironMine",
				building: null,
				need: 30,
				supply: 12,
			},
		]);
	});

	it("notices damaged lists", async () => {
		const list = tradeList([], [], []);
		expect(() => decodeTrade(list.slice(0, -1))).toThrow();
		expect(() => decodeTrade(list.with(0, 99))).toThrow();
		const { engine } = await connected();
		expect(() => decodeTrade(engine.trade().slice(0, -1))).toThrow();
	});
});

describe("orders", () => {
	it("reach the simulation and are answered with the reason", async () => {
		const { client } = await connected();
		const cloth = WARES.indexOf("cloth");
		const buy = await client.command({ kind: "buy", a: cloth, b: 1 });
		expect(buy).toBe("needsMarket");
		const sell = await client.command({ kind: "sell", a: cloth, b: 0 });
		expect(sell).toBe("unknownTarget");
		const cargo = await client.command({ kind: "loadRafts", a: 1, b: cloth });
		expect(cargo).toBe("unknownTarget");
		const make = await client.command({ kind: "forge", a: 1, b: 1 });
		expect(make).toBe("unknownTarget");
	});

	it("know the plots of the works", async () => {
		const { client, engine } = await connected();
		const place = vi.spyOn(engine, "canPlace");
		await client.canPlace("mill", 1, 1, 0);
		expect(place).toHaveBeenLastCalledWith(0, 16, 1, 1, 0);
	});

	it("build a field that the snapshot names", async () => {
		const { client } = await connected();
		let latest: Snapshot | undefined;
		client.onSnapshot((snapshot) => {
			latest = snapshot;
		});
		const castle = latest?.buildings.find(({ owner }) => owner === 0);
		const field = ALL_BUILDINGS.indexOf("flaxField");
		let answer = "";
		for (let y = -8; y < 16 && answer !== "ok"; y += 2) {
			for (let x = -8; x < 16 && answer !== "ok"; x += 2) {
				const [b, c] = [(castle?.x ?? 0) + x, (castle?.y ?? 0) + y];
				answer = await client.command({ kind: "build", a: field, b, c });
			}
		}
		expect(answer).toBe("ok");
		expect(latest?.buildings.at(-1)?.kind).toBe("flaxField");
	});
});
