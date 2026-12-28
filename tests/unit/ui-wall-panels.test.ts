/** Chosen walls, squads on them, sappers and news. Boards: `DeskGate`, `DeskTower`, `DeskWallTop`. */
import { beforeEach, describe, expect, it } from "vitest";
import { FIGURE, type GameEvent } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { dialog } from "../../src/ui/parts/dialogs";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { wallPanel } from "../../src/ui/parts/wall-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import { buttonIn, every, isBlocked } from "../support/match-pages";
import { createMap, snapshot, squad } from "../support/state";
import { FakeWallSim, piece, row, WallWorld } from "../support/wall-fakes";
import { warDefinitions, warSnapshot } from "../support/war-state";
import { answers } from "../support/way-fakes";

let sim: FakeWallSim;
let world: WallWorld;
let match: Match;

beforeEach(() => {
	sim = new FakeWallSim();
	world = new WallWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions: warDefinitions,
		guide: false,
		now: () => 0,
	});
	sim.send(snapshot());
	sim.changeWalls({
		pieces: [...row(), piece({ id: 210, x: 30, y: 41, line: 2 })],
	});
});

const choose = (id: number) => {
	world.under = { type: "wall", id, x: 30.5, y: 40.5 };
	match.select(0, 0, false);
};
const panel = (): VNode => {
	const wall = match.selectedWall;
	if (!wall) throw new Error("no wall chosen");
	const shown = wallPanel(match, wall);
	if (!shown) throw new Error("no panel");
	return shown;
};

describe("a chosen wall", () => {
	it("is the whole line that was drawn", () => {
		choose(202);
		expect(match.state).toBe("Z4");
		expect(world.selection.walls).toEqual([200, 201, 202, 203, 204]);
		const text = textOf(panel());
		expect(text).toContain("Trägt Trupps, 5 m hoch");
		expect(text).toContain("20 m lang");
		expect(text).toContain("5 Stück");
		expect(text).toContain("2400 von 2400 am schwächsten Stück");
		expect(text).toContain("Unversehrt");
	});

	it("tells the state of the weakest piece", () => {
		const pieces = row();
		pieces[3] = piece({ id: 203, x: 33, hp: 700, stage: "brittle" });
		sim.changeWalls({ pieces });
		choose(200);
		expect(textOf(panel())).toContain("Brüchig");
		expect(textOf(panel())).toContain("700 von 2400");
	});

	it("tells how long the masons still need", () => {
		sim.changeWalls({
			pieces: row({ isUp: false, readyTick: 180 }),
		});
		choose(200);
		expect(textOf(panel())).toContain("Im Bau, noch 0:18");
	});

	it("comes down as a whole for half of its price", () => {
		choose(200);
		match.act("askDemolish");
		const asked = dialog(match, undefined as never);
		expect(asked && textOf(asked)).toContain("Mauer abreißen?");
		expect(asked && textOf(asked)).toContain(
			"Hier steht dann nichts mehr im Weg. Du erhältst 70 Stein zurück.",
		);
		match.demolish();
		expect(sim.commands).toEqual([{ kind: "demolish", a: 200 }]);
	});

	it("is left when the last piece is gone, but stays while others stand", () => {
		choose(200);
		sim.changeWalls({ pieces: row().slice(1) });
		expect(match.state).toBe("Z4");
		sim.changeWalls({ pieces: [] });
		expect(match.state).toBe("Z0");
	});
});

describe("a chosen gate", () => {
	beforeEach(() => {
		const pieces = row();
		pieces[2] = piece({ id: 202, x: 32, part: "gate" });
		sim.changeWalls({ pieces });
		choose(202);
	});

	it("stands alone and shows its three positions", () => {
		expect(world.selection.walls).toEqual([202]);
		expect(textOf(panel())).toContain(
			"Selbsttätig: Deine Leute gehen durch, Feinde nie.",
		);
		const own = buttonIn(panel(), /^Selbsttätig/);
		expect(own.attributes["aria-pressed"]).toBe("true");
		(buttonIn(panel(), /^Zu/).attributes.onClick as () => void)();
		expect(sim.commands).toEqual([{ kind: "setGate", a: 202, b: 2 }]);
	});

	it("turns with R to the next position", () => {
		match.act("rotatePreview");
		expect(sim.commands).toEqual([{ kind: "setGate", a: 202, b: 1 }]);
	});

	it("gives back half of its price", () => {
		match.act("askDemolish");
		const asked = dialog(match, undefined as never);
		expect(asked && textOf(asked)).toContain("In der Mauer bleibt eine Lücke.");
		// 15 wood and 40 stone: the piece it replaced went into it.
		expect(asked && textOf(asked)).toContain("7 Holz und 20 Stein");
	});
});

