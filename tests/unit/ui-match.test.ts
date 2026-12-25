import { beforeEach, describe, expect, it } from "vitest";
import { UNITS_PER_TILE } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	goods,
	player,
	snapshot,
	squad,
} from "../support/state";

let sim: FakeSim;
let world: FakeWorld;
let match: Match;
const answered = () => new Promise((resolve) => setTimeout(resolve));
const state = (part: Parameters<typeof snapshot>[0] = {}) =>
	snapshot({
		buildings: [...castles, building({ id: 10 })],
		squads: [
			squad({ id: 50 }),
			squad({ id: 51, kind: "archer", x: 26 }),
			squad({ id: 60, owner: 1, x: 70, y: 30 }),
		],
		...part,
	});
const pick = (type: "squad" | "building", id: number) => {
	world.under = { type, id, x: 30, y: 30 };
};

beforeEach(() => {
	sim = new FakeSim();
	world = new FakeWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions,
		guide: true,
		now: () => 0,
	});
	sim.send(state());
});

describe("selecting", () => {
	it("chooses own squads and buildings, one kind at a time", () => {
		pick("squad", 50);
		match.select(0, 0, false);
		expect(match.state).toBe("Z5");
		expect(world.selection).toEqual({ buildings: [], squads: [50] });
		pick("building", 10);
		match.select(0, 0, false);
		expect(match.state).toBe("Z4");
		expect(world.selection).toEqual({ buildings: [10], squads: [] });
		world.under = null;
		match.select(0, 0, false);
		expect(match.state).toBe("Z0");
	});

	it("adds and removes with shift or in the mode for several", () => {
		pick("squad", 50);
		match.select(0, 0, false);
		pick("squad", 51);
		match.select(0, 0, true);
		expect(match.squads).toEqual([50, 51]);
		match.act("toggleSeveral");
		expect(match.state).toBe("Z6");
		pick("squad", 50);
		match.select(0, 0, false);
		expect(match.squads).toEqual([51]);
	});

	it("never selects the opponent, but names him", () => {
		pick("squad", 60);
		match.select(0, 0, false);
		expect(match.state).toBe("Z0");
		expect(match.news.current(0)?.text).toBe(
			"Spießknechte von Sturmhut, 12 Mann",
		);
	});

	it("takes the squads in a frame and keeps the choice on an empty one", () => {
		world.inFrame = [50, 51];
		match.frame({ x0: 0, y0: 0, x1: 9, y1: 9 }, true);
		expect(match.squads).toEqual([50, 51]);
		world.inFrame = [];
		match.frame({ x0: 0, y0: 0, x1: 9, y1: 9 }, true);
		expect(match.squads).toEqual([50, 51]);
	});

	it("forgets what no longer exists", () => {
		world.inFrame = [50, 51];
		match.frame({ x0: 0, y0: 0, x1: 9, y1: 9 }, true);
		sim.send(state({ squads: [squad({ id: 51 })] }));
		expect(match.squads).toEqual([51]);
		sim.send(state({ squads: [] }));
		expect(match.state).toBe("Z0");
	});
});

