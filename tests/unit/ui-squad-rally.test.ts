/** What the panel tells about a flight on the way, at the castle and before a closed way. */
import { beforeEach, describe, expect, it } from "vitest";
import type { SquadState } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { castles, createMap, squad } from "../support/state";
import { warDefinitions, warSnapshot } from "../support/war-state";

let sim: FakeSim;
let match: Match;

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: warDefinitions,
		guide: false,
		now: () => 0,
	});
});

function flight(part: Partial<SquadState>): string {
	const one = squad({ figures: 7, morale: 17, order: "retreat", ...part });
	sim.send(warSnapshot([one], { 50: { flees: true } }, { buildings: castles }));
	match.chooseSquads([50]);
	return textOf(squadPanel(match, match.selectedSquads)).replaceAll(
		"\u00a0",
		" ",
	);
}

const LEAVES = "verlässt er das Feld";
const OBEYS = "Ab 40 % Moral hört er wieder auf dich.";

describe("a squad that flees", () => {
	it("may leave the field as long as it is on its way", () => {
		const text = flight({ x: 60, y: 20 });
		expect(text).toContain(LEAVES);
		expect(text).not.toContain(OBEYS);
	});

	it("cannot leave it at the castle any more, and says when it obeys", () => {
		for (const order of ["retreat", "idle"] as const) {
			const text = flight({ x: 13, y: 67, order });
			expect(text).toContain("Sammelt sich an der Burg.");
			expect(text).toContain(OBEYS);
			expect(text).not.toContain(LEAVES);
			expect(text).not.toContain("Weg versperrt?");
		}
	});

	it("is not at home where a closed way has stopped it", () => {
		const text = flight({ x: 60, y: 20, order: "idle" });
		expect(text).not.toContain("Sammelt sich an der Burg.");
		expect(text).toContain(LEAVES);
	});
});
