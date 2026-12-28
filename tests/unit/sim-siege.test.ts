/**
 * Siege gear, fire and bees from `sim.wasm` to the client of the worker. Needs
 * `npm run build:sim`. The rules are tested in `tests/sim/siege_*.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import texts from "../../src/i18n/de.json";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import {
	decodeSiege,
	decodeSiegeRules,
	decodeSnapshot,
} from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	ALL_EVENTS,
	ALL_REASONS,
	ANSWERS,
	COMMANDS,
	EVENTS,
	type FromWorker,
	type GameEvent,
	GEAR,
	SIEGE_EVENTS,
	SIEGE_REASONS,
	type Siege,
	THROWN,
	tileOperand,
} from "../../src/sim/protocol";
import { News } from "../../src/ui/news";

const wasm = readFileSync("src/sim/generated/sim.wasm");

async function connected() {
	const engine = await loadEngine(wasm);
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => host.receive(message),
		terminate: vi.fn(),
	};
	const sent: FromWorker[] = [];
	const host = new SimHost(
		engine,
		(data) => {
			sent.push(data);
			worker.onmessage?.({ data } as MessageEvent<FromWorker>);
		},
		engine,
	);
	const client = createSimClient(worker);
	const { map, definitions } = await client.start({
		seed: 5,
		difficulty: "hard",
		land: { size: 128, seats: 2 },
	});
	return { client, engine, host, map, definitions, sent };
}

const news = (kind: GameEvent["kind"], owner: number, a: number) => {
	const list = new News();
	list.add([{ kind, owner, x: 1, y: 1, a }], 0);
	return list.current(0)?.text ?? null;
};

describe("a siege", () => {
	it("has its numbers behind those that were there", () => {
		expect(GEAR).toEqual(["ladder", "ram", "sling", "shelter"]);
		expect(THROWN).toEqual(["pitch", "bees"]);
		expect(ANSWERS.slice(0, ALL_REASONS.length)).toEqual(ALL_REASONS);
		expect(ANSWERS.indexOf("needsSappers")).toBe(40);
		expect(ANSWERS.slice(-1)).toEqual(["ridersServeNoGear"]);
		expect(ANSWERS).toHaveLength(51);
		expect(ALL_EVENTS.slice(0, EVENTS.length)).toEqual(EVENTS);
		expect(ALL_EVENTS.indexOf("gearReady")).toBe(16);
		expect(ALL_EVENTS).toHaveLength(27);
		const { buildGear, takeGear, useGear, attackGear } = COMMANDS;
		expect([buildGear, takeGear, useGear, attackGear]).toEqual([
			26, 27, 28, 29,
		]);
		const { throw: thrown, douse, dropStones, buildPostern } = COMMANDS;
		expect([thrown, douse, dropStones, buildPostern]).toEqual([30, 31, 32, 33]);
	});

	it("has a sentence for every reason", () => {
		const missing = SIEGE_REASONS.filter(
			(reason) => !(`reason.${reason}` in texts),
		);
		expect(missing).toEqual([]);
	});

	it("tells prices and rules at the start, as the plan sets them", async () => {
		const { client, definitions } = await connected();
		let siege: Siege | undefined;
		client.onSiege((next) => {
			siege = next;
		});
		expect(siege?.gear).toEqual([]);
		expect(siege?.fires).toEqual([]);
		const { gear, pitch, bees, postern, ...rules } = definitions.siege ?? {};
		const none = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
		expect(gear?.ladder).toEqual({
			cost: { ...none, wood: 10 },
			work: 1500,
			hp: 100,
		});
		expect(gear?.ram).toMatchObject({ cost: { wood: 90 }, hp: 600 });
		expect(gear?.sling).toMatchObject({ cost: { wood: 80 }, work: 6000 });
		expect(gear?.shelter).toMatchObject({ cost: { wood: 30 }, hp: 400 });
		expect(pitch).toEqual({
			cost: { ...none, wood: 5, coins: 4 },
			ticks: 150,
			restTicks: 100,
		});
		expect(bees).toEqual({
			cost: { ...none, food: 12 },
			ticks: 120,
			restTicks: 200,
			reachMeters: 6,
		});
		expect(postern).toEqual({ ...none, wood: 10, stone: 20 });
		expect(rules).toMatchObject({
			crewMin: 4,
			crewMost: 8,
			decayTicks: 600,
			slingNearMeters: 20,
			slingFarMeters: 48,
			throwMeters: 20,
		});
	});

	it("answers orders and questions with the same reason", async () => {
		const { client } = await connected();
		const at = tileOperand({ x: 5, y: 5 });
		for (const command of [
			{ kind: "buildGear", a: 999, b: 0, c: at },
			{ kind: "throw", a: 999, b: 0, c: at },
			{ kind: "douse", a: 999, b: at },
			{ kind: "dropStones", a: 999, b: 1 },
		] as const) {
			const answer = await client.command(command);
			expect(answer, command.kind).not.toBe("ok");
			expect(await client.planSiege(command)).toBe(answer);
		}
		// Neither changed anything.
		const wall = { kind: "buildPostern", a: at } as const;
		expect(await client.planSiege(wall)).toBe("needsStraightWall");
	});

	it("is told only when something happens", async () => {
		const { client, engine, host, sent } = await connected();
		const lists = () =>
			sent.filter((data) => data.type === "snapshot" && data.siege).length;
		expect(lists()).toBe(1);
		client.setSpeed("normal");
		host.wake(0);
		host.wake(1000);
		expect(lists(), "nothing changes, nothing is sent").toBe(1);
		const [own] = await firstSquad(engine);
		if (!own) throw new Error("no squad");
		const seen: Siege[] = [];
		client.onSiege((siege) => seen.push(siege));
		const near = { x: Math.floor(own.x) + 2, y: Math.floor(own.y) + 2 };
		// The squads of the computer throw too, only their player differs.
		const place = tileOperand(near);
		expect(engine.command(1, COMMANDS.throw, own.id, 1, place, 0)).toBe(0);
		host.wake(2000);
		const swarm = seen.at(-1)?.swarms[0];
		expect(swarm).toMatchObject({ x: near.x + 0.5, y: near.y + 0.5 });
		expect(swarm?.ticksLeft).toBeGreaterThan(100);
	});

	it("begins anew with the next match", async () => {
		const { client } = await connected();
		const seen: Siege[] = [];
		client.onSiege((siege) => seen.push(siege));
		await client.load(await client.save());
		expect(seen).toHaveLength(2);
		expect(seen[1]).toEqual(seen[0]);
	});

	/** The computer trains its first squad after some minutes. */
	async function firstSquad(
		engine: Awaited<ReturnType<typeof connected>>["engine"],
	) {
		for (let tick = 0; tick < 9000; tick += 100) {
			for (let i = 0; i < 100; i++) engine.tick();
			const { squads } = decodeSnapshot(engine.snapshot());
			const own = squads.filter((squad) => squad.owner === 1);
			if (own.length > 0) return own;
		}
		return [];
	}
});

