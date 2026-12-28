/** Building gear, throwing and orders to devices. Boards: `DeskSiegeTiles`, `DeskSiegeBuild`, `DeskSiegePitch`. */
import { beforeEach, describe, expect, it } from "vitest";
import { keyAction } from "../../src/input/keys";
import { tileOperand } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import type { Pick } from "../../src/world/view";
import { buttonIn, every, isBlocked, press } from "../support/match-pages";
import {
	device,
	FakeSiegeSim,
	SiegeWorld,
	siegeDefinitions,
} from "../support/siege-fakes";
import { createMap, goods, player, squad } from "../support/state";
import { piece, row } from "../support/wall-fakes";
import { warSnapshot } from "../support/war-state";
import { answers } from "../support/way-fakes";
import { snapshotOf } from "./world-fixtures";

let sim: FakeSiegeSim;
let world: SiegeWorld;
let match: Match;

const sappers = squad({ id: 60, kind: "sapper", x: 30, y: 50, figures: 10 });
const spears = squad({ id: 61, kind: "spearman", x: 34, y: 49 });
const riders = squad({ id: 62, kind: "mountedKnight", x: 38, y: 50 });
const foe = squad({ id: 90, owner: 1, x: 32, y: 45 });

beforeEach(() => {
	sim = new FakeSiegeSim();
	world = new SiegeWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions: siegeDefinitions,
		guide: false,
		now: () => 0,
	});
	sim.changeWalls({ pieces: row({ owner: 1 }) });
	sim.send(warSnapshot([sappers, spears, riders, foe]));
});

const lower = (): VNode => squadPanel(match, match.selectedSquads);
const tile = (name: string) => buttonIn(lower(), new RegExp(`^${name},`));
const has = (name: RegExp) =>
	every(lower()).some(
		(part) =>
			part.tag === "button" &&
			name.test(String(part.attributes["aria-label"] ?? textOf(part))),
	);
const over = (pick: Pick) => {
	world.under = pick;
};
const enemyWall: Pick = { type: "wall", id: 202, x: 32.5, y: 40.5 };

describe("the panel of a siege", () => {
	it("opens and closes with R, in place of the strength", () => {
		expect(keyAction("KeyR", false, "Z5")).toBe("rotatePreview");
		expect(keyAction("KeyR", false, "Z6")).toBe("rotatePreview");
		match.chooseSquads([60]);
		expect(textOf(lower())).toContain("Auffüllen");
		press(buttonIn(lower(), /^Belagerung/));
		expect(textOf(lower())).not.toContain("Auffüllen");
		for (const name of ["Leiter", "Ramme", "Schleuder", "Schutzdach"]) {
			expect(has(new RegExp(`^${name},`))).toBe(true);
		}
		match.act("rotatePreview");
		expect(textOf(lower())).toContain("Auffüllen");
	});

	it("shows throws to everybody on foot, gear only to sappers, riders nothing", () => {
		match.chooseSquads([61]);
		match.act("rotatePreview");
		expect(has(/^Ramme,/)).toBe(false);
		expect(has(/^Pech,/)).toBe(true);
		expect(has(/^Bienen,/)).toBe(true);
		match.chooseSquads([62]);
		expect(has(/^Belagerung/)).toBe(false);
		match.act("rotatePreview");
		expect(textOf(lower())).toContain("Auffüllen");
	});

	it("tells price and counters, and what is missing", () => {
		const poor = player({ goods: goods({ wood: 85, coins: 100, food: 80 }) });
		sim.send(warSnapshot([sappers], {}, { players: [poor, player()] }));
		match.chooseSquads([60]);
		match.act("rotatePreview");
		expect(isBlocked(tile("Ramme"))).toBe(true);
		expect(String(tile("Ramme").attributes["aria-label"])).toContain(
			"Es fehlen 5 Holz",
		);
		expect(isBlocked(tile("Schleuder"))).toBe(false);
		press(tile("Ramme"));
		expect(match.siege?.aim).toBeNull();
		expect(match.news.current(0)?.text).toBe("Es fehlen 5 Holz");
	});

	it("does not exist in a simulation without sieges", () => {
		const plain = new Match({
			sim,
			world,
			map: createMap(),
			definitions: { ...siegeDefinitions, siege: undefined } as never,
			guide: false,
			now: () => 0,
		});
		expect(plain.siege).toBeNull();
	});
});

