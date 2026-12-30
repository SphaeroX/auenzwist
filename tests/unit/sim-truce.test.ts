/**
 * The letter of the first feud and the houses of a match, from `sim.wasm` to the client. Needs
 * `npm run build:sim`. The peace itself is tested in `tests/sim/truce.rs`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import texts from "../../src/i18n/de.json";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeFeudLetter, decodeSnapshot } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	ALL_EVENTS,
	ANSWERS,
	CEDE_COINS,
	COMMANDS,
	EVERY_ANSWER,
	EVERY_EVENT,
	FEUD_ANSWERS,
	type FromWorker,
	type Houses,
	HUMAN,
	type Land,
	type Snapshot,
	TRUCE_REASONS,
} from "../../src/sim/protocol";
import { News } from "../../src/ui/news";

const wasm = readFileSync("src/sim/generated/sim.wasm");
const LAND: Land = { size: 128, seats: 2 };
/** Binsenfurt begins its feud when its level does, unlike the other houses. */
const PAIR: Houses = { own: "sturmhut", foe: "binsenfurt" };
/** The letter of the first feud on "medium". */
const LETTER = 3300;
const END = 4200;

let engine: Awaited<ReturnType<typeof loadEngine>>;

beforeEach(async () => {
	engine = await loadEngine(wasm);
});

/** The real simulation behind the client, without a worker in between. */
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

function start(client: ReturnType<typeof connected>["client"]) {
	return client.start({
		seed: 9,
		difficulty: "medium",
		land: LAND,
		houses: PAIR,
	});
}

describe("the letter of the first feud", () => {
	it("goes on behind the ids that were there before", () => {
		expect(COMMANDS.answerFeud).toBe(34);
		expect(EVERY_ANSWER).toEqual([...ANSWERS, "truce"]);
		expect(EVERY_EVENT).toEqual([...ALL_EVENTS, "feudLetter"]);
		expect(FEUD_ANSWERS).toEqual(["accept", "cede"]);
	});

	it("has a sentence for every reason", () => {
		for (const reason of TRUCE_REASONS) {
			expect(texts).toHaveProperty([`reason.${reason}`]);
		}
	});

	it("reaches the client with sender, house and end, and takes one answer", async () => {
		const { client, seen } = connected();
		await start(client);
		expect(seen.at(-1)?.letter).toBeNull();
		for (let tick = 0; tick < LETTER; tick++) engine.tick();
		const refused = await client.command({ kind: "answerFeud", a: 2 });
		expect(refused).toBe("unknownTarget");
		const letter = {
			isOpen: true,
			from: 1,
			house: "binsenfurt",
			arrivedTick: LETTER,
			endTick: END,
			answer: null,
			hasGrace: true,
			isTruce: true,
		};
		expect(seen.at(-1)?.letter).toEqual(letter);
		const event = seen
			.flatMap((snapshot) => snapshot.events)
			.find((event) => event.kind === "feudLetter");
		expect(event).toMatchObject({ owner: 1, a: 2 });

		const coins = () => seen.at(-1)?.players[HUMAN]?.goods.coins ?? 0;
		const before = coins();
		expect(before).toBeGreaterThanOrEqual(CEDE_COINS);
		const cede = FEUD_ANSWERS.indexOf("cede");
		const answered = await client.command({ kind: "answerFeud", a: cede });
		expect(answered).toBe("ok");
		expect(before - coins()).toBe(CEDE_COINS);
		expect(seen.at(-1)?.letter).toEqual({
			...letter,
			isOpen: false,
			endTick: END + 600,
			answer: "cede",
		});
		expect(await client.command({ kind: "answerFeud", a: 0 })).toBe(
			"unknownTarget",
		);
	});

	it("comes back with a save", async () => {
		const { client, seen } = connected();
		await start(client);
		for (let tick = 0; tick < LETTER + 50; tick++) engine.tick();
		await client.command({ kind: "answerFeud", a: 0 });
		const letter = seen.at(-1)?.letter;
		expect(letter?.answer).toBe("accept");
		const save = await client.save();
		await client.start({ seed: 9, difficulty: "medium" });
		expect(seen.at(-1)?.letter).toBeNull();
		await client.load(save);
		expect(seen.at(-1)?.letter).toEqual(letter);
	});

	it("refuses an attack in peace with a reason that the client knows", async () => {
		const { client } = connected();
		await start(client);
		for (let tick = 0; tick < LETTER; tick++) engine.tick();
		// Nobody has a squad at first, so the computer is asked for its own one.
		let answer = -1;
		for (let tick = LETTER; tick < END - 1 && answer === -1; tick++) {
			engine.tick();
			const { squads, buildings } = decodeSnapshot(engine.snapshot());
			const own = squads.find((squad) => squad.owner !== HUMAN);
			const castle = buildings.find(
				({ kind, owner }) => kind === "castle" && owner === HUMAN,
			);
			if (!own || !castle) continue;
			const { attackBuilding } = COMMANDS;
			answer = engine.command(1, attackBuilding, own.id, castle.id, 0, 0);
		}
		expect(EVERY_ANSWER[answer]).toBe("truce");
		vi.spyOn(engine, "command").mockReturnValueOnce(answer);
		expect(await client.command({ kind: "retreat", a: 1 })).toBe("truce");
	});

	it("tells of a letter without grace", () => {
		const letter = decodeFeudLetter(Int32Array.of(0, 1, 3, 3301, -1, -1, 0, 0));
		expect(letter).toEqual({
			isOpen: false,
			from: 1,
			house: "quendelstein",
			arrivedTick: 3301,
			endTick: null,
			answer: null,
			hasGrace: false,
			isTruce: false,
		});
		const none = Int32Array.of(0, -1, -1, -1, -1, -1, 0, 0);
		expect(decodeFeudLetter(none)).toBeNull();
		expect(() => decodeFeudLetter(none.slice(1))).toThrow("letter");
	});

	it("is no message at the edge: it has a place of its own", () => {
		const news = new News();
		news.add([{ kind: "feudLetter", owner: 1, x: 9, y: 9, a: 1 }], 0);
		expect(news.current(1)).toBeNull();
	});
});

describe("the houses of a match", () => {
	it("are told at the start and after loading", async () => {
		const { client } = connected();
		expect((await start(client)).houses).toEqual(PAIR);
		const save = await client.save();
		const without = await client.start({ seed: 9, difficulty: "medium" });
		expect(without.houses).toBeUndefined();
		expect((await client.load(save)).houses).toEqual(PAIR);
	});

	it("are empty before the first match", () => {
		expect(engine.houses()).toBeUndefined();
	});
});
