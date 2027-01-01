/** Whoever has an iron mine already is not told to build one before the scriptorium. */
import { expect, it } from "vitest";
import { COMPUTER, HUMAN } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { guidePanel } from "../../src/ui/parts/guide-panel";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	researchDefinitions,
	researchSnapshot,
} from "../support/research-state";
import { building, createMap, squad } from "../support/state";

function adviceWith(mine: { owner: number; progress: number } | null) {
	const sim = new FakeSim();
	const match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: researchDefinitions,
		guide: true,
		now: () => 0,
	});
	const kinds = ["woodcutter", "fisher", "house", "barracks"] as const;
	const buildings = kinds.map((kind, i) =>
		building({ id: 100 + i, kind, x: 4 * i, y: 80 }),
	);
	if (mine) buildings.push(building({ id: 120, kind: "ironMine", ...mine }));
	const squads = [squad({ id: 5 })];
	sim.send(researchSnapshot({ hasDesk: false }, { buildings, squads }));
	const panel = guidePanel(match);
	return panel ? textOf(panel) : "";
}

it("leaves the iron mine out once one stands or is being built", () => {
	for (const progress of [0.4, 1]) {
		const text = adviceWith({ owner: HUMAN, progress });
		expect(text).toContain("Baue eine Schreibstube");
		expect(text).toContain("Zwei Schreiber kommen von selbst.");
		expect(text).not.toContain("Eisengrube");
	}
});

it("still asks for it if only the other side has one", () => {
	for (const mine of [null, { owner: COMPUTER, progress: 1 }]) {
		expect(adviceWith(mine)).toContain("Baue zuerst eine Eisengrube");
	}
});
