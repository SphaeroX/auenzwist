/**
 * Toll, carts, hired men and market days, from `sim.wasm` to the client. Needs
 * `npm run build:sim`. The rules are tested in `tests/sim/research_toll.rs`, `_carts.rs`,
 * `_hired.rs`, `_market_day.rs` and `_profit.rs`.
 */
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeCommerce } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	COMMANDS,
	EVENT_KINDS,
	EVERY_REASON,
	type FromWorker,
	type Snapshot,
	WARES,
} from "../../src/sim/protocol";
import { goods } from "../support/state";

const SETUP = {
	seed: 9,
	difficulty: "easy",
	land: { size: 128, seats: 2 },
	houses: { own: "sturmhut", foe: "binsenfurt" },
} as const;

async function begin(research: boolean) {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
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
	const seen: Snapshot[] = [];
	client.onSnapshot((snapshot) => seen.push(snapshot));
	await client.start({ ...SETUP, ...(research && { research }) });
	return { client, first: seen.at(-1) };
}

const cloth = WARES.indexOf("cloth");
const WORDS = [
	...[40, 2, 8, 120, 400, 600, 1200, 40, 20, 600, 350, 4550],
	...[EVERY_REASON.indexOf("notReady"), 12],
	...WARES.map((_, i) => i + 1),
	...[2, 36, cloth, 10, 350, 1, 37, -1, 0, 0, 0],
	...[1, 60, 280],
	...[1, 70, 12],
	...[2, 5, -1, 0, -1, 0, 10240, 5120, 256, 9, 1, 1, cloth, 10, 2048, 1024, 0],
];

it("reads toll, hire, carts and the day of the market", () => {
	const commerce = decodeCommerce(Int32Array.from(WORDS));
	expect(commerce.toll).toEqual({ landing: 40, stop: "enemyNear", coins: 8 });
	expect(commerce.hire).toEqual({
		price: goods({ coins: 120 }),
		restTicks: 400,
		rests: new Map([[60, 280]]),
		men: new Map([[70, 12]]),
	});
	expect(commerce.carts).toEqual({
		journeyTicks: 600,
		pauseTicks: 1200,
		routes: new Map([
			[36, { ware: "cloth", reserve: 10, ticksLeft: 350, hasWay: true }],
			[37, { ware: null, reserve: 0, ticksLeft: 0, hasWay: false }],
		]),
	});
	expect(commerce.day).toEqual({
		price: goods({ coins: 40, food: 20 }),
		ticks: 600,
		ticksLeft: 350,
		rest: 4550,
		answer: "notReady",
		foeTicksLeft: 12,
	});
	expect(commerce.sale.wood).toBe(1);
	expect(commerce.sale.cloth).toBe(cloth + 1);
	expect(commerce.wagons).toEqual([
		{
			id: 5,
			owner: null,
			isCart: false,
			ware: null,
			amount: 0,
			x: 10,
			y: 5,
			heading: 256,
		},
		{
			id: 9,
			owner: 1,
			isCart: true,
			ware: "cloth",
			amount: 10,
			x: 2,
			y: 1,
			heading: 0,
		},
	]);
});

it("refuses words of another length", () => {
	for (const words of [[...WORDS, 0], WORDS.slice(0, -1), []]) {
		expect(() => decodeCommerce(Int32Array.from(words))).toThrow(/commerce/);
	}
});

it("comes with every snapshot of a match with research and only there", async () => {
	const { commerce } = (await begin(true)).first ?? {};
	expect(commerce).toMatchObject({
		toll: { landing: null, stop: null, coins: 8 },
		hire: { price: goods({ coins: 120 }), restTicks: 400, men: new Map() },
		carts: { journeyTicks: 600, pauseTicks: 1200, routes: new Map() },
		day: { ticksLeft: 0, rest: 0, answer: "notResearched", foeTicksLeft: 0 },
		wagons: [],
	});
	expect((await begin(false)).first?.commerce).toBeUndefined();
});

it("orders by the ids of the simulation", async () => {
	expect([COMMANDS.cart, COMMANDS.hire, COMMANDS.marketDay]).toEqual([
		38, 40, 41,
	]);
	expect(EVERY_REASON.indexOf("hiredMen")).toBe(
		EVERY_REASON.indexOf("moatStopsGear") + 1,
	);
	expect(EVENT_KINDS.indexOf("marketDayOver")).toBe(
		EVENT_KINDS.indexOf("researchHalted") + 1,
	);
	const { client } = await begin(true);
	for (const kind of ["cart", "hire", "marketDay"] as const) {
		expect(await client.command({ kind, a: 1 })).toBe("notResearched");
	}
});
