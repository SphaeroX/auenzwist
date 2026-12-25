import { describe, expect, it } from "vitest";
import type { PlayerState } from "../../src/sim/protocol";
import { FigureTracker } from "../../src/world/figure-tracker";
import { type FakeFigure, snapshotOf } from "./world-fixtures";

const player = (fallen: number): PlayerState => ({
	goods: { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 },
	residents: 20,
	housing: 20,
	freeWorkers: 0,
	mood: 60,
	moodFlags: 0,
	soldiers: 0,
	storage: 200,
	fallen,
	coinsEarned: 0,
	foodUse: 0,
});
const STAND = 0;
const FIGHT = 3;

function shown(tracker: FigureTracker) {
	const slots = [...Array(tracker.slots).keys()].filter(
		(slot) => tracker.alive[slot],
	);
	return slots.map((slot) => ({
		id: tracker.id[slot],
		isFallen: (tracker.fallen[slot] ?? 0) > 0,
	}));
}

function remains(
	before: readonly FakeFigure[],
	left: readonly FakeFigure[],
	fallen: readonly [number, number],
) {
	const tracker = new FigureTracker();
	const start = [player(3), player(5)];
	tracker.update(snapshotOf(1, before, { players: start }), 0);
	const end = [player(3 + fallen[0]), player(5 + fallen[1])];
	tracker.update(snapshotOf(2, left, { players: end }), 100);
	tracker.advance(150);
	return shown(tracker);
}

describe("soldiers who are gone", () => {
	const squad = [1, 2, 3].map((id) => ({ id, x: 5, y: id, troop: 0 }));

	it("go home without a corpse when they were dismissed", () => {
		expect(remains(squad, [], [0, 0])).toEqual([]);
	});

	it("lie on the ground when they fell", () => {
		const all = remains(squad, [], [3, 0]);
		expect(all).toHaveLength(3);
		expect(all.every(({ isFallen }) => isFallen)).toBe(true);
	});

	it("are told apart by their owner", () => {
		const enemy = { id: 9, x: 40, y: 40, troop: 0, owner: 1 };
		expect(remains([...squad, enemy], [], [0, 1])).toEqual([
			{ id: 9, isFallen: true },
		]);
	});

	it("fell in the fight if others went home at the same moment", () => {
		const both = [
			{ id: 1, x: 5, y: 5, troop: 0, activity: STAND },
			{ id: 2, x: 30, y: 5, troop: 0, activity: FIGHT },
		];
		expect(remains(both, [], [1, 0])).toEqual([{ id: 2, isFallen: true }]);
	});
});