describe("building gear", () => {
	beforeEach(() => {
		match.chooseSquads([60]);
		match.act("rotatePreview");
		press(tile("Leiter"));
	});

	it("asks the simulation about the place under the pointer", async () => {
		expect(match.state).toBe("Z2");
		match.hover(334, 478);
		await answers();
		expect(sim.siegePlans.at(-1)).toEqual({
			kind: "buildGear",
			a: 60,
			b: 0,
			c: tileOperand({ x: 33, y: 47 }),
			d: 0,
		});
		expect(world.siegePreview).toMatchObject({
			kind: "ladder",
			x: 33,
			y: 47,
			isAllowed: true,
		});
		expect(textOf(lower())).toContain("Freier Platz.");
		expect(textOf(lower())).toContain("Fertig in 15 s mit 10 Mann");
	});

	it("tells why it cannot stand there and does not send the order", async () => {
		sim.siegeAnswer = () => "tooNearWall";
		match.hover(300, 420);
		await answers();
		expect(textOf(lower())).toContain("Zu nah an der Mauer.");
		expect(world.siegePreview?.isAllowed).toBe(false);
		match.select(300, 420, false);
		await answers();
		expect(sim.commands).toEqual([]);
	});

	it("is done with keys: R takes the next device, arrows move, Enter builds", async () => {
		const start = match.siege?.aim?.at;
		match.act("rotatePreview");
		expect(match.siege?.aim?.kind).toBe("ram");
		match.aim(2, 0);
		await answers();
		const at = { x: (start?.x ?? 0) + 2, y: start?.y ?? 0 };
		match.act("confirm");
		await answers();
		expect(sim.commands).toEqual([
			{ kind: "buildGear", a: 60, b: 1, c: tileOperand(at), d: 0 },
		]);
		expect(match.state).toBe("Z5");
		expect(world.siegePreview).toBeNull();
	});

	it("closes with Escape: preview, panel, selection", () => {
		match.act("cancel");
		expect(match.siege?.aim).toBeNull();
		expect(match.siege?.isOpen).toBe(true);
		match.act("cancel");
		expect(match.siege?.isOpen).toBe(false);
		expect(match.state).toBe("Z5");
		match.act("cancel");
		expect(match.state).toBe("Z0");
	});

	it("goes on while states arrive, and ends with its squad", () => {
		sim.send(warSnapshot([sappers, spears], {}, { tick: 5 }));
		expect(match.siege?.aim?.kind).toBe("ladder");
		sim.send(warSnapshot([spears], {}, { tick: 6 }));
		expect(match.siege?.aim).toBeNull();
		expect(world.siegePreview).toBeNull();
	});
});

describe("throwing", () => {
	beforeEach(() => {
		match.chooseSquads([61]);
		match.act("rotatePreview");
	});

	it("begins at the nearest foe and stays ready for the next jar", async () => {
		press(tile("Pech"));
		await answers();
		expect(match.siege?.aim?.at).toEqual({ x: 32, y: 45 });
		expect(world.siegePreview).toMatchObject({
			kind: "pitch",
			reachTiles: 5,
			from: { x: 34, y: 49 },
		});
		expect(textOf(lower())).toContain("Ziel in Reichweite.");
		match.act("confirm");
		await answers();
		expect(sim.commands).toEqual([
			{ kind: "throw", a: 61, b: 0, c: tileOperand({ x: 32, y: 45 }) },
		]);
		expect(match.siege?.aim).toBeNull();
		expect(match.siege?.isOpen).toBe(true);
	});

	it("changes to the hive with R and aims at a wall under the pointer", async () => {
		press(tile("Pech"));
		match.act("rotatePreview");
		expect(match.siege?.aim?.kind).toBe("bees");
		over(enemyWall);
		match.hover(0, 0);
		expect(match.siege?.aim?.at).toEqual({ x: 32, y: 40 });
	});

	it("reaches further from the own wall", () => {
		const isOnWall = match.isOnWall.bind(match);
		match.isOnWall = (id) => id === 61 || isOnWall(id);
		press(tile("Pech"));
		expect(world.siegePreview?.reachTiles).toBe(6.5);
		expect(textOf(lower())).toContain("Von der Mauer 26 m statt 20 m weit.");
	});
});

