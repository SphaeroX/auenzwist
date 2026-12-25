/** At the end the camera rides to the fallen castle while the end page is there at once. */
import { beforeEach, describe, expect, it } from "vitest";
import { castleZoom } from "../../src/ui/camera";
import { Match } from "../../src/ui/match";
import { FakeSim, FakeWorld } from "../support/fakes";
import { castles, createMap, definitions, snapshot } from "../support/state";

interface Look {
	x: number;
	y: number;
	instant: boolean | undefined;
	ride: { zoom: number; ms: number } | undefined;
}

let looks: Look[];
let sim: FakeSim;
let match: Match;
let angle: number;
const [own, other] = castles;
const SIZE = 6;

beforeEach(() => {
	looks = [];
	angle = 0;
	class Eye extends FakeWorld {
		override camera() {
			return { ...super.camera(), angle };
		}
		override lookAt(
			x: number,
			y: number,
			instant?: boolean,
			ride?: Look["ride"],
		) {
			looks.push({ x, y, instant, ride });
		}
	}
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new Eye(),
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	sim.send(snapshot({ tick: 1 }));
});

const middleOf = (castle: typeof own) => ({
	x: (castle?.x ?? 0) + SIZE / 2,
	y: (castle?.y ?? 0) + SIZE / 2,
});

describe("end of a match", () => {
	it("rides to the fallen castle of the opponent", () => {
		sim.send(snapshot({ tick: 2, winner: 0, buildings: own ? [own] : [] }));
		expect(match.outcome).toBe("won");
		expect(looks).toHaveLength(1);
		const [look] = looks;
		const castle = middleOf(other);
		expect(look?.y).toBeCloseTo(castle.y);
		// The end page covers the left side, so the castle stands to the right of the middle.
		expect(castle.x - (look?.x ?? 0)).toBeGreaterThan(4);
		expect(castle.x - (look?.x ?? 0)).toBeLessThan(10);
		expect(look?.instant).toBeFalsy();
		expect(look?.ride?.zoom).toBeCloseTo(castleZoom(SIZE));
		expect(look?.ride?.ms).toBeGreaterThanOrEqual(1000);
		expect(look?.ride?.ms).toBeLessThanOrEqual(3000);
	});

	it("rides to the own castle after a defeat, whatever way the camera looks", () => {
		angle = Math.PI / 2;
		sim.send(snapshot({ tick: 2, winner: 1, buildings: other ? [other] : [] }));
		const castle = middleOf(own);
		expect(looks).toHaveLength(1);
		expect(looks[0]?.x).toBeCloseTo(castle.x);
		// Looking east, the right side of the picture lies in the south.
		expect(castle.y - (looks[0]?.y ?? 0)).toBeGreaterThan(4);
	});

	it("rides only once, however many states follow", () => {
		for (let tick = 2; tick < 6; tick++) {
			sim.send(snapshot({ tick, winner: 0, buildings: own ? [own] : [] }));
		}
		expect(looks).toHaveLength(1);
	});

	it("stays where it is after giving up: no castle fell", () => {
		match.surrender();
		sim.send(snapshot({ tick: 2, winner: 1 }));
		expect(match.outcome).toBe("surrendered");
		expect(looks).toHaveLength(0);
	});

	it("shows the end page in the same moment", () => {
		sim.send(snapshot({ tick: 2, winner: 0, buildings: own ? [own] : [] }));
		expect(match.state).toBe("Z9");
	});
});
