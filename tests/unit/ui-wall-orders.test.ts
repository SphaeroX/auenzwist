/** Orders to walls with the keyboard, and what the band of gate and tower tells. */
import { beforeEach, describe, expect, it } from "vitest";
import { tileOperand } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { textOf } from "../../src/ui/vdom";
import { buttonIn, every, having, isBlocked } from "../support/match-pages";
import {
	building,
	createMap,
	goods,
	player,
	snapshot,
	squad,
} from "../support/state";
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
	sim.changeWalls({ pieces: row() });
});

describe("the keyboard with a chosen squad", () => {
	const house = { id: 9, kind: "woodcutter", x: 30, y: 40 } as const;
	const choose = (kind: "archer" | "sapper", hp = 100) => {
		const whole = building({ ...house, hp, maxHp: 100 });
		sim.send(
			warSnapshot([squad({ id: 60, kind })], {}, { buildings: [whole] }),
		);
		match.chooseSquads([60]);
	};
	const enter = (type: "wall" | "building", id: number) => {
		match.aim(1, 0);
		world.under = { type, id, x: 30.5, y: 40.5 };
		match.act("confirm");
	};

	it("sends it onto the own wall", async () => {
		choose("archer");
		enter("wall", 200);
		await answers();
		expect(sim.commands[0]).toMatchObject({ kind: "move", a: 60 });
		expect(match.state).toBe("Z5");
	});

	it("lets sappers mend the wall", () => {
		sim.changeWalls({ pieces: row({ hp: 1200, stage: "damaged" }) });
		choose("sapper");
		enter("wall", 201);
		expect(sim.commands).toEqual([{ kind: "mendWall", a: 60, b: 201 }]);
	});

	it("lets sappers mend a building, but chooses a sound one", () => {
		choose("sapper", 40);
		enter("building", 9);
		expect(sim.commands).toEqual([{ kind: "attackBuilding", a: 60, b: 9 }]);
		choose("sapper");
		enter("building", 9);
		expect(sim.commands).toHaveLength(1);
		expect(match.state).toBe("Z4");
	});

	it("chooses a damaged building if no sapper is there to mend it", () => {
		choose("archer", 40);
		enter("building", 9);
		expect(sim.commands).toEqual([]);
		expect(match.state).toBe("Z4");
	});

	it("chooses the wall again after Esc", () => {
		choose("archer");
		match.act("cancel");
		enter("wall", 200);
		expect(sim.commands).toEqual([]);
		expect(match.selectedWall?.id).toBe(200);
	});
});

describe("the hint of a squad", () => {
	const hint = (kind: "archer" | "mountedKnight" | "sapper") => {
		sim.send(warSnapshot([squad({ id: 60, kind })]));
		match.chooseSquads([60]);
		return textOf(squadPanel(match, match.selectedSquads));
	};
	const CLIMB = "Rechtsklick auf deine Mauer: hinaufsteigen.";

	it("tells of climbing while an own wall of stone stands", () => {
		expect(hint("archer")).toContain(CLIMB);
		expect(hint("mountedKnight")).not.toContain(CLIMB);
	});

	it.each([
		["palisades", { part: "palisade" }],
		["sites", { isUp: false }],
		["walls of the opponent", { owner: 1 }],
	] as const)("keeps quiet about %s", (_name, part) => {
		sim.changeWalls({ pieces: row(part) });
		expect(hint("archer")).not.toContain(CLIMB);
	});
});