describe("orders with gear", () => {
	const ram = device();
	const right = (pick: Pick) => {
		over(pick);
		match.order(0, 0);
	};
	const gearAt = (id: number): Pick => ({ type: "gear", id, x: 34.5, y: 46.5 });

	it("sends ladder, ram and sling against a wall, others strike it", () => {
		sim.changeSiege({ gear: [ram] });
		match.chooseSquads([60, 61]);
		right(enemyWall);
		expect(sim.commands).toEqual([
			{ kind: "useGear", a: 500, b: 202 },
			{ kind: "attackWall", a: 61, b: 202 },
		]);
	});

	it("lets the sling shoot at squads and gear", () => {
		const hostile = device({ id: 501, owner: 1, squad: 90 });
		sim.changeSiege({ gear: [device({ kind: "sling" }), hostile] });
		match.chooseSquads([60]);
		right({ type: "squad", id: 90, x: 32, y: 45 });
		right(gearAt(501));
		expect(sim.commands).toEqual([
			{ kind: "useGear", a: 500, b: 90 },
			{ kind: "useGear", a: 500, b: 501 },
		]);
	});

	it("attacks hostile gear and takes over own gear", () => {
		const hostile = device({ id: 501, owner: 1, squad: 90 });
		const left = device({ id: 502, squad: null, crew: 0 });
		sim.changeSiege({ gear: [hostile, left] });
		match.chooseSquads([61]);
		right(gearAt(501));
		right(gearAt(502));
		expect(sim.commands).toEqual([
			{ kind: "attackGear", a: 61, b: 501 },
			{ kind: "takeGear", a: 61, b: 502 },
		]);
	});

	it("climbs a standing ladder", async () => {
		const ladder = device({
			kind: "ladder",
			squad: null,
			isStanding: true,
			goal: 202,
		});
		sim.changeSiege({ gear: [ladder] });
		match.chooseSquads([61]);
		right(gearAt(500));
		await answers();
		expect(sim.commands[0]).toMatchObject({
			kind: "move",
			a: 61,
			b: 32.5 * 1024,
			c: 40.5 * 1024,
		});
	});

	it("puts out fire", () => {
		sim.changeSiege({
			fires: [{ x: 36, y: 47, ticksLeft: 90, restTicks: 190, owner: 1 }],
		});
		match.chooseSquads([61]);
		right({ type: "ground", x: 36.4, y: 48.2 });
		expect(sim.commands).toEqual([
			{ kind: "douse", a: 61, b: tileOperand({ x: 36, y: 48 }) },
		]);
	});

	it("does the same with the arrow keys and Enter", () => {
		const left = device({ id: 502, squad: null, crew: 0 });
		sim.changeSiege({ gear: [left] });
		match.chooseSquads([61]);
		match.aim(1, 0);
		over(gearAt(502));
		match.act("confirm");
		expect(sim.commands).toEqual([{ kind: "takeGear", a: 61, b: 502 }]);
	});
});

