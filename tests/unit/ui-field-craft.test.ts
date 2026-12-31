/** What the panel of a squad tells of set spears, run-ups and charges. */
import { beforeEach, expect, it } from "vitest";
import type { Advance, FieldCraft, SquadState } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { BUILT_ADVANCES } from "../../src/ui/research";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { researchState } from "../support/research-state";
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

function text(
	squads: SquadState[],
	craft: Record<number, FieldCraft> = {},
	known: readonly Advance[] = [],
): string {
	const fieldCraft = new Map(
		Object.entries(craft).map(([id, state]) => [Number(id), state]),
	);
	sim.send({
		...warSnapshot(squads, {}, { buildings: castles }),
		research: researchState({ known }),
		fieldCraft,
	});
	match.chooseSquads(squads.map(({ id }) => id));
	return textOf(squadPanel(match, match.selectedSquads)).replaceAll(
		"\u00a0",
		" ",
	);
}
const riders = squad({ id: 50, kind: "mountedKnight", formation: "wedge" });
const spears = squad({ id: 51, kind: "spearman", order: "hold" });

it("the first steps of the art of war can be studied now", () => {
	for (const id of ["marchOrder", "lanceCharge", "spearWall"] as const) {
		expect(BUILT_ADVANCES).toContain(id);
	}
});

it("tells that the spears are set", () => {
	const craft = { 51: { state: "spears", value: 0 } } as const;
	expect(text([spears], craft)).toContain(
		"Spieße gesetzt: Von vorn kommen Reiter kaum voran.",
	);
	expect(text([spears])).not.toContain("Spieße gesetzt");
});

it("tells how much run-up is missing, and how long the charge lasts", () => {
	const at = (state: FieldCraft["state"], value: number) =>
		text([riders], { 50: { state, value } });
	expect(at("runUp", 4096)).toContain("Anlauf: noch 16 m");
	expect(at("runUp", 100)).toContain("Anlauf: noch 1 m");
	expect(at("runUp", 0)).toContain("Anlauf genommen");
	expect(at("charge", 30)).toContain("Lanzenangriff: noch 3 s");
	expect(at("charge", 1)).toContain("Lanzenangriff: noch 1 s");
	expect(text([riders])).not.toContain("Anlauf");
});

it("tells of the one farthest on if several are chosen", () => {
	const other = squad({ id: 52, kind: "mountedKnight", formation: "wedge" });
	const shown = text([riders, other], {
		50: { state: "runUp", value: 3000 },
		52: { state: "charge", value: 12 },
	});
	expect(shown).toContain("Lanzenangriff: noch 2 s");
	expect(shown).not.toContain("Anlauf:");
});

it("explains hold and wedge to those who have learned something new", () => {
	const wall = "Spießknechte setzen dabei die Spieße gegen Reiter.";
	expect(text([spears], {}, ["spearWall"])).toContain(wall);
	expect(text([spears], {}, ["lanceCharge"])).not.toContain(wall);
	expect(text([riders], {}, ["spearWall"])).not.toContain(wall);
	const lances = "Mit 16 m Anlauf und einem Angriffsbefehl bricht er durch";
	expect(text([riders], {}, ["lanceCharge"])).toContain(lances);
	expect(text([spears], {}, ["lanceCharge"])).not.toContain(lances);
	expect(text([riders])).not.toContain(lances);
});
