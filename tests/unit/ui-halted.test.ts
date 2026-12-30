/** What stands still with the match, such as the loudness of the music, asks the match itself. */
import { expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { FakeSim, FakeWorld } from "../support/fakes";
import { createMap, definitions } from "../support/state";

it("the match is halted by the pause and by a window, and runs on after both", () => {
	const sim = new FakeSim();
	const match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	expect(match.isHalted).toBe(false);
	match.act("togglePause");
	expect(match.isHalted).toBe(true);
	match.act("togglePause");
	expect(match.isHalted).toBe(false);
	match.setDialog({ type: "menu" });
	expect(match.isHalted).toBe(true);
	expect(sim.speeds.at(-1)).toBe("paused");
	match.setDialog(null);
	expect(match.isHalted).toBe(false);
});
