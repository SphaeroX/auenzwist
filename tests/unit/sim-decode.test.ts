import { describe, expect, it } from "vitest";
import {
	decodeDefinitions,
	decodeMap,
	decodeSnapshot,
} from "../../src/sim/decode";
import {
	BUILDING_DEFINITION_STRIDE,
	BUILDINGS,
	PLAYER,
	PROTOCOL_VERSION,
	TROOP_DEFINITION_STRIDE,
	TROOPS,
} from "../../src/sim/protocol";

describe("decodeMap", () => {
	const raw = Int32Array.from([
		PROTOCOL_VERSION,
		2,
		1,
		...[0, 1],
		...[100, -50, 0, 25, 0, 0],
		...[3, 4, 5, 6],
	]);

	it("reads terrain, heights in meters and castles", () => {
		const map = decodeMap(raw);
		expect([map.width, map.height]).toEqual([2, 1]);
		expect([...map.terrain]).toEqual([0, 1]);
		expect([...map.heights]).toEqual([1, -0.5, 0, 0.25, 0, 0]);
		expect(map.castles).toEqual([
			{ x: 3, y: 4 },
			{ x: 5, y: 6 },
		]);
	});

	it("rejects another version and a wrong length", () => {
		const other = raw.slice();
		other[0] = PROTOCOL_VERSION + 1;
		expect(() => decodeMap(other)).toThrow(/version/);
		expect(() => decodeMap(raw.slice(0, -1))).toThrow(/length/);
	});
});

describe("decodeDefinitions", () => {
	it("reads buildings and troops with seconds and tiles", () => {
		const buildings = BUILDINGS.flatMap((_, id) => [
			2, // size
			...[10 + id, 0, 0, 0, 5], // cost
			150, // build ticks
			3, // workers
			400, // hit points
			6, // housing
			50, // storage
			id === 2 ? 0 : -1, // product
			9, // per minute
		]);
		const troops = TROOPS.flatMap(() => [
			...[1, 2, 3, 4, 5],
			200,
			12,
			80,
			2048,
			102,
		]);
		expect(buildings).toHaveLength(
			BUILDINGS.length * BUILDING_DEFINITION_STRIDE,
		);
		expect(troops).toHaveLength(TROOPS.length * TROOP_DEFINITION_STRIDE);
		const result = decodeDefinitions(
			Int32Array.from([
				PROTOCOL_VERSION,
				BUILDINGS.length,
				TROOPS.length,
				...buildings,
				...troops,
			]),
		);
		expect(result.buildings[2]).toEqual({
			kind: "woodcutter",
			size: 2,
			cost: { wood: 12, stone: 0, iron: 0, food: 0, coins: 5 },
			buildSeconds: 15,
			workers: 3,
			hp: 400,
			housing: 6,
			storage: 50,
			produces: "wood",
			perMinute: 9,
		});
		expect(result.buildings[1]?.produces).toBeNull();
		expect(result.troops[1]).toMatchObject({
			kind: "archer",
			cost: { wood: 1, stone: 2, iron: 3, food: 4, coins: 5 },
			trainSeconds: 20,
			figures: 12,
			hp: 80,
			rangeTiles: 2,
		});
		expect(result.troops[1]?.tilesPerSecond).toBeCloseTo(0.996, 3);
	});
});

describe("decodeSnapshot", () => {
	const player = (wood: number) =>
		Array.from({ length: PLAYER.stride }, (_, i) => (i === 0 ? wood : i));
	const raw = Int32Array.from([
		...[PROTOCOL_VERSION, 77, -1, 2, 1, 1, 1, 1, 1, 600],
		...player(120),
		...player(90),
		...[9, 9, 0, 10, 11, 1, 90, 100, 1000, 2, 3, 1, 0, 2, 500, 3, 0],
		...[4, 1, 1, 2048, 1536, 8, 12, 750, 60, 2, 1024, 512, 0],
		...[100, 0, -1, 1024, 1024, 256, 2, 0, -1],
		...[7, 0, 0, 1024, 1024, 500],
		...[5, 1, 512, 1024, 60],
	]);

	it("reads every section", () => {
		const s = decodeSnapshot(raw);
		expect([s.tick, s.winner, s.feudTick]).toEqual([77, null, 600]);
		expect(s.players.map((p) => p.goods.wood)).toEqual([120, 90]);
		expect(s.players[0]).toMatchObject({
			residents: 5,
			mood: 8,
			storage: 11,
			foodUse: 14,
		});
		expect(s.buildings[0]).toMatchObject({
			id: 9,
			kind: "barracks",
			progress: 1,
			priority: true,
			stall: "none",
			training: "footKnight",
			trainingProgress: 0.5,
			queue: 3,
		});
		expect(s.squads[0]).toMatchObject({
			id: 4,
			kind: "archer",
			x: 2,
			y: 1.5,
			health: 0.75,
			order: "attack",
			targetX: 1,
			targetY: 0.5,
			formation: "line",
		});
		expect(s.figureCount).toBe(1);
		expect(s.figures[0]).toBe(100);
		expect(s.projectileCount).toBe(1);
		expect(s.projectiles[5]).toBe(500);
		expect(s.events).toEqual([{ kind: "feud", owner: 1, x: 0.5, y: 1, a: 60 }]);
	});

	it("reads winner and missing feud and training", () => {
		const other = raw.slice();
		other[2] = 1;
		other[9] = -1;
		other[10 + 2 * PLAYER.stride + 13] = -1;
		const s = decodeSnapshot(other);
		expect(s.winner).toBe(1);
		expect(s.feudTick).toBeNull();
		expect(s.buildings[0]?.training).toBeNull();
	});

	it("rejects a truncated buffer and unknown ids", () => {
		expect(() => decodeSnapshot(raw.slice(0, -2))).toThrow(/length/);
		const other = raw.slice();
		other[10 + 2 * PLAYER.stride + 1] = 99;
		expect(() => decodeSnapshot(other)).toThrow(/99/);
	});
});
