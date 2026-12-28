/** Drawing palisade and wall, setting gate and tower. Boards: `DeskWall*`. */
import { beforeEach, describe, expect, it } from "vitest";
import { tileOperand } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { textOf, type VNode } from "../../src/ui/vdom";
import { buttonIn, every, having, isBlocked } from "../support/match-pages";
import {
	createMap,
	definitions,
	goods,
	player,
	snapshot,
} from "../support/state";
import { FakeWallSim, piece, row, WallWorld } from "../support/wall-fakes";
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
		definitions,
		guide: false,
		now: () => 0,
	});
	const rich = player({ goods: goods({ wood: 200, stone: 400 }) });
	sim.send(snapshot({ players: [rich, player()] }));
	match.act("openBuild");
});

const band = () => buildBand(match);
const tileOf = (kind: string): VNode => {
	const [tile] = having(band(), "data-kind", kind);
	if (!tile) throw new Error(`no tile ${kind}`);
	return tile;
};
const status = () => {
	const [line] = having(band(), "role", "status");
	const sign = line && every(line).find(({ tag }) => tag === "img");
	return [
		line && textOf(line),
		String(sign?.attributes.src).replace(/^.*\/|\.svg$/g, ""),
	];
};
const at = (x: number, y: number) => [x * 10 + 5, y * 10 + 5] as const;

describe("tiles", () => {
	it("open the defence with palisade, wall, gate and tower", () => {
		match.category = "defence";
		const list = every(band()).find(({ tag }) => tag === "ul");
		const shown = (list?.children ?? []).flatMap((item) =>
			typeof item === "string" || item.attributes.hidden
				? []
				: every(item).flatMap(
						({ attributes }) => attributes["data-kind"] ?? [],
					),
		);
		expect(shown).toEqual([
			...["palisade", "wall", "gate", "wallTower", "barracks", "tower"],
		]);
	});

	it("tell prices by the piece of 20 m, and both of the gate", () => {
		expect(textOf(tileOf("wall"))).toContain("140");
		expect(textOf(tileOf("palisade"))).toContain("je 20 m");
		expect(textOf(tileOf("gate"))).toContain("ab 12");
		expect(tileOf("gate").attributes["aria-label"]).toContain(
			"Tor, kostet 12 Holz in der Palisade, 15 Holz und 40 Stein in der Mauer",
		);
		expect(textOf(tileOf("wallTower"))).toContain("Mauerturm");
	});

	it("say what is missing", () => {
		const poor = player({ goods: goods({ wood: 30, stone: 6 }) });
		sim.send(snapshot({ players: [poor, player()] }));
		expect(isBlocked(tileOf("wall"))).toBe(true);
		match.chooseLine("wall");
		expect(match.state).toBe("Z1");
		expect(match.news.current(0)?.text).toBe("Es fehlen 22 Stein");
	});
});

describe("drawing a wall", () => {
	const lay = async (line: "palisade" | "wall") => {
		match.chooseLine(line);
		await answers();
	};

	it("shows length and price and builds the kind that was chosen", async () => {
		await lay("wall");
		expect(match.state).toBe("Z3");
		expect(textOf(band())).toContain("20 m, 140 Stein");
		expect(status()).toEqual(["Freie Strecke.", "success"]);
		expect(world.line?.kind).toBe("wall");
		const ends = match.line?.ends ?? [];
		match.act("confirm");
		await answers();
		expect(sim.commands.at(-1)).toEqual({
			kind: "buildLine",
			a: 2,
			b: tileOperand(ends[0] ?? { x: 0, y: 0 }),
			c: tileOperand(ends[1] ?? { x: 0, y: 0 }),
		});
	});

	it("changes to the other kind with its tile, and ends with its own", async () => {
		await lay("wall");
		await lay("palisade");
		expect(match.line?.line).toBe("palisade");
		expect(textOf(band())).toContain("20 m, 20 Holz");
		match.chooseLine("palisade");
		expect(match.state).toBe("Z1");
	});

	it("names what is in the way", async () => {
		await lay("palisade");
		sim.spotAt = () => "blocked";
		sim.refusal = "notOnWater";
		match.select(...at(26, 40), false);
		await answers();
		expect(status()).toEqual(["Hier braucht es ein Wassertor.", "error"]);
	});

	it("warns before it locks somebody in and builds all the same", async () => {
		sim.locksIn = true;
		await lay("wall");
		expect(status()).toEqual([
			"Von hier führt kein Weg hinaus. Setz ein Tor.",
			"warning",
		]);
		expect(world.line?.isWarned).toBe(true);
		expect(world.line?.isAllowed).toBe(true);
		expect(isBlocked(buttonIn(band(), /^Mauer bauen/))).toBe(false);
	});
});

