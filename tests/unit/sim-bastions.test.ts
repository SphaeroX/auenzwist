/**
 * Outwalls, hoardings, outworks and garrisons, from `sim.wasm` to the client. Needs
 * `npm run build:sim`. The rules are tested in `tests/sim/research_outwall.rs`, `_hoardings.rs`,
 * `_outwork.rs`, `_keep.rs` and `_bastions.rs`.
 */
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeBastions, decodeWalls } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	COMMANDS,
	EVENT_KINDS,
	EVERY_LINE,
	EVERY_REASON,
	type FromWorker,
	LAID_LINES,
	NAMED_EVENTS,
	NAMED_REASONS,
	OUTWALL_ID,
	type Snapshot,
	tileOperand,
	WALL_PARTS,
	type Walls,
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
	const walls: Walls[] = [];
	client.onSnapshot((snapshot) => seen.push(snapshot));
	client.onWalls((state) => walls.push(state));
	await client.start({ ...SETUP, ...(research && { research }) });
	return { client, first: seen.at(-1), walls: walls.at(-1) };
}

const HEAD = [14, 900, 40, 250, 10, 80, 30, 120, 250, 4];
const OUTWALL = {
	cost: goods({ stone: 14 }),
	hp: 900,
	buildTicks: 40,
	heightMeters: 2.5,
	hasCrown: false,
};
const WORDS = [
	...HEAD,
	...[2, 31, 0, 120, 32, 55, 0],
	...[2, 0, 7, -1, 0, 1, 9, 180, 1],
	...[1, 0, 60, 0, 11, 900, 100, 0],
];

it("reads what stands and who holds the keep", () => {
	const bastions = decodeBastions(Int32Array.from(WORDS));
	expect(bastions).toMatchObject({
		outwall: OUTWALL,
		hoarding: { cost: goods({ wood: 10 }), buildTicks: 80 },
		outwork: { cost: goods({ wood: 30, stone: 120 }), buildTicks: 250 },
		leastMen: 4,
		outworks: [
			{ owner: 0, line: 7, buildTicks: null, hasBuilders: false },
			{ owner: 1, line: 9, buildTicks: 180, hasBuilders: true },
		],
		garrisons: [
			{
				owner: 0,
				squad: 60,
				kind: "spearman",
				men: 11,
				hp: 900,
				manHp: 100,
				answer: "ok",
			},
		],
	});
	expect(bastions.hoardings).toEqual(
		new Map([
			[31, { readyTicks: 0, burnTicks: 120 }],
			[32, { readyTicks: 55, burnTicks: 0 }],
		]),
	);
});

it("refuses words of another length", () => {
	for (const words of [[...WORDS, 0], WORDS.slice(0, -1), []]) {
		expect(() => decodeBastions(Int32Array.from(words))).toThrow(/bastions/);
	}
});

it("comes with every snapshot of a match with research and only there", async () => {
	const { first, walls } = await begin(true);
	expect(first?.bastions).toMatchObject({
		outwall: OUTWALL,
		outworks: [],
		garrisons: [],
	});
	expect(walls?.outwall).toEqual(OUTWALL);
	const plain = await begin(false);
	expect(plain.first?.bastions).toBeUndefined();
	expect(plain.walls?.outwall).toBeUndefined();
});

it("shows an outwall as a low wall", () => {
	const walls = decodeWalls(wallWords(OUTWALL_ID), OUTWALL);
	expect(walls.pieces[0]).toMatchObject({ part: "wall", isOutwall: true });
	expect(walls.outwall).toEqual(OUTWALL);
	const [high] = decodeWalls(wallWords(1)).pieces;
	expect(high?.part).toBe("wall");
	expect(high?.isOutwall).toBeUndefined();
});

/** A single piece with the part of an id, all else as in a new match. */
function wallWords(part: number): Int32Array {
	const rules = WALL_PARTS.flatMap(() => [0, 1, 0, 0, 0, 10, 10, 300, 0]);
	const piece = [88, 1290, 0, part, 0, 10, 3, 1, -1, 0, 0, 0, 0];
	return Int32Array.from([
		...[128, 0, 50, 4, 50, 40, WALL_PARTS.length],
		...rules,
		...[1, ...piece],
		...[0, 0],
	]);
}

it("names everything by the ids of the simulation", async () => {
	expect(COMMANDS).toMatchObject({
		buildOutwall: 44,
		buildHoarding: 45,
		garrison: 46,
		buildOutwork: 47,
	});
	expect(LAID_LINES).toEqual([...EVERY_LINE, "outwall"]);
	expect(NAMED_REASONS).toEqual([...EVERY_REASON, "tooNearMarket"]);
	expect(NAMED_EVENTS).toEqual([...EVENT_KINDS, "keepHolds"]);
	expect(OUTWALL_ID).toBe(WALL_PARTS.length);
	const { client } = await begin(true);
	const at = tileOperand({ x: 40, y: 40 });
	for (const order of [
		{ kind: "buildOutwall", a: at, b: at },
		{ kind: "buildHoarding", a: 1 },
		{ kind: "garrison", a: 1, b: 1 },
		{ kind: "buildOutwork", a: 1, b: at },
	] as const) {
		expect(await client.command(order)).toBe("notResearched");
	}
	const ends = [
		{ x: 40, y: 40 },
		{ x: 44, y: 40 },
	] as const;
	expect((await client.planLine("outwall", ...ends)).reason).toBe(
		"notResearched",
	);
});