describe("orders", () => {
	it("moves one squad exactly to the point", async () => {
		pick("squad", 50);
		match.select(0, 0, false);
		world.under = null;
		match.order(300, 400);
		await answered();
		expect(sim.commands).toEqual([
			{ kind: "move", a: 50, b: 30 * UNITS_PER_TILE, c: 40 * UNITS_PER_TILE },
		]);
		expect(world.orders).toEqual(["move 30 40"]);
	});

	it("puts several squads side by side", () => {
		world.inFrame = [50, 51];
		match.frame({ x0: 0, y0: 0, x1: 9, y1: 9 }, true);
		world.under = null;
		match.order(300, 400);
		const places = sim.commands.map(({ b, c }) => `${b} ${c}`);
		expect(new Set(places).size).toBe(2);
	});

	it("attacks what belongs to the opponent", () => {
		pick("squad", 50);
		match.select(0, 0, false);
		pick("squad", 60);
		match.order(0, 0);
		pick("building", 2);
		match.order(0, 0);
		expect(sim.commands).toEqual([
			{ kind: "attackSquad", a: 50, b: 60 },
			{ kind: "attackBuilding", a: 50, b: 2 },
		]);
		expect(world.orders.map((o) => o.split(" ")[0])).toEqual([
			"attack",
			"attack",
		]);
	});

	it("does nothing without a squad", () => {
		match.order(300, 400);
		expect(sim.commands).toEqual([]);
	});

	it("tells why an order is refused", async () => {
		sim.answer = () => "unreachable";
		pick("squad", 50);
		match.select(0, 0, false);
		world.under = null;
		match.order(300, 400);
		await answered();
		expect(match.news.current(0)?.text).toBe("Dorthin führt kein Weg.");
	});

	it("switches holding, retreat and formation for all that can", () => {
		world.inFrame = [50, 51];
		match.frame({ x0: 0, y0: 0, x1: 9, y1: 9 }, true);
		match.act("toggleHold");
		match.act("nextFormation");
		match.act("retreat");
		expect(sim.commands).toEqual([
			{ kind: "hold", a: 50, b: 1 },
			{ kind: "hold", a: 51, b: 1 },
			{ kind: "setFormation", a: 50, b: 1 },
			{ kind: "retreat", a: 50 },
			{ kind: "retreat", a: 51 },
		]);
	});

	it("remembers a group, chooses and shows it", () => {
		pick("squad", 50);
		match.select(0, 0, false);
		match.act("saveGroup1");
		match.act("cancel");
		match.act("group1");
		expect(match.squads).toEqual([50]);
		expect(world.looks).toEqual([[22, 24]]);
		match.act("cancel");
		match.act("group3");
		expect(match.news.current(0)?.text).toBe(
			"Gruppe 3 ist noch nicht gemerkt.",
		);
	});
});

describe("building", () => {
	const choose = () => {
		match.act("openBuild");
		match.chooseBuilding("house");
	};

	it("shows a preview under the mouse and builds on click", async () => {
		choose();
		expect(match.state).toBe("Z2");
		match.hover(205, 205);
		await answered();
		expect(world.preview).toMatchObject({
			building: "house",
			x: 20,
			y: 20,
			allowed: true,
		});
		match.act("rotatePreview");
		await answered();
		match.select(205, 205, false);
		await answered();
		expect(sim.commands).toEqual([{ kind: "build", a: 1, b: 20, c: 20, d: 1 }]);
		expect(match.state).toBe("Z1");
		expect(world.preview).toBeNull();
	});

	it("asks only when the tile changes", () => {
		choose();
		const before = sim.placeRequests.length;
		match.hover(205, 205);
		match.hover(206, 206);
		expect(sim.placeRequests.length).toBe(before + 1);
	});

	it("does not build where it is forbidden and says why", async () => {
		sim.placeAnswer = "blocked";
		choose();
		match.hover(205, 205);
		await answered();
		match.select(205, 205, false);
		expect(sim.commands).toEqual([]);
		expect(match.previewBlock).toBe("Hier steht schon etwas im Weg.");
	});

	it("shows which tiles are in the way and asks for a lane", async () => {
		sim.placeAnswer = "blocked";
		choose();
		// The woodcutter covers 20 and 21.
		match.hover(190, 210);
		await answered();
		expect(match.previewBlock).toBe(
			"Zu nah am Nachbargebäude. Lass eine Gasse frei.",
		);
		expect(world.preview?.blockedTiles).toEqual([false, true, false, true]);
	});

	it("removes the refusal once the building stands", async () => {
		sim.placeAnswer = "blocked";
		choose();
		match.hover(205, 205);
		await answered();
		match.select(205, 205, false);
		expect(match.news.current(0)?.tone).toBe("error");
		sim.placeAnswer = "ok";
		match.hover(405, 405);
		await answered();
		match.select(405, 405, false);
		await answered();
		expect(match.news.current(0)).toBeNull();
	});

	it("names the missing goods instead of a general reason", async () => {
		sim.send(
			state({ players: [player({ goods: goods({ wood: 5 }) }), player()] }),
		);
		sim.placeAnswer = "notEnoughGoods";
		match.act("openBuild");
		match.chooseBuilding("house");
		expect(match.state).toBe("Z1");
		expect(match.news.current(0)?.text).toBe("Es fehlen 35 Holz");
	});

	it("goes back step by step", () => {
		choose();
		match.act("cancel");
		expect(match.state).toBe("Z1");
		match.act("cancel");
		expect(match.state).toBe("Z0");
	});
});

