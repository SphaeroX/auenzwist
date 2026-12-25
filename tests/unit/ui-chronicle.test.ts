import { describe, expect, it } from "vitest";
import type { GameEvent } from "../../src/sim/protocol";
import { Chronicle } from "../../src/ui/chronicle";
import { castles, player, snapshot, squad } from "../support/state";

const event = (kind: GameEvent["kind"], owner = 0): GameEvent => ({
	kind,
	owner,
	x: 0,
	y: 0,
	a: 0,
});

describe("Chronicle", () => {
	it("keeps the first time of each turning point in order", () => {
		const chronicle = new Chronicle();
		chronicle.add(snapshot({ tick: 600, events: [event("squadReady")] }));
		chronicle.add(snapshot({ tick: 900, events: [event("feud", 1)] }));
		chronicle.add(snapshot({ tick: 1000, events: [event("squadReady")] }));
		chronicle.add(snapshot({ tick: 1500, events: [event("underAttack")] }));
		chronicle.add(snapshot({ tick: 2000, winner: 0 }));
		expect(chronicle.course().map((p) => [p.tick, p.key])).toEqual([
			[600, "firstSquad"],
			[900, "feud"],
			[1500, "attack"],
			[2000, "over"],
		]);
	});

	it("tells what went badly from counted events only", () => {
		const chronicle = new Chronicle();
		expect(chronicle.weaknesses()).toEqual([]);
		chronicle.add(
			snapshot({
				events: [event("hungry"), event("underAttack")],
				players: [player({ mood: 31 }), player()],
			}),
		);
		chronicle.add(
			snapshot({ events: [event("residentLeft"), event("residentLeft")] }),
		);
		expect(chronicle.weaknesses()).toEqual([
			"Es fehlte an Nahrung. Die Stimmung sank auf 31 %.",
			"Du hattest keinen Trupp, als Sturmhut angriff.",
		]);
	});

	it("counts only an attack on the own town as an attack", () => {
		const chronicle = new Chronicle((x) => (x < 10 ? "town" : "field"));
		const hit = event("underAttack");
		chronicle.add(snapshot({ tick: 100, events: [{ ...hit, x: 50 }] }));
		chronicle.add(snapshot({ tick: 900, events: [{ ...hit, x: 5 }] }));
		expect(chronicle.course()).toEqual([{ tick: 900, key: "attack" }]);
	});

	it("counts both sides at the end", () => {
		const chronicle = new Chronicle();
		chronicle.add(
			snapshot({
				buildings: castles,
				squads: [squad()],
				players: [
					player({ residents: 31, soldiers: 12, fallen: 4, coinsEarned: 1860 }),
					player({ residents: 20 }),
				],
			}),
		);
		expect(chronicle.totals()[0]).toEqual({
			key: "end.residents",
			values: [31, 20],
		});
		expect(chronicle.totals()).toContainEqual({
			key: "end.coins",
			values: [1860, 0],
		});
		expect(chronicle.totals()).toContainEqual({
			key: "end.buildings",
			values: [1, 1],
		});
	});
});
