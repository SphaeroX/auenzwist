/**
 * Walls from `sim.wasm` to the client of the worker. Needs `npm run build:sim`.
 * The rules are tested in `tests/sim/walls_*.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import texts from "../../src/i18n/de.json";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeLinePlan, decodeWalls } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	ALL_REASONS,
	COMMANDS,
	EVENTS,
	type FromWorker,
	GATE_MODES,
	type GameMap,
	LINES,
	REASONS,
	tileOperand,
	WALL_PARTS,
	WALL_REASONS,
	WALL_STAGES,
	type WallSimClient,
	type Walls,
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
	let sent = 0;
	const host = new SimHost(
		engine,
		(data) => {
			if (data.type === "snapshot" && data.walls) sent++;
			worker.onmessage?.({ data } as MessageEvent<FromWorker>);
		},
		engine,
	);
	const client = createSimClient(worker);
	const { map } = await client.start({
		seed: 5,
		difficulty: "easy",
		land: { size: 128, seats: 2 },
	});
	client.setSpeed("fast");
	let now = 0;
	host.wake(now);
	return {
		client,
		map,
		sent: () => sent,
		/** So many seconds of the match. */
		play(seconds: number) {
			for (let i = 0; i < seconds * 10; i++) {
				now += 50;
				host.wake(now);
			}
		},
	};
}

/** The first five tiles in a row where a palisade can be put. */
async function freeLine(client: WallSimClient, map: GameMap) {
	const castle = map.castles[0] ?? { x: 0, y: 0 };
	for (let y = castle.y + 9; y < castle.y + 20; y++) {
		for (let x = castle.x - 8; x < castle.x + 8; x++) {
			const [from, to] = [
				{ x, y },
				{ x: x + 4, y },
			];
			const plan = await client.planLine("palisade", from, to);
			if (plan.reason === "ok" && plan.cost.wood === 20) return { from, to };
		}
	}
	throw new Error("no free line");
}

