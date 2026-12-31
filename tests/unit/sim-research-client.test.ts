/**
 * Research from `sim.wasm` to the client: the marker of a match, the table, the state in every
 * snapshot, the scriptorium, reasons and events. Needs `npm run build:sim`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import texts from "../../src/i18n/de.json";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeResearch, decodeResearchRules } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	ADVANCES,
	ALL_BUILDINGS,
	COMMANDS,
	EVENT_KINDS,
	EVERY_ANSWER,
	EVERY_BUILDING,
	EVERY_EVENT,
	EVERY_REASON,
	type FromWorker,
	type Houses,
	type Land,
	RESEARCH_BUILDINGS,
	RESEARCH_EVENTS,
	RESEARCH_REASONS,
	type Snapshot,
} from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");
const LAND: Land = { size: 128, seats: 2 };
const PAIR: Houses = { own: "sturmhut", foe: "binsenfurt" };
const SETUP = {
	seed: 9,
	difficulty: "easy",
	land: LAND,
	houses: PAIR,
} as const;

let engine: Awaited<ReturnType<typeof loadEngine>>;
beforeEach(async () => {
	engine = await loadEngine(wasm);
});

function connected() {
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
	return { client, seen };
}

/** Coins are missing at the beginning, so the scriptorium is put where the castle stands. */
async function withDesk() {
	const { client, seen } = connected();
	const started = await client.start({ ...SETUP, research: true });
	const castle = seen
		.at(-1)
		?.buildings.find(({ kind, owner }) => kind === "castle" && owner === 0);
	if (!castle) throw new Error("no castle");
	for (let far = 5; far < 12; far++) {
		for (let across = -far; across <= far; across++) {
			const at = [castle.x + far, castle.y + across] as const;
			if ((await client.canPlace("scriptorium", ...at, 0)) !== "ok") continue;
			const [b, c] = at;
			const a = EVERY_BUILDING.indexOf("scriptorium");
			expect(await client.command({ kind: "build", a, b, c })).toBe("ok");
			return { client, seen, started };
		}
	}
	throw new Error("no place");
}

describe("the lists of the protocol", () => {
	it("go on behind the ids that were there before", () => {
		expect(COMMANDS.research).toBe(35);
		expect(EVERY_BUILDING).toEqual([...ALL_BUILDINGS, ...RESEARCH_BUILDINGS]);
		expect(EVERY_BUILDING.indexOf("scriptorium")).toBe(22);
		expect(EVERY_REASON).toEqual([...EVERY_ANSWER, ...RESEARCH_REASONS]);
		expect(EVERY_REASON.indexOf("needsScriptorium")).toBe(53);
		expect(EVENT_KINDS).toEqual([...EVERY_EVENT, ...RESEARCH_EVENTS]);
		expect(ADVANCES).toHaveLength(21);
	});

	it("have words for everything", () => {
		const needed = [
			...RESEARCH_REASONS.map((reason) => `reason.${reason}`),
			...ADVANCES.flatMap((id) =>
				["name", "does", "how"].map((part) => `research.${id}.${part}`),
			),
			"building.scriptorium.name",
			"building.scriptorium.does",
		];
		for (const key of needed) expect(texts).toHaveProperty([key]);
	});
});

describe("a match with research", () => {
	it("tells its rules at the start and its state in every snapshot", async () => {
		const { client, seen } = connected();
		const { definitions, setup } = await client.start({
			...SETUP,
			research: true,
		});
		expect(setup).toEqual({ ...SETUP, research: true });
		const rules = definitions.research;
		expect(rules?.scribes).toBe(2);
		expect(rules?.advances.tollRight).toEqual({
			way: "trade",
			step: 3,
			alternative: "escortRight",
			coins: 110,
			ticks: 1200,
		});
		expect(rules?.advances.smithcraft).toMatchObject({ way: "war", step: 1 });
		expect(rules?.buildings).toHaveLength(1);
		expect(rules?.buildings[0]).toMatchObject({
			kind: "scriptorium",
			size: 2,
			cost: { wood: 40, stone: 30 },
			workers: 2,
			buildSeconds: 20,
		});
		const state = seen.at(-1)?.research;
		expect(state?.known).toEqual(new Set());
		expect(state).toMatchObject({
			running: null,
			scribes: 0,
			hasDesk: false,
			foe: null,
		});
		expect(state?.answers.smithcraft).toBe("needsScriptorium");
		expect(state?.answers.marchOrder).toBe("earlierStep");
	});

	it("is told apart from one without", async () => {
		const { client, seen } = connected();
		const { definitions, setup } = await client.start(SETUP);
		expect(definitions.research).toBeUndefined();
		expect(setup).toEqual(SETUP);
		expect(seen.at(-1)).not.toHaveProperty("research");
		expect(await client.command({ kind: "research", a: 14 })).toBe(
			"unknownTarget",
		);
	});

	it("needs houses", () => {
		expect(() => engine.create(9, 0, LAND, undefined, true)).toThrow("houses");
	});

	it("builds the scriptorium, studies and unlocks the smithy", async () => {
		const { client, seen } = await withDesk();
		const smithy = ALL_BUILDINGS.indexOf("smithy");
		const last = () => seen.at(-1);
		expect(last()?.buildings.at(-1)?.kind).toBe("scriptorium");
		expect(await client.canPlace("smithy", 20, 20, 0)).toBe("notResearched");
		for (let tick = 0; tick < 1200; tick++) engine.tick();
		const a = ADVANCES.indexOf("smithcraft");
		expect(await client.command({ kind: "research", a })).toBe("ok");
		expect(last()?.research?.running).toEqual({
			advance: "smithcraft",
			left: 1200,
		});
		expect(last()?.research?.answers.marketOrder).toBe("researchRunning");
		const again = await client.command({ kind: "research", a });
		expect(again).not.toBe("ok");
		const save = await client.save();
		const events: string[] = [];
		client.onSnapshot(({ events: all }) =>
			events.push(...all.map(({ kind }) => kind)),
		);
		for (let round = 0; round < 40; round++) {
			for (let tick = 0; tick < 50; tick++) engine.tick();
			await client.command({ kind: "setPriority", a: -1 });
			if (last()?.research?.known.has("smithcraft")) break;
		}
		expect(last()?.research?.known).toEqual(new Set(["smithcraft"]));
		expect(events).toContain("researchDone");
		const { b, c } = { b: 20, c: 20 };
		expect(await client.command({ kind: "build", a: smithy, b, c })).not.toBe(
			"notResearched",
		);

		// The same save goes on in the middle of the study, also when it is played again.
		for (const how of ["load", "prove"] as const) {
			const { setup, definitions } = await client[how](save);
			expect(setup).toEqual({ ...SETUP, research: true });
			expect(definitions.research).toBeDefined();
			expect(last()?.research?.running?.left).toBe(1200);
		}
	});

	it("refuses words of a wrong length", () => {
		expect(() => decodeResearch(Int32Array.of(0, -1, 0))).toThrow("research");
		expect(() => decodeResearchRules(Int32Array.of(1, 21, 5))).toThrow(
			"research",
		);
	});
});
