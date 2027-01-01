/**
 * Camps, rings around castles and hands on gear, from `sim.wasm` to the client. Needs
 * `npm run build:sim`. The rules are tested in `tests/sim/research_camp.rs`, `_encirclement.rs`,
 * `_armourer.rs` and `_campaign.rs`.
 */
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeCampaign } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	COMMANDS,
	EVENT_KINDS,
	EVERY_BUILDING,
	EVERY_REASON,
	type FromWorker,
	type Snapshot,
	tileOperand,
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

const TENTS = [2, 40, 0, 0, 0, 0, 200, 0, 400, 0, 0, -1, 0];
const WORDS = [
	...[50, 5, -1, 0, 15, 70, 1],
	...[88, 3, 1, 24, ...TENTS],
	...[2, 7, 18, 9, 0],
];
const DEFINITION = {
	kind: "camp",
	size: 2,
	cost: goods({ wood: 40 }),
	buildSeconds: 20,
	hp: 400,
};

it("reads rings, the camp and the hands on sites", () => {
	const campaign = decodeCampaign(Int32Array.from(WORDS));
	expect(campaign).toMatchObject({
		closingTicks: 50,
		own: {
			sides: { north: true, east: false, south: true, west: false },
			heldTicks: null,
			isClosed: false,
		},
		foe: {
			sides: { north: true, east: true, south: true, west: true },
			heldTicks: 70,
			isClosed: true,
		},
		camp: { id: 88, wounded: 3, isShelter: true },
		mostHands: 24,
		definition: DEFINITION,
	});
	expect(campaign.hands).toEqual(
		new Map([
			[7, 18],
			[9, 0],
		]),
	);
});

it("knows no camp while there is none", () => {
	const words = [...WORDS.slice(0, 7), -1, 0, 0, 24, ...TENTS, 0];
	const { camp, hands } = decodeCampaign(Int32Array.from(words));
	expect(camp).toBeNull();
	expect(hands.size).toBe(0);
});

it("refuses words of another length", () => {
	for (const words of [[...WORDS, 0], WORDS.slice(0, -1), []]) {
		expect(() => decodeCampaign(Int32Array.from(words))).toThrow(/campaign/);
	}
});

it("comes with every snapshot of a match with research and only there", async () => {
	const { campaign } = (await begin(true)).first ?? {};
	expect(campaign).toMatchObject({
		closingTicks: 50,
		own: { heldTicks: null, isClosed: false },
		camp: null,
		definition: DEFINITION,
	});
	expect((await begin(false)).first?.campaign).toBeUndefined();
});

it("names everything by the ids of the simulation", async () => {
	expect(COMMANDS.buildCamp).toBe(48);
	expect(EVERY_BUILDING.indexOf("camp")).toBe(23);
	expect(EVERY_REASON.slice(-4)).toEqual([
		"hiredMen",
		"tooNearFoe",
		"onlyOne",
		"encircled",
	]);
	expect(EVENT_KINDS.slice(-3)).toEqual([
		"marketDayOver",
		"encirclementBegins",
		"encirclementEnds",
	]);
	const { client } = await begin(true);
	const b = tileOperand({ x: 40, y: 40 });
	const order = { kind: "buildCamp", a: 1, b } as const;
	expect(await client.command(order)).toBe("notResearched");
	expect(await client.planSiege(order)).toBe("notResearched");
});