describe("walls", () => {
	it("have their numbers behind those that were there", () => {
		expect(LINES).toEqual(["way", "palisade", "wall"]);
		expect(ALL_REASONS.slice(0, REASONS.length)).toEqual(REASONS);
		expect(ALL_REASONS.indexOf("needsStraightWall")).toBe(32);
		expect(ALL_REASONS).toHaveLength(40);
		expect(EVENTS.slice(11)).toEqual([
			"wallLost",
			"menFellWithWall",
			"wallAttacked",
			"wallMended",
			"sappersWait",
		]);
		const { buildGate, buildTower, setGate, attackWall, mendWall } = COMMANDS;
		expect([buildGate, buildTower, setGate, attackWall, mendWall]).toEqual([
			21, 22, 23, 24, 25,
		]);
	});

	it("have a sentence for every reason", () => {
		const missing = WALL_REASONS.filter(
			(reason) => !(`reason.${reason}` in texts),
		);
		expect(missing).toEqual([]);
	});

	it("tell their prices and rules at once", async () => {
		const { client, sent } = await connected();
		let walls: Walls | undefined;
		client.onWalls((next) => {
			walls = next;
		});
		expect(sent()).toBe(1);
		expect(walls?.pieces).toEqual([]);
		expect(walls?.rubble).toEqual([]);
		expect(walls?.menOnTop.size).toBe(0);
		// Price, strength, seconds, metres and crown as the plan sets them.
		const { palisade, palisadeGate, wall, gate, tower } = walls?.parts ?? {};
		const none = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
		expect(palisade).toEqual({
			cost: { ...none, wood: 4 },
			hp: 600,
			buildTicks: 20,
			heightMeters: 3,
			hasCrown: false,
		});
		expect(palisadeGate).toMatchObject({ cost: { wood: 12 }, hp: 450 });
		expect(wall).toMatchObject({
			cost: { ...none, stone: 28 },
			hp: 2400,
			buildTicks: 60,
			heightMeters: 5,
			hasCrown: true,
		});
		expect(gate).toMatchObject({ cost: { wood: 15, stone: 40 }, hp: 1600 });
		expect(tower).toMatchObject({
			cost: { wood: 10, stone: 60 },
			hp: 3200,
			heightMeters: 8,
		});
		expect(walls?.rules).toEqual({
			reachMeters: 6,
			coverPercent: 50,
			menPerPiece: 4,
			fallPercent: 50,
			mendPerGood: 40,
		});
	});

	it("are planned, built, given a gate and torn down", async () => {
		const { client, map, play, sent } = await connected();
		let walls: Walls | undefined;
		client.onWalls((next) => {
			walls = next;
		});
		const { from, to } = await freeLine(client, map);
		const plan = await client.planLine("palisade", from, to);
		expect(plan.locksIn).toBe(false);
		expect(sent()).toBe(1);
		const middle = { x: from.x + 2, y: from.y };
		expect(await client.planPart("gate", middle)).toBe("needsStraightWall");
		expect(await client.planPart("tower", middle)).toBe("needsStoneWall");

		const order = {
			kind: "buildLine",
			a: LINES.indexOf("palisade"),
			b: tileOperand(from),
			c: tileOperand(to),
		} as const;
		expect(await client.command(order)).toBe("ok");
		expect(sent()).toBe(2);
		expect(walls?.pieces.map(({ x, y }) => ({ x, y }))).toEqual(
			plan.tiles.map(({ x, y }) => ({ x, y })),
		);
		expect(walls?.pieces[0]).toMatchObject({
			owner: 0,
			part: "palisade",
			stage: "intact",
			hp: 600,
			isUp: false,
			becomes: null,
			readyTick: 20,
			mode: "automatic",
			state: "automatic",
		});
		expect(new Set(walls?.pieces.map(({ line }) => line)).size).toBe(1);
		expect(await client.planPart("gate", middle)).toBe("notFinished");

		play(12);
		expect(walls?.pieces.every(({ isUp }) => isUp)).toBe(true);
		expect(await client.planPart("tower", middle)).toBe("needsStoneWall");
		expect(await client.planPart("gate", from)).toBe("needsStraightWall");
		expect(await client.planPart("gate", middle)).toBe("ok");
		const gate = { kind: "buildGate", a: tileOperand(middle) } as const;
		expect(await client.command(gate)).toBe("ok");
		expect(walls?.pieces[2]).toMatchObject({
			part: "palisade",
			becomes: "palisadeGate",
		});
		play(6);
		const built = walls?.pieces[2];
		expect(built).toMatchObject({ part: "palisadeGate", becomes: null });
		expect(await client.planPart("gate", middle)).toBe("gateStandsHere");

		const id = built?.id ?? 0;
		const shut = GATE_MODES.indexOf("shut");
		const order2 = { kind: "setGate", a: id, b: shut } as const;
		expect(await client.command(order2)).toBe("ok");
		expect(walls?.pieces[2]).toMatchObject({ mode: "shut", state: "shut" });

		// The gate stays, the drawn wall goes as a whole.
		const before = sent();
		const first = walls?.pieces[0]?.id ?? 0;
		expect(await client.command({ kind: "demolish", a: first })).toBe("ok");
		expect(walls?.pieces.map((piece) => piece.id)).toEqual([id]);
		expect(sent()).toBe(before + 1);
		play(1);
		expect(sent(), "nothing changes, nothing is sent").toBe(before + 1);
	});

	it("are told again after loading", async () => {
		const { client, map } = await connected();
		const { from, to } = await freeLine(client, map);
		const line = { b: tileOperand(from), c: tileOperand(to) };
		await client.command({ kind: "buildLine", a: 1, ...line });
		const data = await client.save();
		const other = await connected();
		const seen: Walls[] = [];
		other.client.onWalls((walls) => seen.push(walls));
		await other.client.load(data);
		expect(seen).toHaveLength(2);
		expect(seen[1]?.pieces).toHaveLength(5);
	});
});

describe("damaged lists of walls", () => {
	it("are noticed", () => {
		expect(() => decodeWalls(Int32Array.of(128, 1536))).toThrow();
		const unknown = Int32Array.of(ALL_REASONS.length, 0, 0, 0, 0, 0, 128, 0, 0);
		expect(() => decodeLinePlan(unknown)).toThrow();
		const locked = Int32Array.of(0, 0, 0, 0, 0, 0, 128, 0, 1);
		expect(decodeLinePlan(locked).locksIn).toBe(true);
	});

	it("name four stages and five parts", () => {
		expect(WALL_STAGES).toEqual(["intact", "damaged", "brittle", "collapsed"]);
		expect(WALL_PARTS).toHaveLength(5);
	});
});
