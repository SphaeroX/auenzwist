/** After a jump of the view the crosshair begins in the middle, not at the place left behind. */
import { expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import {
	FakeSiegeSim,
	SiegeWorld,
	siegeDefinitions,
} from "../support/siege-fakes";
import { createMap } from "../support/state";

it("leaves the crosshair behind", () => {
	const world = new SiegeWorld();
	const match = new Match({
		sim: new FakeSiegeSim(),
		world,
		map: createMap(),
		definitions: siegeDefinitions,
		guide: false,
		now: () => 0,
	});
	for (let i = 0; i < 5; i++) match.aim(1, 0);
	expect(match.aim(1, 0)).toEqual({ x: 18, y: 62 });
	match.look(40, 40);
	expect(world.looks.at(-1)).toEqual([40, 40]);
	// The camera of the test stays at 12, 62.
	expect(match.aim(1, 0)).toEqual({ x: 13, y: 62 });
});
