import { beforeEach, describe, expect, it } from "vitest";
import type { SquadState } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { dialog } from "../../src/ui/parts/dialogs";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
	squad,
} from "../support/state";

let sim: FakeSim;
let match: Match;
const answered = () => new Promise((resolve) => setTimeout(resolve));
const barracks = building({ id: 10, kind: "barracks", x: 22, y: 26 });
const show = (...squads: SquadState[]) =>
	sim.send(snapshot({ buildings: [...castles, barracks], squads }));
const word = () => match.news.current(0)?.text;
const panel = () => textOf(squadPanel(match, match.selectedSquads));

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
});

describe("filling up", () => {
	it("starts and stops with the same key", () => {
		show(squad({ figures: 7 }));
		match.chooseSquads([50]);
		match.act("toggleRefill");
		show(squad({ figures: 7, refill: { progress: 0.4, waitsFor: null } }));
		expect(match.isRefilling).toBe(true);
		match.act("toggleRefill");
		expect(sim.commands).toEqual([
			{ kind: "refill", a: 50, b: 0 },
			{ kind: "refill", a: 50, b: 1 },
		]);
	});

	it("clears an earlier refusal once it works", async () => {
		show(squad());
		match.chooseSquads([50]);
		match.act("toggleRefill");
		expect(word()).toBe("Dem Trupp fehlt niemand.");
		show(squad({ figures: 7 }));
		match.act("toggleRefill");
		await answered();
		expect(match.news.current(0)).toBeNull();
	});

	it("calls men for every chosen squad that can take them", () => {
		show(
			squad({ id: 50, figures: 7 }),
			squad({ id: 51 }),
			squad({ id: 52, figures: 3, x: 60 }),
			squad({ id: 53, figures: 5 }),
		);
		match.chooseSquads([50, 51, 52, 53]);
		match.act("toggleRefill");
		expect(sim.commands.map(({ a }) => a)).toEqual([50, 53]);
		expect(match.news.current(0)).toBeNull();
	});

	it("tells the reason of a squad that lacks men, not of a full one", () => {
		show(squad({ id: 51 }), squad({ id: 52, figures: 3, x: 60 }));
		match.chooseSquads([51, 52]);
		match.act("toggleRefill");
		expect(sim.commands).toEqual([]);
		expect(word()).toBe(
			"Dafür muss der Trupp bei deiner Burg oder einem Waffenhaus stehen.",
		);
	});

	it("shows price, progress and what is waited for", () => {
		show(squad({ figures: 6 }));
		match.chooseSquads([50]);
		expect(panel()).toContain("Es fehlen 6 Mann");
		expect(panel()).toContain("10 Holz");
		show(squad({ figures: 11, refill: { progress: 0.4, waitsFor: null } }));
		expect(panel()).toContain("Nächster Mann zu 40 % gerüstet");
		show(
			squad({
				figures: 11,
				refill: { progress: 1, waitsFor: "notEnoughGoods" },
			}),
		);
		expect(panel()).toContain("Wartet: Dafür fehlen Waren.");
		show(squad());
		expect(panel()).toContain("Vollzählig");
	});

	it("tells when the squad is complete", () => {
		show(squad({ figures: 11, refill: { progress: 0.9, waitsFor: null } }));
		show(squad());
		expect(word()).toBe("Wieder vollzählig: Spießknechte.");
	});

	it("says nothing when it ends early", () => {
		show(squad({ figures: 9, refill: { progress: 0.9, waitsFor: null } }));
		show(squad({ figures: 9, order: "move" }));
		expect(match.news.current(0)).toBeNull();
	});
});

describe("merging", () => {
	it("orders one step after the other", async () => {
		show(squad({ id: 50, figures: 5 }), squad({ id: 51, figures: 6 }));
		match.chooseSquads([50, 51]);
		match.act("merge");
		await answered();
		expect(sim.commands).toEqual([{ kind: "merge", a: 51, b: 50 }]);
	});

	it("stops at the first refusal and tells it once", async () => {
		sim.answer = () => "squadBusy";
		show(
			squad({ id: 50, figures: 8 }),
			squad({ id: 51, figures: 7 }),
			squad({ id: 52, figures: 6 }),
		);
		match.chooseSquads([50, 51, 52]);
		match.act("merge");
		await answered();
		expect(sim.commands).toHaveLength(1);
		expect(word()).toBe("Der Trupp kämpft oder ist unterwegs.");
	});

	it("explains what is missing", () => {
		show(squad({ figures: 5 }));
		match.chooseSquads([50]);
		match.act("merge");
		expect(sim.commands).toEqual([]);
		expect(word()).toBe("Wähle dafür mindestens zwei Trupps derselben Art.");
	});
});

describe("dismissing", () => {
	const home = { x: 12, y: 70 };

	it("asks first and stops the match meanwhile", () => {
		show(squad(home));
		match.chooseSquads([50]);
		match.act("askDismiss");
		expect(sim.commands).toEqual([]);
		expect(match.state).toBe("Z7");
		expect(sim.speeds.at(-1)).toBe("paused");
		const question = dialog(match);
		expect(question && textOf(question)).toContain("Spießknechte entlassen?");
		match.dismiss();
		expect(sim.commands).toEqual([{ kind: "dismiss", a: 50 }]);
		expect(match.dialog).toBeNull();
		expect(sim.speeds.at(-1)).toBe("normal");
	});

	it("does nothing when the player keeps the squad", () => {
		show(squad(home));
		match.chooseSquads([50]);
		match.act("askDismiss");
		match.act("cancel");
		expect(sim.commands).toEqual([]);
		expect(match.squads).toEqual([50]);
	});

	it("asks only for the squads at the castle", () => {
		show(squad({ id: 50, ...home }), squad({ id: 51, x: 60 }));
		match.chooseSquads([50, 51]);
		match.act("askDismiss");
		expect(match.dialog).toEqual({ type: "dismiss", ids: [50] });
	});

	it("does not ask where it is impossible", () => {
		show(squad());
		match.chooseSquads([50]);
		match.act("askDismiss");
		expect(match.dialog).toBeNull();
		expect(word()).toBe("Dafür muss der Trupp bei deiner Burg stehen.");
	});

	it("closes the question when the squad is gone", () => {
		show(squad(home));
		match.chooseSquads([50]);
		match.act("askDismiss");
		show();
		expect(match.dialog).toBeNull();
	});
});
