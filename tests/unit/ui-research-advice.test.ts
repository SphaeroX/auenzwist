/**
 * What the introduction says about the scriptorium. A beginner who builds it right after his first
 * squad wins 43 instead of 56 % on "mittel" (`docs/demo.md`, "Forschungswege im Vergleich"), so
 * the advice names the iron mine first.
 */
import { expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { guidePanel } from "../../src/ui/parts/guide-panel";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	researchDefinitions,
	researchSnapshot,
} from "../support/research-state";
import { building, createMap, squad } from "../support/state";

it("names the iron mine before the scriptorium", () => {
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
	const squads = [squad({ id: 5 })];
	sim.send(researchSnapshot({ hasDesk: false }, { buildings, squads }));
	const panel = guidePanel(match);
	const text = panel ? textOf(panel) : "";
	expect(text).toContain("Baue eine Schreibstube nach der Eisengrube");
	expect(text).toContain("Baue zuerst eine Eisengrube");
});