describe("the band of gate and tower", () => {
	const at = (x: number, y: number) => [x * 10 + 5, y * 10 + 5] as const;
	const band = () => buildBand(match);
	const status = () => {
		const [line] = having(band(), "role", "status");
		const sign = line && every(line).find(({ tag }) => tag === "img");
		return [
			line && textOf(line),
			String(sign?.attributes.src).replace(/^.*\/|\.svg$/g, ""),
		];
	};
	const choose = async (part: "gate" | "tower") => {
		match.chooseWallPart(part);
		await answers();
	};
	/** Steps down to the right from (30, 40), then five pieces to the east. */
	const slanting = () => {
		const steps = [
			...[30, 40, 31, 40, 31, 41, 32, 41, 32, 42, 33, 42, 34, 42, 35, 42],
			...[36, 42, 37, 42],
		];
		return Array.from({ length: steps.length / 2 }, (_, i) =>
			piece({ id: 200 + i, x: steps[2 * i], y: steps[2 * i + 1] }),
		);
	};

	beforeEach(() => {
		const rich = player({ goods: goods({ wood: 200, stone: 400 }) });
		sim.send(snapshot({ players: [rich, player()] }));
		match.act("openBuild");
	});

	it("says that a gate does not fit into a slanting piece", async () => {
		sim.changeWalls({ pieces: slanting() });
		sim.partAnswer = (_part, { x }) => (x < 33 ? "needsStraightWall" : "ok");
		await choose("gate");
		match.hover(...at(31, 41));
		await answers();
		expect(status()).toEqual([
			"Ein Tor passt nur in ein Stück, das nicht schräg läuft.",
			"error",
		]);
	});

	it("keeps the general reason for a right angle", async () => {
		sim.changeWalls({
			pieces: [...row(), piece({ id: 210, x: 34, y: 41 })],
		});
		sim.partAnswer = () => "needsStraightWall";
		await choose("gate");
		match.hover(...at(34, 40));
		await answers();
		expect(status()[0]).toBe("Ein Tor braucht ein gerades Stück Mauer.");
	});

	it("begins at the nearest piece that fits", async () => {
		sim.changeWalls({ pieces: slanting() });
		world.camera = () => ({ x: 31.5, y: 41.5, angle: 0, zoom: 1 });
		await choose("gate");
		expect(world.wall).toMatchObject({ x: 33, y: 42 });
		match.act("cancel");
		// A tower stands on every finished piece of stone, a site carries none.
		sim.changeWalls({
			pieces: slanting().map((one) => ({ ...one, isUp: one.x !== 31 })),
		});
		await choose("tower");
		expect(world.wall).toMatchObject({ x: 32, y: 41 });
	});

	it("begins at the nearest piece if none fits, to tell why", async () => {
		sim.changeWalls({ pieces: row({ isUp: false }) });
		sim.partAnswer = () => "notFinished";
		world.camera = () => ({ x: 32.5, y: 40.5, angle: 0, zoom: 1 });
		await choose("gate");
		expect(world.wall).toMatchObject({ x: 32, y: 40 });
		expect(status()[0]).toBe("Dieses Stück ist noch im Bau.");
	});

	it.each([
		["gate", "Das Tor ist im Bau.", "Das Tor steht."],
		["tower", "Der Turm ist im Bau.", "Der Turm steht."],
	] as const)("tells of the %s that was just set", async (part, built, up) => {
		await choose(part);
		match.hover(...at(32, 40));
		await answers();
		sim.partAnswer = (_part, { x }) => (x === 32 ? "gateStandsHere" : "ok");
		match.act("confirm");
		await answers();
		const change = (one: Parameters<typeof piece>[0]) => {
			const pieces = row();
			pieces[2] = piece({ id: 202, x: 32, ...one });
			sim.changeWalls({ pieces });
		};
		change({ becomes: part });
		await answers();
		expect(status()).toEqual([built, "success"]);
		expect(world.wall).toBeNull();
		expect(isBlocked(buttonIn(band(), /bauen/))).toBe(true);
		// A second Enter does not build again.
		match.act("confirm");
		await answers();
		expect(sim.commands).toHaveLength(1);
		change({ part });
		await answers();
		expect(status()).toEqual([up, "success"]);
		// The next piece brings the preview back.
		match.hover(...at(33, 40));
		await answers();
		expect(world.wall).toMatchObject({ x: 33, y: 40 });
		match.act("confirm");
		await answers();
		expect(sim.commands.at(-1)?.a).toBe(tileOperand({ x: 33, y: 40 }));
	});

	it("tells of a refused order instead", async () => {
		await choose("gate");
		sim.answer = () => "notEnoughGoods";
		match.act("confirm");
		await answers();
		expect(status()[0]).not.toContain("im Bau");
	});

	it("names the goods of the price", async () => {
		await choose("gate");
		const [price] = every(band()).filter(({ attributes }) =>
			String(attributes.class).includes("azs-game-preis"),
		);
		const spans = price?.children.flatMap((child) =>
			typeof child !== "string" && child.tag === "span" ? textOf(child) : [],
		);
		expect(spans).toEqual(["15 Holz", "40 Stein"]);
	});

	it("tells how many men a gate carries, only for the wall of stone", () => {
		const tile = having(band(), "data-kind", "gate")[0];
		const label = String(tile?.attributes["aria-label"]);
		expect(label).toContain("In der Steinmauer stehen oben 4 Mann");
		expect(label).not.toContain("Platz für einen Trupp");
		match.explainWall("wall", 0, 0);
		expect(match.explanation?.text).toContain("6 m weiter");
		match.closeExplanation();
		match.explainWall("gate", 0, 0);
		expect(match.explanation?.text).toContain("oben 4 Mann");
	});
});
