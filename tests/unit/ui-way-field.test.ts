/** The field of the chosen squad is shown only with `?wayfield=1` in the address. */
import { describe, expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { readPageOptions } from "../../src/ui/page-options";
import { createMap, definitions, snapshot, squad } from "../support/state";
import { FakeWaySim, WayWorld } from "../support/way-fakes";

class WatchedSim extends FakeWaySim {
	watched: (number | null)[] = [];
	watchWay(id: number | null) {
		this.watched.push(id);
	}
}

function begin(showsWayField?: boolean) {
	const sim = new WatchedSim();
	const match = new Match({
		sim,
		world: new WayWorld(),
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
		...(showsWayField !== undefined && { showsWayField }),
	});
	sim.send(snapshot({ squads: [squad({ id: 4 }), squad({ id: 5 })] }));
	match.chooseSquads([4]);
	match.chooseSquads([5, 4]);
	match.chooseSquads([5, 4]);
	match.chooseSquads([]);
	return sim.watched;
}

describe("looking at the field of a squad", () => {
	it("is asked for in the address", () => {
		expect(readPageOptions("?wayfield=1")).toEqual({ wayField: true });
		expect(readPageOptions("?wayfield=0")).toEqual({});
	});

	it("follows the selection", () => {
		expect(begin(true)).toEqual([4, 5, null]);
	});

	it("asks for nothing without it", () => {
		expect(begin()).toEqual([]);
		expect(begin(false)).toEqual([]);
	});
});
