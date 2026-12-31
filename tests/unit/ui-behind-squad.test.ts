/** Fresh squads gather before the barracks and hide it: a second click reaches the house behind. */
import { beforeEach, expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import type { HoverTarget, Pick } from "../../src/world/view";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
	squad,
} from "../support/state";

class Crowded extends FakeWorld {
	/** What lies behind the own squads. */
	behind: Pick = { type: "building", id: 11, x: 20, y: 20 };
	hovered: HoverTarget | null = null;

	override pick(x: number, y: number, passOwn?: boolean) {
		return passOwn ? this.behind : super.pick(x, y);
	}
	setHover(target: HoverTarget | null) {
		this.hovered = target;
	}
}

let world: Crowded;
let match: Match;

beforeEach(() => {
	const sim = new FakeSim();
	world = new Crowded();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	sim.send(
		snapshot({
			buildings: [
				...castles,
				building({ id: 11, kind: "barracks" }),
				building({ id: 12, kind: "house", owner: 1 }),
			],
			squads: [squad({ id: 50 }), squad({ id: 51 })],
		}),
	);
	world.under = { type: "squad", id: 50, x: 20, y: 20 };
});

const click = (add = false) => match.select(0, 0, add);

it("chooses the squad first and the house behind it with the next click", () => {
	click();
	expect(match.selectedSquads.map(({ id }) => id)).toEqual([50]);
	expect(match.selectedBuilding).toBeUndefined();
	click();
	expect(match.selectedBuilding?.id).toBe(11);
	click();
	expect(match.selectedSquads.map(({ id }) => id)).toEqual([50]);
});

it("does the same for a finger", () => {
	match.tap(0, 0);
	match.tap(0, 0);
	expect(match.selectedBuilding?.id).toBe(11);
});

it("keeps the squad if nothing of its own stands behind it", () => {
	click();
	world.behind = { type: "ground", x: 20, y: 20 };
	click();
	world.behind = { type: "building", id: 12, x: 20, y: 20 };
	click();
	expect(match.selectedSquads.map(({ id }) => id)).toEqual([50]);
});

it("still picks one out of several chosen squads and takes one away", () => {
	click();
	world.under = { type: "squad", id: 51, x: 20, y: 20 };
	click(true);
	click();
	expect(match.selectedSquads.map(({ id }) => id)).toEqual([51]);
	click(true);
	expect(match.selectedBuilding).toBeUndefined();
	expect(match.selectedSquads).toEqual([]);
});

it("marks under the mouse what the next click would choose", () => {
	match.hover(0, 0);
	expect(world.hovered).toBeNull();
	click();
	match.hover(0, 0);
	expect(world.hovered).toEqual({ type: "building", id: 11 });
});