describe("lists of a siege", () => {
	/** One ladder that leans, one fire, one stone in the air. */
	const words = [
		[128, 50, 1],
		[7, 1, 0, 0, 65536, 1024, 90, 0, 6, 30, 3, 2, 0, 12, 400, 2, 600, 0, 1],
		// Its last word is the side that threw it, -1 for nobody.
		[2, 129, 40, 140, 1, 130, 40, 140, -1],
		[0],
		[1, 9, 1, 1024, 2048, 3072, 4096, 45, 65],
		[1, 3, 77],
		[1, 12, 130, 15],
		[1, 21],
		[2, 12, 13],
	].flat();

	it("are read in their order", () => {
		const siege = decodeSiege(Int32Array.from(words));
		expect(siege.gear).toEqual([
			{
				id: 7,
				owner: 1,
				kind: "ladder",
				squad: null,
				x: 64,
				y: 1,
				hp: 90,
				workLeft: 0,
				crew: 6,
				work: 30,
				goal: 3,
				side: "north",
				burnTicks: 0,
				push: 12,
				pushLimit: 400,
				climbers: 2,
				decaysInTicks: 600,
				isStung: false,
				isStanding: true,
			},
		]);
		expect(siege.fires).toEqual([
			{ x: 1, y: 1, ticksLeft: 40, restTicks: 140, owner: 1 },
			{ x: 2, y: 1, ticksLeft: 40, restTicks: 140, owner: null },
		]);
		expect(siege.stones).toEqual([
			{
				id: 9,
				owner: 1,
				from: { x: 1, y: 2 },
				to: { x: 3, y: 4 },
				startTick: 45,
				landTick: 65,
			},
		]);
		expect(siege.burningPieces.get(3)).toBe(77);
		expect(siege.dousing).toEqual([{ squad: 12, x: 2, y: 1, ticks: 15 }]);
		expect([...siege.posterns]).toEqual([21]);
		expect([...siege.stoneSquads]).toEqual([12, 13]);
	});

	it("are refused when they are damaged", () => {
		const short = Int32Array.from(words.slice(0, -1));
		expect(() => decodeSiege(short)).toThrow();
		const long = Int32Array.from([...words, 0]);
		expect(() => decodeSiege(long)).toThrow();
		expect(() => decodeSiegeRules(Int32Array.of(99, 1))).toThrow();
	});
});

describe("news of a siege", () => {
	it("say what happened to whom", () => {
		expect(news("gearReady", 0, 1)).toBe("Deine Ramme ist fertig.");
		expect(news("gearReady", 1, 1)).toBeNull();
		expect(news("gearBurns", 0, 1)).toBe("Deine Ramme brennt. Lösch sie.");
		expect(news("ladderFell", 0, 0)).toBe("Deine Leiter ist gefallen.");
		expect(news("ladderAtWall", 0, 9)).toBe("Leitern an deiner Mauer.");
		expect(news("menOnWall", 0, 0)).toBe("Deine Leute sind auf der Mauer.");
		expect(news("menOnWall", 1, 0)).toBe("Feinde sind auf deiner Mauer.");
		expect(news("wallBurns", 0, 0)).toBe("Deine Palisade brennt.");
		expect(news("wallBurns", 0, 2)).toBe("Dein Tor brennt.");
		expect(news("wallBurns", 1, 0)).toBeNull();
		expect(news("fireOut", 0, 0)).toBe("Das Feuer ist gelöscht.");
	});

	it("exist for every event of the own side", () => {
		const silent = SIEGE_EVENTS.filter((kind) => news(kind, 0, 1) === null);
		expect(silent).toEqual([]);
	});
});