it("counts the men on a tower", () => {
	const archers = squad({ id: 60, kind: "archer", x: 30.5, y: 40.5 });
	sim.send(warSnapshot([archers]));
	sim.changeWalls({ pieces: [piece({ part: "tower" })] });
	choose(200);
	expect(textOf(panel())).toContain("0 von 4 Mann");
	expect(textOf(panel())).toContain("niemand oben");
	expect(textOf(panel())).toContain("6 m mehr als am Boden");
});

describe("squads and walls", () => {
	const send = (kind: "archer" | "sapper", id = 60) => {
		sim.send(warSnapshot([squad({ id, kind })]));
		match.chooseSquads([id]);
	};
	const order = (id: number) => {
		world.under = { type: "wall", id, x: 30.5, y: 40.5 };
		match.order(0, 0);
	};

	it("climb the own wall with a right click", async () => {
		send("archer");
		order(200);
		await answers();
		expect(sim.commands[0]).toMatchObject({ kind: "move", a: 60 });
	});

	it("attack the wall of the opponent", () => {
		sim.changeWalls({ pieces: row({ owner: 1 }) });
		send("archer");
		order(201);
		expect(sim.commands).toEqual([{ kind: "attackWall", a: 60, b: 201 }]);
	});

	it("mend a damaged piece if they are sappers, and tell about it", () => {
		const pieces = row();
		pieces[1] = piece({ id: 201, x: 31, hp: 1200, stage: "damaged" });
		sim.changeWalls({ pieces });
		send("sapper");
		order(201);
		expect(sim.commands).toEqual([{ kind: "mendWall", a: 60, b: 201 }]);
		sim.send(
			warSnapshot([squad({ id: 60, kind: "sapper" })], { 60: { works: true } }),
		);
		const text = textOf(squadPanel(match, match.selectedSquads));
		expect(text).toContain("Bessert aus: Mauer");
		expect(text).toContain("1 Stein je 40 Trefferpunkte");
	});

	it("say what the crown is good for", () => {
		// One man of the squad stands on top.
		const figures = new Int32Array(FIGURE.stride);
		figures[FIGURE.id] = 900;
		figures[FIGURE.squad] = 60;
		const archers = warSnapshot([squad({ id: 60, kind: "archer" })]);
		sim.send({ ...archers, figures, figureCount: 1 });
		sim.changeWalls({ menOnTop: new Set([900]) });
		match.chooseSquads([60]);
		const page = squadPanel(match, match.selectedSquads);
		const text = textOf(page);
		expect(text).toContain("Zinnen: halber Schaden durch Pfeile von unten.");
		expect(text).toContain("Reichweite 34 m statt 28 m");
		expect(text).toContain("4 Mann je 4 m Mauer");
		const wedge = every(page).find(
			(node) => node.tag === "button" && textOf(node) === "Keil",
		);
		expect(wedge && isBlocked(wedge)).toBe(true);
		expect(text).toContain("Auf der Mauer ist kein Platz dafür.");
	});
});

describe("news", () => {
	const tell = (event: Partial<GameEvent>) => {
		const whole = { owner: 0, a: 0, x: 30, y: 40, ...event } as GameEvent;
		sim.send(snapshot({ events: [whole] }));
		return match.news.current(0)?.text;
	};

	it("tells of a wall that came down, and where", () => {
		expect(tell({ kind: "wallLost", a: 1 })).toBe(
			"Deine Mauer ist eingestürzt. Hier kommen Feinde durch.",
		);
		expect(match.news.current(0)?.place).toEqual({ x: 30, y: 40 });
	});

	it("tells of gate, men, blows, sappers", () => {
		expect(tell({ kind: "wallLost", a: 3 })).toBe(
			"Dein Tor ist eingestürzt. Hier kommen Feinde durch.",
		);
		expect(tell({ kind: "menFellWithWall", a: 3 })).toBe(
			"3 Mann sind mit der Mauer gestürzt.",
		);
		expect(tell({ kind: "wallAttacked" })).toBe(
			"Deine Mauer wird angegriffen.",
		);
		expect(tell({ kind: "sappersWait", a: 1 })).toBe(
			"Deine Pioniere warten auf Stein.",
		);
	});

	it("keeps quiet about blows on the wall of the opponent", () => {
		expect(tell({ kind: "wallAttacked", owner: 1 })).toBeUndefined();
	});
});
