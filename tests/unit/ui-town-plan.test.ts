/** What the computer plans is shown only with `?steward=1` in the address. */
import { describe, expect, it } from "vitest";
import type { TownPlan } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { readPageOptions } from "../../src/ui/page-options";
import { townPlanPanel } from "../../src/ui/parts/town-plan-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { createMap, definitions, goods, snapshot } from "../support/state";

class WatchedSim extends FakeSim {
	watched: boolean[] = [];
	watchTown(on: boolean) {
		this.watched.push(on);
	}
}

const plan: TownPlan = {
	player: 1,
	residents: 31,
	beds: 38,
	residentsGoal: 52,
	food: { made: 18.4, eaten: 18.6 },
	sites: 1,
	siteLimit: 2,
	needsArmy: false,
	goal: { kind: "garden", why: "hunger", stage: 10, since: 600 },
	site: { kind: "garden", x: 84, y: 31 },
	missing: goods({ wood: 12, coins: 3 }),
	needs: [
		{ kind: "garden", why: "hunger", stage: 10, rest: 0 },
		{ kind: "quarry", why: "stone", stage: 28, rest: 150 },
		{ kind: "barracks", why: "army", stage: 32, rest: 0 },
		{ kind: "tavern", why: "mood", stage: 40, rest: 0 },
		{ kind: "ironMine", why: "iron", stage: 42, rest: 0 },
		{ kind: "storehouse", why: "room", stage: 45, rest: 0 },
	],
};

function begin(showsTownPlan?: boolean, townPlan?: Partial<TownPlan>) {
	const sim = new WatchedSim();
	const world = new FakeWorld();
	const match = new Match({
		sim,
		world,
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
		...(showsTownPlan !== undefined && { showsTownPlan }),
	});
	sim.send(
		snapshot({
			tick: 750,
			...(townPlan && { townPlan: { ...plan, ...townPlan } }),
		}),
	);
	return { sim, world, match, panel: townPlanPanel(match) };
}

function find(node: VNode | string, tag: string): VNode[] {
	if (typeof node === "string") return [];
	const inside = node.children.flatMap((child) => find(child, tag));
	return node.tag === tag ? [node, ...inside] : inside;
}

function shown(part: Partial<TownPlan> = {}): string {
	const { panel } = begin(true, part);
	if (!panel) throw new Error("no panel");
	return textOf(panel);
}

describe("looking at the plan of the computer", () => {
	it("is asked for in the address", () => {
		expect(readPageOptions("?steward=1")).toEqual({ townPlan: true });
		expect(readPageOptions("?steward=0")).toEqual({});
	});

	it("asks the simulation only then", () => {
		expect(begin(true).sim.watched).toEqual([true]);
		expect(begin().sim.watched).toEqual([]);
		expect(begin(false).sim.watched).toEqual([]);
	});

	it("shows nothing without a plan", () => {
		expect(begin().panel).toBeNull();
	});

	it("tells goal, rating, reason, site and what is missing", () => {
		const text = shown();
		expect(text).toContain("Garten");
		expect(text).toContain("Stufe 10");
		expect(text).toContain("seit 0:15");
		expect(text).toContain("Leute essen mehr");
		expect(text).toContain("Feld 84, 31");
		expect(text).toContain("12 Holz, 3 Münzen");
		expect(text).toContain("31 Leute, 38 Betten, Ziel 52");
		expect(text).toContain("18,4");
		expect(text).toContain("18,6");
		expect(text).toContain("1 von 2");
	});

	it("lists the five most urgent needs with rating and rest", () => {
		const { panel } = begin(true, {});
		const rows = panel ? find(panel, "li").map(textOf) : [];
		expect(rows).toHaveLength(5);
		expect(rows[0]).toContain("Garten");
		expect(rows[1]).toMatch(/28.*Steinbruch.*0:15/);
		expect(rows[4]).toContain("Eisengrube");
	});

	it("says so when nothing is needed or no place fits", () => {
		const idle = shown({ goal: null, site: null, needs: [], missing: goods() });
		expect(idle).toContain("Gerade fehlt nichts.");
		expect(shown({ site: null })).toContain("kein Platz");
		expect(shown({ missing: goods() })).toContain("Es fehlt nichts");
	});

	it("draws no empty list", () => {
		const { panel } = begin(true, { goal: null, site: null, needs: [] });
		expect(panel && find(panel, "ol")).toEqual([]);
	});

	it("names the building that takes the place of the goal", () => {
		const text = shown({
			goal: { kind: "fisher", why: "hunger", stage: 10, since: 0 },
		});
		expect(text).toContain("Fischer");
		expect(text).toContain("Garten auf Feld 84, 31");
	});

	it("tells that troops come first", () => {
		expect(shown()).not.toContain("Zuerst ein Trupp");
		expect(shown({ needsArmy: true })).toContain("Zuerst ein Trupp");
	});

	it("leads to the site and sends no order", () => {
		const { panel, world, sim } = begin(true, {});
		const [button] = panel ? find(panel, "button") : [];
		if (!button) throw new Error("no button");
		(button.attributes.onClick as () => void)();
		expect(world.looks).toEqual([[85, 32]]);
		expect(sim.commands).toEqual([]);
	});
});
