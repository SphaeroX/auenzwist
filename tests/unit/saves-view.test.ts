/** What the save of the simulation does not know: groups, what was told, and the introduction. */
import { describe, expect, it } from "vitest";
import { type MatchView, readView } from "../../src/saves/view";
import type { GameEvent, Snapshot } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { endPanel } from "../../src/ui/parts/end-panel";
import { guidePanel } from "../../src/ui/parts/guide-panel";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	createMap,
	definitions,
	player,
	snapshot,
	squad,
} from "../support/state";

function begun(options: { view?: MatchView | null; guide?: boolean } = {}) {
	const sim = new FakeSim();
	const { guide = true, ...rest } = options;
	const match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide,
		now: () => 0,
		...rest,
	});
	const send = (part: Partial<Snapshot>) => sim.send(snapshot(part));
	const end = () => {
		send({ tick: 9000, winner: 1 });
		return textOf(endPanel(match, "lost", { again() {}, home() {} }));
	};
	return { sim, match, send, end };
}
const event = (part: Partial<GameEvent>): GameEvent => ({
	kind: "hungry",
	owner: 0,
	x: 12,
	y: 62,
	a: 0,
	...part,
});
const SQUADS = [squad({ id: 7, owner: 0 }), squad({ id: 8, owner: 0 })];

/** Plays a little and returns what would be saved. */
function played() {
	const { match, send } = begun();
	send({
		tick: 600,
		buildings: [building({ kind: "woodcutter", owner: 0, progress: 1 })],
		squads: SQUADS,
		players: [player({ mood: 35 }), player({})],
		events: [
			event({}),
			event({ kind: "buildingLost" }),
			event({ kind: "residentLeft" }),
		],
	});
	match.chooseSquads([7, 8]);
	match.act("saveGroup2");
	return match.view;
}

describe("the view of a match", () => {
	it("survives a save", () => {
		const view = played();
		expect(readView(structuredClone(view))).toEqual(view);
		const { match, send, end } = begun({ view });
		expect(match.view).toEqual(view);
		send({ tick: 601, squads: SQUADS });
		expect(match.groups).toEqual([[], [7, 8], []]);
		// The squad and the woodcutter are done already.
		const panel = guidePanel(match);
		expect(panel && textOf(panel)).toContain("2 von 6");
		const text = end();
		expect(text).toContain("1:00Deinem Volk geht die Nahrung aus.");
		expect(text).toContain("Die Stimmung sank auf 35 %.");
		expect(text).toContain("Verlorene Gebäude: 1.");
		expect(text).not.toContain("Aus einer Datei geladen");
	});

	it("keeps an introduction that was skipped away, whatever the start page says", () => {
		const { match, send } = begun();
		send({ tick: 5 });
		match.guide = null;
		expect(match.view.guide).toBeNull();
		expect(begun({ view: match.view }).match.guide).toBeNull();
	});

	it("is missing in a file, and the evaluation says so and blames nobody", () => {
		const { match, send, end } = begun({ view: null });
		expect(match.guide).toBeNull();
		send({
			tick: 5000,
			players: [player({ mood: 10 }), player({})],
			events: [event({}), event({ kind: "buildingLost" })],
		});
		const text = end();
		expect(text).toContain("Aus einer Datei geladen. Der Verlauf davor fehlt.");
		expect(text).not.toContain("Was schlecht lief");
		// Saved again in the browser it is still not the whole story.
		const again = begun({ view: readView(structuredClone(match.view)) });
		expect(again.end()).toContain("Aus einer Datei geladen.");
	});

	it("is dropped when it makes no sense", () => {
		const view = played();
		const { chronicle } = view;
		const nonsense: unknown[] = [
			undefined,
			null,
			7,
			{},
			{ ...view, groups: [[1], []] },
			{ ...view, groups: [[1], [2], ["3"]] },
			{ ...view, groups: [[1], [2], [-3]] },
			{ ...view, guide: ["riches"] },
			{ ...view, guide: "woodcutter" },
			{ ...view, chronicle: null },
			{ ...view, chronicle: { ...chronicle, points: [["feast", 4]] } },
			{ ...view, chronicle: { ...chronicle, points: [["feud", -4]] } },
			{ ...view, chronicle: { ...chronicle, points: [7] } },
			{ ...view, chronicle: { ...chronicle, lowestMood: "low" } },
			{ ...view, chronicle: { ...chronicle, lowestMood: 101 } },
			{ ...view, chronicle: { ...chronicle, buildingsLost: -1 } },
			{ ...view, chronicle: { ...chronicle, residentsLeft: 0.5 } },
			{ ...view, chronicle: { ...chronicle, isPartial: 1 } },
		];
		for (const one of nonsense) {
			expect(readView(one), JSON.stringify(one)).toBeNull();
		}
	});

	it("takes only what it knows", () => {
		const view = played();
		expect(readView({ ...view, camera: 3 })).toEqual(view);
	});
});

describe("a loaded match", () => {
	it("begins halted, without a moment of running before", () => {
		const sim = new FakeSim();
		const match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions,
			guide: false,
			isPaused: true,
			now: () => 0,
		});
		expect(match.isHalted).toBe(true);
		expect(sim.speeds).toEqual(["paused"]);
		match.act("togglePause");
		expect(sim.speeds).toEqual(["paused", "normal"]);
	});
});