describe("setting gate and tower", () => {
	beforeEach(() => {
		sim.changeWalls({ pieces: row() });
	});
	const choose = async (part: "gate" | "tower") => {
		match.chooseWallPart(part);
		await answers();
	};

	it("snaps to the nearest piece and sets with a click", async () => {
		await choose("gate");
		expect(match.state).toBe("Z2");
		match.hover(...at(32, 43));
		await answers();
		expect(world.wall).toMatchObject({ part: "gate", x: 32, y: 40 });
		expect(status()).toEqual(["Gerades Stück, das Tor passt.", "success"]);
		expect(textOf(band())).toContain("Tor bauen");
		expect(textOf(band())).not.toContain("Drehen");
		match.select(...at(32, 40), false);
		await answers();
		expect(sim.commands.at(-1)).toEqual({
			kind: "buildGate",
			a: tileOperand({ x: 32, y: 40 }),
		});
		// The tile stays chosen for the next one.
		expect(match.state).toBe("Z2");
	});

	it("goes from piece to piece with the arrows", async () => {
		await choose("gate");
		match.hover(...at(31, 40));
		match.aim(1, 0);
		expect(world.wall).toMatchObject({ x: 32, y: 40 });
		match.aim(0, 1);
		expect(world.wall).toMatchObject({ x: 32, y: 40 });
	});

	it("takes name and price of the wall below", async () => {
		sim.changeWalls({ pieces: row({ part: "palisade" }) });
		await choose("gate");
		match.hover(...at(32, 40));
		await answers();
		expect(textOf(band())).toContain("Palisadentor");
		expect(world.wall?.part).toBe("palisadeGate");
	});

	it("tells why a place does not fit", async () => {
		sim.partAnswer = (_part, { x }) => (x === 30 ? "needsStraightWall" : "ok");
		await choose("gate");
		match.hover(...at(30, 40));
		await answers();
		expect(status()).toEqual([
			"Ein Tor braucht ein gerades Stück Mauer.",
			"error",
		]);
		match.act("confirm");
		await answers();
		expect(sim.commands).toEqual([]);
	});

	it("praises a corner for a tower", async () => {
		sim.changeWalls({
			pieces: [...row(), piece({ id: 210, x: 34, y: 41 })],
		});
		await choose("tower");
		match.hover(...at(34, 40));
		await answers();
		expect(status()).toEqual(["Auf der Ecke der Mauer.", "success"]);
		match.act("confirm");
		await answers();
		expect(sim.commands.at(-1)?.kind).toBe("buildTower");
	});

	it("says what is needed while no wall stands", () => {
		sim.changeWalls({ pieces: [] });
		match.chooseWallPart("tower");
		expect(match.state).toBe("Z1");
		expect(match.news.current(0)?.text).toBe(
			"Setz den Turm auf eine Steinmauer.",
		);
	});

	it("goes back to the tiles with Esc", async () => {
		await choose("gate");
		match.act("cancel");
		expect(match.state).toBe("Z1");
		expect(world.wall).toBeNull();
	});
});
