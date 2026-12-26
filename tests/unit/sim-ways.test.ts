/**
 * Ways from `sim.wasm` to the client of the worker. Needs `npm run build:sim`.
 * The rules are tested in `tests/sim/ways.rs` and `tests/sim/trails.rs`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { decodeLinePlan, decodeWays } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import {
	type FromWorker,
	type GameMap,
	type LinePlan,
	REASONS,
	type TileSpot,
	tileOperand,
	type WaySimClient,
	type Ways,
} from "../../src/sim/protocol";

const wasm = readFileSync("src/sim/generated/sim.wasm");
const SMALL = { size: 128, seats: 2 } as const;

/** The real simulation behind the client, without a worker in between. */
async function connected() {
	const engine = await loadEngine(wasm);
	const received: string[] = [];
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => host.receive(message),
		terminate: vi.fn(),
	};
	const host = new SimHost(
		engine,
		(data) => {
			const withWays = data.type === "snapshot" && data.ways;
			received.push(withWays ? "snapshot with ways" : data.type);
			worker.onmessage?.({ data } as MessageEvent<FromWorker>);
		},
		engine,
	);
	return { client: createSimClient(worker), host, received };
}

/** The first five tiles in a row where a way can be laid, all of them new. */
async function freeLine(client: WaySimClient, map: GameMap) {
	const castle = map.castles[0] ?? { x: 0, y: 0 };
	for (let y = castle.y + 9; y < castle.y + 20; y++) {
		for (let x = castle.x - 8; x < castle.x + 8; x++) {
			const [from, to] = [
				{ x, y },
				{ x: x + 4, y },
			];
			const plan = await client.planLine("way", from, to);
			if (plan.reason === "ok" && plan.cost.wood === 5) return { from, to };
		}
	}
	throw new Error("no free line");
}

const spots = (plan: LinePlan) => plan.tiles.map(({ spot }: TileSpot) => spot);

describe("ways", () => {
	it("tell their price, their length and the trodden ways of the land", async () => {
		const { client, received } = await connected();
		const { map } = await client.start({
			seed: 5,
			difficulty: "easy",
			land: SMALL,
		});
		expect(received).toEqual(["started", "snapshot with ways"]);
		let ways: Ways | undefined;
		client.onWays((next) => {
			ways = next;
		});
		expect(ways?.pricePerTile).toEqual({
			wood: 1,
			stone: 0,
			iron: 0,
			food: 0,
			coins: 0,
		});
		expect(ways?.longest).toBe(24);
		expect(ways?.stretches).toEqual([]);
		for (const market of map.markets ?? []) {
			const ends = ways?.trails.map((trail) => trail.at(-1));
			expect(ends).toContainEqual(market);
		}
	});

	it("are planned without a change, built and torn down", async () => {
		const { client, received } = await connected();
		const seen: Ways[] = [];
		client.onWays((ways) => seen.push(ways));
		const { map } = await client.start({
			seed: 5,
			difficulty: "easy",
			land: SMALL,
		});
		const { from, to } = await freeLine(client, map);
		const plan = await client.planLine("way", from, to);
		expect(spots(plan)).toEqual(["new", "new", "new", "new", "new"]);
		expect(plan.tiles[0]).toMatchObject(from);
		expect(plan.tiles.at(-1)).toMatchObject(to);
		expect(seen).toHaveLength(1);

		const order = {
			kind: "buildLine",
			a: 0,
			b: tileOperand(from),
			c: tileOperand(to),
		} as const;
		expect(await client.command(order)).toBe("ok");
		expect(seen).toHaveLength(2);
		const [stretch] = seen[1]?.stretches ?? [];
		expect(stretch).toMatchObject({
			owner: 0,
			line: "way",
			begunTick: 0,
			buildTicks: 50,
		});
		expect(stretch?.tiles).toEqual(plan.tiles.map(({ x, y }) => ({ x, y })));

		// Refused orders and steps without a change send nothing.
		expect(await client.command(order)).toBe("nothingToBuild");
		expect(spots(await client.planLine("way", from, to))).toEqual(
			Array(5).fill("paved"),
		);
		expect(
			received.filter((type) => type === "snapshot with ways"),
		).toHaveLength(2);

		const id = stretch?.id ?? 0;
		expect(await client.command({ kind: "demolish", a: id })).toBe("ok");
		expect(seen.at(-1)?.stretches).toEqual([]);
	});

	it("say why a line is refused and where", async () => {
		const { client } = await connected();
		await client.start({ seed: 5, difficulty: "easy", land: SMALL });
		const outside = await client.planLine(
			"way",
			{ x: -1, y: 3 },
			{ x: 4, y: 3 },
		);
		expect(outside).toMatchObject({ reason: "outsideMap", tiles: [] });
		const far = await client.planLine(
			"way",
			{ x: 0, y: 0 },
			{ x: 127, y: 127 },
		);
		expect(far.reason).not.toBe("ok");
		expect(spots(far)).toContain("blocked");
	});

	it("only come when they have changed, also while the time runs", async () => {
		const { client, host, received } = await connected();
		await client.start({ seed: 5, difficulty: "easy", land: SMALL });
		client.setSpeed("fast");
		host.wake(0);
		host.wake(400);
		expect(received).toEqual(["started", "snapshot with ways", "snapshot"]);
	});

	it("are there again after loading", async () => {
		const { client } = await connected();
		const { map } = await client.start({
			seed: 5,
			difficulty: "easy",
			land: SMALL,
		});
		const { from, to } = await freeLine(client, map);
		await client.command({
			kind: "buildLine",
			a: 0,
			b: tileOperand(from),
			c: tileOperand(to),
		});
		const data = await client.save();
		const other = await connected();
		const seen: Ways[] = [];
		other.client.onWays((ways) => seen.push(ways));
		await other.client.load(data);
		expect(seen).toHaveLength(1);
		expect(seen[0]?.stretches).toHaveLength(1);
		expect(seen[0]?.trails.length).toBeGreaterThan(0);
	});
});

describe("damaged lists", () => {
	it("are noticed", () => {
		expect(() => decodeWays(Int32Array.of(128, 24, 1))).toThrow();
		expect(() => decodeLinePlan(Int32Array.of(0, 0, 0))).toThrow();
		const unknown = Int32Array.of(REASONS.length, 0, 0, 0, 0, 0, 128, 0);
		expect(() => decodeLinePlan(unknown)).toThrow();
	});
});
