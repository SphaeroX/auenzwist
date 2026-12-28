/**
 * All kinds of troops, squads in a fight and arrows from `sim.wasm` to the client of the worker.
 * Needs `npm run build:sim`. The rules are tested in `tests/sim/war_*.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import {
	decodeSnapshot,
	decodeWar,
	decodeWarDefinitions,
} from "../../src/sim/decode";
import { type Engine, loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	ALL_BUILDINGS,
	ALL_TROOPS,
	BUILDING,
	type FromWorker,
	LATER_TROOPS,
	PLAYER,
	PROTOCOL_VERSION,
	REASONS,
	SNAPSHOT_HEADER,
	type Snapshot,
	SQUAD,
	TROOPS,
} from "../../src/sim/protocol";
import { kindOfTroop } from "../../src/world/figure-look";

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

describe("definitions of war", () => {
	it("tell all kinds, the first three as before", async () => {
		const { definitions } = await connected();
		expect(ALL_TROOPS).toEqual([...TROOPS, ...LATER_TROOPS]);
		const troops = definitions.war?.troops ?? [];
		expect(troops.map(({ kind }) => kind)).toEqual(ALL_TROOPS);
		expect(definitions.troops).toHaveLength(TROOPS.length);
		for (const [i, troop] of definitions.troops.entries()) {
			expect(troops[i]).toMatchObject(troop);
		}
	});

	it("tell price, counter, needs and what a rider does to others", async () => {
		const { definitions } = await connected();
		const rider = definitions.war?.troops[5];
		// By hand from the table of the plan.
		expect(rider).toMatchObject({
			kind: "mountedKnight",
			cost: { wood: 10, stone: 0, iron: 35, food: 40, coins: 50 },
			trainSeconds: 50,
			figures: 6,
			hp: 170,
			damage: 21,
			attackSeconds: 1.2,
			closeDamage: 21,
			siegePercent: 20,
			arrowHarmPercent: 60,
			shoots: false,
			formations: ["line", "wedge"],
			counter: "spearman",
			needs: ["smithy", "grainField"],
		});
		expect(rider?.against).toEqual({
			spearman: 100,
			archer: 290,
			footKnight: 100,
			sapper: 200,
			shieldBearer: 100,
			mountedKnight: 100,
		});
		expect(definitions.war?.troops[1]).toMatchObject({
			formations: ["line"],
			counter: "mountedKnight",
			needs: [],
			shoots: true,
		});
	});

	it("tell formations and the rules of the field", async () => {
		const { definitions } = await connected();
		expect(definitions.war).toMatchObject({
			higherByMeters: 1,
			heightPercent: 120,
			rallyMorale: 40,
			lostAfterTicks: 300,
			mend: 4,
			help: 3,
			mendPerWood: 40,
			wedgeOnShieldsPercent: 78,
			formations: {
				line: { speed: 100, attack: 100, closeHarm: 100, arrowHarm: 100 },
				wedge: { speed: 115, attack: 130, closeHarm: 125, arrowHarm: 130 },
				shieldWall: { speed: 65, attack: 86, closeHarm: 88, arrowHarm: 25 },
			},
		});
	});

	it("refuse a list of the wrong length", () => {
		const list = new Int32Array(10 + 26 * 6 + 11);
		list[0] = PROTOCOL_VERSION;
		list[1] = 6;
		expect(() => decodeWarDefinitions(list)).toThrow("war definitions");
	});
});

describe("war", () => {
	it("comes with every snapshot", async () => {
		const { client, host } = await connected();
		const seen: Snapshot[] = [];
		client.onSnapshot((snapshot) => seen.push(snapshot));
		client.setSpeed("normal");
		host.wake(0);
		host.wake(100);
		const last = seen.at(-1);
		expect(last?.tick).toBeGreaterThan(0);
		expect(last?.war?.squads.size).toBe(last?.squads.length);
		expect(last?.war?.arrowCount).toBe(last?.projectileCount);
	});

	it("is read squad by squad and keeps the arrows raw", () => {
		const list = [
			...[PROTOCOL_VERSION, 3, 2],
			...[7, 1, 250, 8, 2 | 16, 1300, 9, 4 | 8, -20],
			...[31, 1440, 1110, 380, 32, 300, 290, 90],
		];
		const war = decodeWar(Int32Array.from(list));
		const calm = {
			flees: false,
			isHigher: false,
			isLower: false,
			works: false,
			isArmed: false,
		};
		expect([...war.squads]).toEqual([
			[7, { ...calm, flees: true, groundMeters: 2.5 }],
			[8, { ...calm, isHigher: true, isArmed: true, groundMeters: 13 }],
			[9, { ...calm, isLower: true, works: true, groundMeters: -0.2 }],
		]);
		expect(war.arrowCount).toBe(2);
		expect([...war.arrows]).toEqual([31, 1440, 1110, 380, 32, 300, 290, 90]);
		expect(() => decodeWar(Int32Array.from(list.slice(1)))).toThrow();
		expect(() => decodeWar(Int32Array.from(list.slice(0, -1)))).toThrow("war");
	});

	it("may be missing where only a part of the simulation runs", async () => {
		const real = await loadEngine(wasm);
		const plain: Engine = real;
		const sent: FromWorker[] = [];
		const host = new SimHost(plain, (message) => sent.push(message));
		host.receive({ type: "start", seed: 5, difficulty: "easy" });
		expect(sent.map(({ type }) => type)).toEqual(["started", "snapshot"]);
		expect(sent[1]).not.toHaveProperty("war");
	});
});

describe("the later troops", () => {
	it("are read as squad and in training", () => {
		const head = new Int32Array(SNAPSHOT_HEADER.length);
		head[SNAPSHOT_HEADER.version] = PROTOCOL_VERSION;
		head[SNAPSHOT_HEADER.winner] = -1;
		head[SNAPSHOT_HEADER.players] = 1;
		head[SNAPSHOT_HEADER.buildings] = 1;
		head[SNAPSHOT_HEADER.squads] = 1;
		const barracks = new Int32Array(BUILDING.stride);
		barracks[BUILDING.kind] = ALL_BUILDINGS.indexOf("barracks");
		barracks[BUILDING.training] = 5;
		const squad = new Int32Array(SQUAD.stride);
		squad[SQUAD.kind] = 3;
		const snapshot = decodeSnapshot(
			Int32Array.of(
				...head,
				...new Int32Array(PLAYER.stride),
				...barracks,
				...squad,
			),
		);
		expect(snapshot.buildings[0]?.training).toBe("mountedKnight");
		expect(snapshot.squads[0]?.kind).toBe("sapper");
	});

	it("bring reasons of their own", () => {
		expect(REASONS.slice(29)).toEqual([
			"needsSmithy",
			"needsGrainField",
			"fleeing",
		]);
	});

	it("have a figure of their own", () => {
		expect(ALL_TROOPS.map((_, id) => kindOfTroop(id))).toEqual([...ALL_TROOPS]);
	});
});
