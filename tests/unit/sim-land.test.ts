/**
 * New lands from `sim.wasm` to the client of the worker. Needs `npm run build:sim`.
 * The rules of a good land are tested in `tests/sim/land.rs` and `tests/sim/rivers.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeMap } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	type FromWorker,
	isLand,
	type Land,
	TERRAINS,
	type ToWorker,
} from "../../src/sim/protocol";
import {
	landsNatively,
	playLands,
	recordLandNatively,
} from "../support/native-land";

const wasm = readFileSync("src/sim/generated/sim.wasm");
const SMALL: Land = { size: 128, seats: 3 };

/** The real simulation behind the client, without a worker in between. */
async function connected() {
	const engine = await loadEngine(wasm);
	const sent: ToWorker[] = [];
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => {
			sent.push(message);
			host.receive(message);
		},
		terminate: vi.fn(),
	};
	const host = new SimHost(
		engine,
		(data) => worker.onmessage?.({ data } as MessageEvent<FromWorker>),
		engine,
	);
	return { client: createSimClient(worker), engine, sent };
}

describe("a match on a new land", () => {
	it("knows its seed, seats, markets and the course of the water", async () => {
		const { client } = await connected();
		const { map } = await client.start({
			seed: 4_000_000_000,
			difficulty: "easy",
			land: SMALL,
		});
		expect([map.width, map.height]).toEqual([128, 128]);
		expect(map.seed).toBe(4_000_000_000);
		expect(map.starts).toHaveLength(3);
		expect(map.castles).toEqual(map.starts?.slice(0, 2));
		expect(map.markets).toHaveLength(3);
		expect(map.flow).toHaveLength(128 * 128);
		const wet = ["water", "ford", "bridge"];
		for (const [tile, course] of (map.flow ?? []).entries()) {
			const terrain = TERRAINS[map.terrain[tile] ?? -1] ?? "";
			expect(course > 0).toBe(wet.includes(terrain));
			expect(course).toBeLessThanOrEqual(9);
		}
	});

	it("stays on the first land when none is asked for", async () => {
		const { client, sent } = await connected();
		const { map } = await client.start({ seed: 5, difficulty: "easy" });
		expect(sent[0]).toEqual({ type: "start", seed: 5, difficulty: "easy" });
		expect(map.width).toBe(96);
		for (const field of ["seed", "starts", "markets", "flow"]) {
			expect(map).not.toHaveProperty(field);
		}
	});

	it("comes back from a save with everything", async () => {
		const first = await connected();
		const options = { seed: 9, difficulty: "hard", land: SMALL } as const;
		const { map } = await first.client.start(options);
		const save = await first.client.save();
		const second = await connected();
		await expect(second.client.load(save)).resolves.toMatchObject({ map });
	});

	it("does not begin on a land that does not exist", async () => {
		const { client, engine } = await connected();
		await client.start({ seed: 9, difficulty: "easy" });
		const before = engine.save();
		const land = { size: 100, seats: 2 } as unknown as Land;
		expect(() => engine.create(1, 0, land)).toThrow("100");
		expect(engine.save()).toEqual(before);
		await expect(
			client.start({ seed: 1, difficulty: "easy", land }),
		).rejects.toThrow("100");
	});
});

describe("the preview of a land", () => {
	it("is the land of the later match and leaves the running one alone", async () => {
		const { client, engine } = await connected();
		await client.start({ seed: 1, difficulty: "easy" });
		const before = engine.save();
		const preview = await client.preview({ seed: 12, land: SMALL });
		expect(engine.save()).toEqual(before);
		expect(decodeMap(engine.map()).width).toBe(96);
		const { map } = await client.start({
			seed: 12,
			difficulty: "easy",
			land: SMALL,
		});
		expect(preview).toEqual(map);
	});

	it("works before any match", async () => {
		const { client } = await connected();
		const land = { size: 256, seats: 4 } as const;
		const map = await client.preview({ seed: 3, land });
		expect(map.width).toBe(256);
		expect(map.starts).toHaveLength(4);
	});

	it("gives every request its own answer", async () => {
		const { client } = await connected();
		const seeds = [1, 2, 3];
		const maps = await Promise.all(
			seeds.map((seed) => client.preview({ seed, land: SMALL })),
		);
		expect(maps.map((map) => map.seed)).toEqual(seeds);
	});

	it("rejects a land that does not exist and goes on", async () => {
		const { client } = await connected();
		const land = { size: 64, seats: 2 } as unknown as Land;
		await expect(client.preview({ seed: 3, land })).rejects.toThrow("64");
		await expect(
			client.preview({ seed: 3, land: SMALL }),
		).resolves.toMatchObject({ width: 128 });
	});

	it("rejects when the worker fails", async () => {
		const worker: WorkerLike = {
			onmessage: null,
			onerror: null,
			postMessage: vi.fn(),
			terminate: vi.fn(),
		};
		const client = createSimClient(worker);
		const open = client.preview({ seed: 3, land: SMALL });
		worker.onerror?.({ message: "gone" } as ErrorEvent);
		await expect(open).rejects.toThrow("gone");
		await expect(client.preview({ seed: 3, land: SMALL })).rejects.toThrow(
			"gone",
		);
	});
});

it("knows which lands exist", () => {
	expect(isLand(SMALL)).toBe(true);
	expect(isLand({ size: 256, seats: 4 })).toBe(true);
	for (const land of [
		{ size: 96, seats: 2 },
		{ size: 128, seats: 5 },
		{ size: 128, seats: 2.5 },
	]) {
		expect(isLand(land)).toBe(false);
	}
});

it("draws and plays the same as natively", async () => {
	const lands = landsNatively();
	expect(lands).toHaveLength(48);
	const recording = recordLandNatively();
	const url = `data:application/wasm;base64,${wasm.toString("base64")}`;
	const played = await playLands({ url, lands, recording });
	expect(played.drawn).toEqual(lands);
	expect(played.loaded).toBe(0);
	expect(played.sums).toEqual(recording.sums);
	expect(played.half).toEqual(recording.half);
}, 300_000);
