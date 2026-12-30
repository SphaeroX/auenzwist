/** The page draws itself every 50 ms only; whoever clicks into the world sees at once what he chose. */
import { expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
} from "../support/state";

it("asks for a new picture with every click into the world", () => {
	const sim = new FakeSim();
	const world = new FakeWorld();
	const match = new Match({
		sim,
		world,
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	sim.send(snapshot({ buildings: [...castles, building({ id: 11 })] }));
	const seen: (number | undefined)[] = [];
	match.onChosen = () => seen.push(match.selectedBuilding?.id);
	world.under = { type: "building", id: 11, x: 20, y: 20 };
	match.select(0, 0, false);
	expect(seen).toEqual([11]);
	world.under = { type: "ground", x: 20, y: 20 };
	match.select(0, 0, false);
	expect(seen).toEqual([11, undefined]);
});