describe("building panel", () => {
	beforeEach(() => {
		pick("building", 10);
		match.select(0, 0, false);
	});

	it("switches priority", () => {
		match.act("togglePriority");
		expect(sim.commands).toEqual([{ kind: "setPriority", a: 10, b: 1 }]);
	});

	it("demolishes only after a question that stops the match", () => {
		match.act("askDemolish");
		expect(sim.commands).toEqual([]);
		expect(match.state).toBe("Z7");
		expect(sim.speeds.at(-1)).toBe("paused");
		match.demolish();
		expect(sim.commands).toEqual([{ kind: "demolish", a: 10 }]);
		expect(match.state).toBe("Z0");
		expect(sim.speeds.at(-1)).toBe("normal");
	});

	it("never offers to demolish the castle", () => {
		pick("building", 1);
		match.select(0, 0, false);
		match.act("askDemolish");
		expect(match.state).toBe("Z4");
		expect(match.news.current(0)?.text).toBe("Die Marktburg bleibt stehen.");
	});
});

describe("time and dialogs", () => {
	it("runs from the start and changes speed", () => {
		expect(sim.speeds).toEqual(["normal"]);
		match.act("faster");
		match.act("faster");
		expect(sim.speeds.at(-1)).toBe("fast");
		match.act("slower");
		match.act("slower");
		expect(sim.speeds.at(-1)).toBe("slow");
	});

	it("keeps a pause of the player when the menu closes", () => {
		match.act("togglePause");
		match.act("openMenu");
		match.act("cancel");
		expect(sim.speeds.at(-1)).toBe("paused");
		match.act("togglePause");
		expect(sim.speeds.at(-1)).toBe("normal");
	});

	it("stands still while the page is hidden", () => {
		match.setHidden(true);
		expect(sim.speeds.at(-1)).toBe("paused");
		match.setHidden(false);
		expect(sim.speeds.at(-1)).toBe("normal");
	});

	it("closes the topmost thing first", () => {
		pick("squad", 50);
		match.select(0, 0, false);
		match.act("toggleMap");
		match.act("cancel");
		expect([match.overlay, match.state]).toEqual([null, "Z5"]);
		match.act("cancel");
		expect(match.state).toBe("Z0");
	});

	it("opens the letter only while a feud is announced", () => {
		match.act("toggleLetter");
		expect(match.overlay).toBeNull();
		sim.send(state({ tick: 100, feudTick: 700 }));
		match.act("toggleLetter");
		expect(match.overlay).toBe("letter");
		expect(match.feudSeconds).toBe(60);
		sim.send(state({ tick: 700 }));
		expect(match.overlay).toBeNull();
	});

	it("lets the match run on after giving up, so it can end", () => {
		match.act("openMenu");
		match.surrender();
		expect(sim.commands).toEqual([{ kind: "surrender" }]);
		expect(sim.speeds.at(-1)).toBe("normal");
		sim.send(state({ winner: 1 }));
		expect(match.state).toBe("Z9");
		expect(match.outcome).toBe("surrendered");
	});

	it("tells victory and defeat", () => {
		sim.send(state({ winner: 0 }));
		expect(match.outcome).toBe("won");
	});
});

describe("introduction", () => {
	it("ends with a word after the last goal", () => {
		const finished = (
			["woodcutter", "garden", "house", "barracks"] as const
		).map((kind, i) => building({ id: 20 + i, kind }));
		const near = squad({ id: 50, ...castles[1], owner: 0, kind: "spearman" });
		sim.send(state({ buildings: finished, squads: [near] }));
		expect(match.guide).toBeNull();
		expect(match.news.current(0)?.tone).toBe("info");
	});
});

describe("keyboard aim", () => {
	it("moves a crosshair over the ground and selects there", () => {
		match.aim(1, 0);
		expect(world.crosshair).toEqual({ x: 13, y: 62 });
		pick("squad", 50);
		match.act("confirm");
		expect(match.squads).toEqual([50]);
		world.under = null;
		match.act("confirm");
		expect(sim.commands[0]?.kind).toBe("move");
	});

	it("moves the preview while building", async () => {
		match.act("openBuild");
		match.chooseBuilding("house");
		const before = world.preview?.x ?? 0;
		match.aim(1, 0);
		expect(world.preview?.x).toBe(before + 1);
		await answered();
		match.act("confirm");
		await answered();
		expect(sim.commands[0]?.kind).toBe("build");
	});
});