describe("chosen gear", () => {
	const click = (id: number) => {
		over({ type: "gear", id, x: 34.5, y: 46.5 });
		match.select(0, 0, false);
	};

	it("chooses the squad that serves it", () => {
		sim.changeSiege({ gear: [device()] });
		click(500);
		expect(match.squads).toEqual([60]);
		const text = textOf(lower());
		expect(text).toContain("Ramme");
		expect(text).toContain("8 Mann bedienen");
		expect(text).toContain("480 von 600 Trefferpunkte");
		press(buttonIn(lower(), /^Verlassen/));
		expect(sim.commands).toEqual([{ kind: "takeGear", a: 60, b: 0 }]);
	});

	it("tells of a site, of the next shot and of the blows left", () => {
		const show = (part: Parameters<typeof device>[0]) => {
			sim.changeSiege({ gear: [device(part)] });
			match.chooseSquads([60]);
			return textOf(lower());
		};
		expect(show({ workLeft: 1800, crew: 10 })).toContain("Im Bau, noch 0:18");
		expect(show({ workLeft: 1800, isStung: true, crew: 0 })).toContain(
			"Bau ruht, Bienen",
		);
		expect(show({ goal: 202, crew: 3 })).toContain("Steht, 3 Mann");
		expect(show({ goal: 202, work: 80 })).toContain("Rammt die Mauer");
		expect(show({ goal: 202, work: 80 })).toContain("noch 12 Schläge");
		expect(show({ kind: "sling", goal: 202, work: 80 })).toContain(
			"Nächster Schuss in 0:12",
		);
		expect(show({ burnTicks: 140 })).toContain("Brennt noch 0:14");
	});

	it("asks for a new goal when the old one has fallen", () => {
		sim.changeSiege({ gear: [device({ goal: 202 })] });
		match.chooseSquads([60]);
		expect(textOf(lower())).toContain("auf dem Weg zum Ziel");
		sim.changeWalls({ pieces: row({ owner: 1 }).slice(0, 2) });
		expect(textOf(lower())).toContain("Schick sie an Tor oder Mauer.");
		expect(textOf(lower())).not.toContain("auf dem Weg zum Ziel");
	});

	it("tells what to do while it is being built", () => {
		sim.changeSiege({ gear: [device({ workLeft: 1800, crew: 10 })] });
		match.chooseSquads([60]);
		const text = textOf(lower());
		expect(text).toContain("Lass sie hier, bis das Gerät steht.");
		expect(text).not.toContain("Rechtsklick auf ein eigenes Gebäude");
	});

	it("puts out burning gear with a button", () => {
		sim.changeSiege({ gear: [device({ burnTicks: 140 })] });
		match.chooseSquads([60]);
		press(buttonIn(lower(), /^Löschen/));
		expect(sim.commands).toEqual([
			{ kind: "douse", a: 60, b: tileOperand({ x: 34, y: 46 }) },
		]);
	});

	it("chooses gear that nobody serves on its own", () => {
		sim.changeSiege({
			gear: [device({ squad: null, crew: 0, decaysInTicks: 420 })],
		});
		click(500);
		expect(match.state).toBe("Z4");
		expect(world.selection.gear).toBe(500);
		sim.changeSiege({ gear: [] });
		expect(match.state).toBe("Z0");
	});
});

