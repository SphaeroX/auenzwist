/** Panel of a squad in war. Boards: `DeskTroops*`, `DeskSapper`, `WarMarks`. */
import { beforeEach, describe, expect, it } from "vitest";
import type {
	BuildingState,
	SquadState,
	WarSquadState,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { formationBlock } from "../../src/ui/rules";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every, isBlocked, press } from "../support/match-pages";
import { building, castles, createMap, squad } from "../support/state";
import { warDefinitions, warSnapshot } from "../support/war-state";

let sim: FakeSim;
let world: FakeWorld;
let match: Match;
let now = 0;
const answered = () => new Promise((resolve) => setTimeout(resolve));

function show(
	squads: SquadState[],
	states: Record<number, Partial<WarSquadState>> = {},
	more: BuildingState[] = [],
	events: Parameters<typeof warSnapshot>[2] = {},
) {
	sim.send(
		warSnapshot(squads, states, {
			buildings: [...castles, ...more],
			...events,
		}),
	);
	match.chooseSquads(squads.map(({ id }) => id));
}
const panel = () => squadPanel(match, match.selectedSquads);
const text = () => textOf(panel()).replaceAll("\u00a0", " ");
const word = () => match.news.current(now)?.text;

beforeEach(() => {
	now = 0;
	sim = new FakeSim();
	world = new FakeWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions: warDefinitions,
		guide: false,
		now: () => now,
	});
});

describe("formations", () => {
	it("tell who can stand in them", () => {
		expect(formationBlock("sapper", "wedge")).toBe(
			"Pioniere stehen nur in Linie.",
		);
		expect(formationBlock("mountedKnight", "wedge")).toBeNull();
		expect(formationBlock("mountedKnight", "shieldWall")).toBe(
			"Zu Pferd gibt es keinen Schildwall.",
		);
	});

	it("show what the chosen one is worth", () => {
		show([squad({ kind: "footKnight", formation: "shieldWall" })]);
		expect(text()).toContain("In Formation Schildwall");
		expect(text()).toContain("Pfeile −75 %, Nahkampf −12 %");
		expect(text()).toContain("Tempo −35 %, Angriff −14 %");
		show([squad({ formation: "wedge" })]);
		expect(text()).toContain("Angriff +30 %, Tempo +15 %");
		expect(text()).toContain("zusätzlich −22 %");
		show([squad()]);
		expect(text()).toContain("ohne Vorteil, ohne Nachteil");
	});

	it("skip those a rider cannot take, and refuse with the reason", () => {
		show([squad({ kind: "mountedKnight", formation: "wedge" })]);
		match.act("nextFormation");
		expect(sim.commands).toEqual([{ kind: "setFormation", a: 50, b: 0 }]);
		press(buttonIn(panel(), "Schildwall"));
		expect(word()).toBe("Zu Pferd gibt es keinen Schildwall.");
		expect(sim.commands).toHaveLength(1);
	});
});

describe("notes above the panel", () => {
	it("tell height and arms, and take the place of the hint", () => {
		show([squad()], { 50: { isHigher: true, isArmed: true } });
		expect(text()).toContain("Ihr steht höher: 20 % mehr Schaden.");
		expect(text()).toContain("Bewaffnet: 10 % mehr Schaden");
		expect(text()).not.toContain("Rechtsklick auf den Boden");
		show([squad()], { 50: { isLower: true } });
		expect(text()).toContain("Der Gegner steht höher: 20 % mehr Schaden.");
	});

	it("tell sappers about their second order", () => {
		show([squad({ kind: "sapper" })]);
		expect(text()).toContain("Rechtsklick auf ein eigenes Gebäude");
	});
});

describe("a squad that flees", () => {
	const fleeing = (part: Partial<SquadState> = {}) =>
		show([squad({ figures: 7, morale: 17, order: "retreat", ...part })], {
			50: { flees: true },
		});

	it("hears no orders and says so", () => {
		fleeing();
		expect(text()).toContain("Moral 17 %, flieht");
		expect(text()).toContain("Der Trupp flieht und hört keine Befehle.");
		for (const name of ["Linie", "Halten", "Rückzug"]) {
			expect(isBlocked(buttonIn(panel(), new RegExp(`^${name}`)))).toBe(true);
		}
		for (const action of [
			"nextFormation",
			"toggleHold",
			"retreat",
			"toggleRefill",
			"askDismiss",
		] as const) {
			match.act(action);
		}
		world.under = { type: "ground", x: 30, y: 30 };
		match.order(0, 0);
		expect(sim.commands).toEqual([]);
		expect(match.dialog).toBeNull();
		expect(word()).toBe("Der Trupp flieht und hört keine Befehle.");
	});

	it("shows from when on it obeys again", () => {
		fleeing({ x: 60, y: 20 });
		expect(text()).toContain("Ab 40 % an der Burg sammelt er sich.");
		expect(text()).toContain("Kommt er 30 Sekunden nicht näher");
		fleeing({ x: 13, y: 67, morale: 31, order: "idle" });
		expect(text()).toContain("Sammelt sich an der Burg.");
	});

	it("does not keep the others from obeying", () => {
		show([squad({ id: 50 }), squad({ id: 51, morale: 10 })], {
			51: { flees: true },
		});
		match.act("toggleHold");
		expect(sim.commands).toEqual([{ kind: "hold", a: 50, b: 1 }]);
	});

	it("is counted when others still stand", () => {
		show(
			[
				squad({ id: 50, morale: 80 }),
				squad({ id: 51, morale: 10 }),
				squad({ id: 52, morale: 70 }),
			],
			{ 51: { flees: true } },
		);
		expect(text()).toContain("1 von 3 Trupps flieht.");
		expect(text()).toContain("Moral 70 %, standhaft");
		expect(text()).not.toContain("Der Trupp flieht");
		expect(text()).not.toContain("Weg versperrt?");
		show([squad({ id: 50 }), squad({ id: 51 }), squad({ id: 52 })], {
			51: { flees: true },
			52: { flees: true },
		});
		expect(text()).toContain("2 von 3 Trupps fliehen.");
	});

	it("is news once at the start and once when it has rallied", () => {
		show([squad()]);
		fleeing();
		expect(word()).toBe("Deine Spießknechte fliehen zur Burg.");
		now = 20_000;
		fleeing();
		expect(word()).toBeUndefined();
		show([squad({ figures: 7, morale: 41 })]);
		expect(word()).toBe("Deine Spießknechte haben sich gesammelt.");
	});

	it("is not called fallen when it leaves the field", () => {
		fleeing();
		now = 20_000;
		const lost = (fallen: number) => {
			const { players } = warSnapshot([]);
			const [own, other] = players;
			if (!own || !other) throw new Error("no players");
			show([], {}, [], {
				players: [{ ...own, fallen }, other],
				events: [{ kind: "squadLost", owner: 0, x: 40, y: 30, a: 0 }],
			});
		};
		lost(0);
		expect(word()).toBe("Deine Spießknechte haben das Feld verlassen.");
		now = 60_000;
		fleeing();
		now = 90_000;
		lost(7);
		expect(word()).toBe("Ein Trupp ist gefallen: Spießknechte.");
	});
});

describe("sappers", () => {
	const barracks = building({
		id: 10,
		kind: "barracks",
		hp: 276,
		x: 22,
		y: 26,
	});

	it("mend an own damaged building on a right click, others walk there", () => {
		show([squad({ id: 50, kind: "sapper" }), squad({ id: 51 })], {}, [
			barracks,
		]);
		world.under = { type: "building", id: 10, x: 23, y: 27 };
		match.order(0, 0);
		expect(sim.commands[0]).toEqual({ kind: "attackBuilding", a: 50, b: 10 });
		expect(sim.commands.slice(1).map(({ kind, a }) => [kind, a])).toEqual([
			["move", 51],
		]);
	});

	it("just walk to a building that needs nobody", () => {
		show([squad({ kind: "sapper" })], {}, [{ ...barracks, hp: 400 }]);
		world.under = { type: "building", id: 10, x: 23, y: 27 };
		match.order(0, 0);
		expect(sim.commands.map(({ kind }) => kind)).toEqual(["move"]);
	});

	it("tell what they mend or build", () => {
		const sappers = squad({ kind: "sapper", order: "attack" });
		show([sappers], { 50: { works: true } }, [barracks]);
		expect(text()).toContain("Bessert aus: Waffenhaus");
		expect(text()).toContain("1 Holz je 40 Trefferpunkte");
		show([sappers], { 50: { works: true } }, [
			building({ id: 11, kind: "tower", progress: 0.4, x: 22, y: 26 }),
		]);
		expect(text()).toContain("Baut mit: Wachturm");
	});

	it("say when they wait for wood", () => {
		const sappers = squad({ kind: "sapper", order: "attack" });
		const { players } = warSnapshot([]);
		const [own, other] = players;
		if (!own || !other) throw new Error("no players");
		const poor = { ...own, goods: { ...own.goods, wood: 0 } };
		show([sappers], { 50: { works: true } }, [barracks], {
			players: [poor, other],
		});
		expect(word()).toBe("Deine Pioniere warten auf Holz.");
	});
});

describe("merging", () => {
	it("tells the outcome beforehand", async () => {
		show([squad({ id: 50, figures: 6 }), squad({ id: 51, figures: 5 })]);
		expect(text()).toContain(
			"Zusammenlegen ergibt 1 Trupp mit 11 von 12 Mann.",
		);
		expect(text()).toContain("Bezahlt wird erst beim Auffüllen, je Mann.");
		match.act("merge");
		await answered();
		expect(sim.commands[0]?.kind).toBe("merge");
	});
});

describe("the panel for keys", () => {
	it("announces height, flight and rally by itself", () => {
		show([squad()], { 50: { isHigher: true } });
		const notes = every(panel()).filter(
			({ attributes }) => attributes.role === "status",
		);
		expect(notes.map(textOf).join()).toContain("höher");
	});
});