describe("defence", () => {
	it("switches stones on and off on the own wall", () => {
		const isOnWall = match.isOnWall.bind(match);
		match.isOnWall = (id) => id === 61 || isOnWall(id);
		match.chooseSquads([61]);
		match.act("rotatePreview");
		press(tile("Steine"));
		sim.changeSiege({ stoneSquads: new Set([61]) });
		expect(tile("Steine").attributes["aria-pressed"]).toBe("true");
		press(tile("Steine"));
		expect(sim.commands).toEqual([
			{ kind: "dropStones", a: 61, b: 1 },
			{ kind: "dropStones", a: 61, b: 0 },
		]);
	});

	it("douses the nearest fire from the panel", () => {
		match.chooseSquads([61]);
		match.act("rotatePreview");
		expect(isBlocked(tile("Löschen"))).toBe(true);
		sim.changeSiege({
			fires: [
				{ x: 60, y: 47, ticksLeft: 90, restTicks: 190, owner: 1 },
				{ x: 36, y: 47, ticksLeft: 90, restTicks: 190, owner: null },
			],
		});
		press(tile("Löschen"));
		expect(sim.commands).toEqual([
			{ kind: "douse", a: 61, b: tileOperand({ x: 36, y: 47 }) },
		]);
	});

	it("douses what is its own first, and never its own pitch among the foe", () => {
		match.chooseSquads([61]);
		match.act("rotatePreview");
		const under = { ticksLeft: 90, restTicks: 190 };
		const thrown = { x: 33, y: 47, owner: 0, ...under };
		sim.changeSiege({ fires: [thrown] });
		expect(isBlocked(tile("Löschen"))).toBe(true);
		sim.changeSiege({
			fires: [thrown, { x: 35, y: 48, owner: 1, ...under }],
			gear: [device({ x: 40.5, y: 50.5, burnTicks: 100 })],
		});
		press(tile("Löschen"));
		expect(sim.commands).toEqual([
			{ kind: "douse", a: 61, b: tileOperand({ x: 40, y: 50 }) },
		]);
	});

	it("warns before pitch sets the own gate or palisade on fire", async () => {
		sim.changeWalls({
			pieces: [
				piece({ id: 210, part: "gate", x: 32, y: 46 }),
				piece({ id: 211, part: "palisade", x: 40, y: 46 }),
				piece({ id: 212, part: "wall", x: 36, y: 46 }),
			],
		});
		match.chooseSquads([61]);
		match.act("rotatePreview");
		press(tile("Pech"));
		const words = async (x: number, y: number) => {
			match.hover(x * 10 + 5, y * 10 + 5);
			await answers();
			return textOf(lower());
		};
		const [gate, palisade] = ["Dein Tor fängt Feuer.", "Deine Palisade fängt"];
		// The four tiles beside the jar burn as well.
		expect(await words(32, 45)).toContain(gate);
		expect(await words(32, 46)).toContain(gate);
		expect(await words(33, 45)).not.toContain(gate);
		expect(await words(39, 46)).toContain(palisade);
		expect(await words(36, 46)).not.toContain("fängt");
		match.hover(325, 455);
		match.act("rotatePreview");
		await answers();
		expect(textOf(lower())).not.toContain("fängt");
	});

	it("tells whether a ram strikes the gate or the wall", () => {
		const ram = device({ id: 700, owner: 1, squad: 90, goal: 210 });
		const strikes = (part: "gate" | "wall") => {
			sim.changeWalls({ pieces: [piece({ id: 210, part })] });
			sim.changeSiege({ gear: [ram] });
			const at = { owner: 0, x: 32, y: 46, a: 700 };
			const events = [{ kind: "ramAtWall" as const, ...at }];
			sim.send(warSnapshot([sappers], {}, { tick: 5, events }));
			return match.news.current(0)?.text;
		};
		expect(strikes("gate")).toBe("Eine Ramme schlägt gegen dein Tor.");
		expect(strikes("wall")).toBe("Eine Ramme schlägt gegen deine Mauer.");
	});

	it("tells how a ladder is pushed over", () => {
		match.isOnWall = (id) => id === 61;
		const men = [1, 2].map((id) => ({ id, x: 32.5, y: 40.5, squad: 61 }));
		const { figures, figureCount } = snapshotOf(1, men);
		const above = squad({ id: 61, kind: "spearman", x: 33, y: 40.5 });
		sim.send(warSnapshot([above], {}, { tick: 1, figures, figureCount }));
		sim.changeWalls({ pieces: row(), menOnTop: new Set([1, 2]) });
		sim.changeSiege({
			gear: [
				device({
					owner: 1,
					kind: "ladder",
					squad: null,
					isStanding: true,
					goal: 202,
					x: 32.5,
					y: 41.5,
					push: 160,
					pushLimit: 400,
					climbers: 2,
				}),
			],
		});
		match.chooseSquads([61]);
		expect(textOf(lower())).toContain("Stößt die Leiter um, noch 0:12");
		expect(textOf(lower())).toContain("2 Feinde darauf");
	});
});

describe("a postern", () => {
	beforeEach(() => {
		sim.changeWalls({ pieces: row() });
		match.act("openBuild");
	});

	it("is set into the wall like a gate", async () => {
		match.chooseWallPart("postern");
		await answers();
		expect(sim.siegePlans.at(-1)).toMatchObject({ kind: "buildPostern" });
		match.act("confirm");
		await answers();
		expect(sim.commands[0]).toMatchObject({ kind: "buildPostern" });
	});
});
