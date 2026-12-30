/** Laying a line with two grips, and a stretch that is already there. */
import { beforeEach, describe, expect, it } from "vitest";
import { tileOperand } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { dialog } from "../../src/ui/parts/dialogs";
import { stretchPanel } from "../../src/ui/parts/stretch-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import {
	building,
	castles,
	createMap,
	definitions,
	goods,
	player,
	snapshot,
} from "../support/state";
import { answers, FakeWaySim, stretch, WayWorld } from "../support/way-fakes";

let sim: FakeWaySim;
let world: WayWorld;
let match: Match;

beforeEach(() => {
	sim = new FakeWaySim();
	world = new WayWorld();
	const now = () => 0;
	const map = createMap();
	match = new Match({ sim, world, map, definitions, guide: false, now });
	sim.send(snapshot());
	match.act("openBuild");
});

const lay = async () => {
	match.chooseLine("way");
	await answers();
};
const ends = () => world.line?.ends.map(({ x, y }) => [x, y]);
const activeEnd = () => world.line?.ends.findIndex(({ isActive }) => isActive);
/** Middle of a tile on the screen of the fake world. */
const at = (x: number, y: number) => [x * 10 + 5, y * 10 + 5] as const;
const every = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(every)];
const buttons = (node: VNode) =>
	every(node).filter(({ tag }) => tag === "button");
const buttonOf = (node: VNode, text: string) =>
	buttons(node).find((button) => textOf(button).startsWith(text));

describe("choosing the tile", () => {
	it("lays 20 m at once on free ground, the right end active", async () => {
		// The camera looks at the castle, where nothing can be laid.
		sim.spotAt = ({ x, y }) =>
			x >= 10 && x < 16 && y >= 60 && y < 66 ? "blocked" : "new";
		await lay();
		expect(match.state).toBe("Z3");
		const plan = match.line?.plan;
		expect(plan?.tiles).toHaveLength(5);
		expect(plan?.reason).toBe("ok");
		expect(activeEnd()).toBe(1);
		expect(world.line?.isAllowed).toBe(true);
	});

	it("does not begin where a building hides the ground from view", async () => {
		// The upper half of the picture shows a wall.
		world.pick = (x, y) =>
			y < 700
				? { type: "building", id: 1, x: x / 10, y: y / 10 }
				: { type: "ground", x: x / 10, y: y / 10 };
		await lay();
		for (const { y } of match.line?.ends ?? []) expect(y).toBeGreaterThan(69);
	});

	it("ends again when the tile is pressed once more", async () => {
		await lay();
		match.chooseLine("way");
		expect(match.state).toBe("Z1");
		expect(world.line).toBeNull();
	});

	it("says what is missing without any wood", () => {
		sim.send(snapshot({ players: [player({ goods: goods() }), player()] }));
		match.chooseLine("way");
		expect(match.state).toBe("Z1");
		expect(match.news.current(0)?.text).toBe("Es fehlt 1 Holz");
	});
});

describe("moving the ends", () => {
	beforeEach(async () => {
		await lay();
		match.select(...at(30, 40), false);
		match.act("rotatePreview");
		match.select(...at(26, 40), false);
		match.act("rotatePreview");
		await answers();
	});

	it("sets the active end with a click and never builds", () => {
		expect(ends()).toEqual([
			[26, 40],
			[30, 40],
		]);
		expect(sim.commands).toEqual([]);
	});

	it("goes tile by tile with the arrows and switches with R", async () => {
		match.aim(1, 0);
		await answers();
		expect(ends()?.[1]).toEqual([31, 40]);
		match.act("rotatePreview");
		expect(activeEnd()).toBe(0);
		match.aim(0, -1);
		expect(ends()?.[0]).toEqual([26, 39]);
	});

	it("makes the resting grip active with a click on it", () => {
		// It sits at the outer edge of the last tile.
		match.select(26 * 10, 40 * 10 + 5, false);
		expect(activeEnd()).toBe(0);
		expect(ends()?.[0]).toEqual([26, 40]);
	});

	it("drags a grip without a jump and shows how it is held", () => {
		expect(match.grab(31 * 10 + 8, 40 * 10 + 5)).toBe(true);
		expect(world.line?.ends[1].look).toBe("held");
		match.carry(31 * 10 + 8 + 30, 40 * 10 + 5);
		expect(ends()?.[1]).toEqual([33, 40]);
		match.letGo();
		expect(world.line?.ends[1].look).not.toBe("held");
		expect(match.grab(700, 700)).toBe(false);
	});

	it("shows grips under the pointer, and the focus only with keys", () => {
		match.useKeys(false);
		match.hover(31 * 10, 40 * 10 + 5);
		expect(world.line?.ends.map(({ look }) => look)).toEqual(["rest", "hover"]);
		match.hover(500, 100);
		expect(world.line?.ends[1].look).toBe("rest");
		match.useKeys(true);
		expect(world.line?.ends.map(({ look }) => look)).toEqual(["rest", "focus"]);
	});

	it("draws no frame and orders nothing beside the grips", () => {
		match.frame({ x0: 0, y0: 0, x1: 90, y1: 90 }, false);
		expect(match.marquee).toBeNull();
		match.order(100, 100);
		expect(world.orders).toEqual([]);
	});
});

describe("the band", () => {
	const band = () => buildBand(match);

	it("counts length and price along", async () => {
		await lay();
		expect(textOf(band())).toContain("20 m, 5 Holz");
		expect(textOf(band())).toContain("Freie Strecke");
		match.aim(1, 0);
		await answers();
		expect(textOf(band())).toContain("24 m, 6 Holz");
		expect(buttonOf(band(), "Weg bauen")?.attributes["aria-disabled"]).toBe(
			null,
		);
	});

	it("tells what lies there already", async () => {
		await lay();
		const [from] = match.line?.ends ?? [];
		sim.spotAt = ({ x }) => (x < (from?.x ?? 0) + 3 ? "paved" : "new");
		match.aim(1, 0);
		await answers();
		expect(textOf(band())).toContain("12 m liegen schon und kosten nichts.");
	});

	const REASONS = [
		["crosses a building", 20, 20, "Der Weg kreuzt ein Gebäude."],
		["rock", 10, 36, "Hier liegt Fels im Weg."],
		["ore", 22, 78, "Hier liegt Erz im Weg."],
	] as const;
	it.each(REASONS)("names the reason: %s", async (_, x, y, text) => {
		sim.send(snapshot({ buildings: [...castles, building({ x: 20, y: 20 })] }));
		await lay();
		sim.spotAt = (tile) => (tile.x === x && tile.y === y ? "blocked" : "new");
		match.select(...at(x, y), false);
		await answers();
		expect(match.previewBlock).toBe(text);
		expect(world.line?.isAllowed).toBe(false);
		expect(buttonOf(band(), "Weg bauen")?.attributes["aria-disabled"]).toBe(
			"true",
		);
		match.act("confirm");
		expect(sim.commands).toEqual([]);
		expect(match.news.current(0)?.text).toBe(text);
	});

	it("names water, missing goods and a way that is there", async () => {
		await lay();
		sim.wood = 2;
		sim.send(
			snapshot({ players: [player({ goods: goods({ wood: 2 }) }), player()] }),
		);
		match.aim(1, 0);
		await answers();
		expect(match.previewBlock).toBe("Es fehlen 4 Holz");
		sim.spotAt = () => "paved";
		match.aim(1, 0);
		await answers();
		expect(match.previewBlock).toBe("Hier liegt schon ein Weg.");
		sim.spotAt = () => "blocked";
		sim.refusal = "notOnWater";
		match.aim(1, 0);
		await answers();
		expect(match.previewBlock).toBe(
			"Über Wasser führt der Weg nur an Brücke und Furt.",
		);
	});
});

describe("building", () => {
	it("sends the line and joins the next piece in the same direction", async () => {
		await lay();
		match.select(...at(40, 50), false);
		match.act("rotatePreview");
		match.select(...at(36, 50), false);
		match.act("rotatePreview");
		await answers();
		match.act("confirm");
		await answers();
		expect(sim.commands).toEqual([
			{
				kind: "buildLine",
				a: 0,
				b: tileOperand({ x: 36, y: 50 }),
				c: tileOperand({ x: 40, y: 50 }),
			},
		]);
		expect(match.state).toBe("Z3");
		expect(ends()).toEqual([
			[41, 50],
			[45, 50],
		]);
		expect(activeEnd()).toBe(1);
		expect(match.line?.pieces).toBe(1);
		match.act("cancel");
		expect(match.state).toBe("Z1");
		expect(world.line).toBeNull();
		expect(sim.commands).toHaveLength(1);
	});

	it("never builds twice with one plan", async () => {
		await lay();
		match.act("confirm");
		match.act("confirm");
		await answers();
		expect(sim.commands).toHaveLength(1);
	});

	// A test in the browser found it: the band still showed 20 m, and 24 m were built.
	it("offers the button only with length and price of the line as it lies", async () => {
		const state = () =>
			buttonOf(buildBand(match), "Weg bauen")?.attributes["aria-disabled"];
		await lay();
		expect(state()).toBe(null);
		match.aim(1, 0);
		expect(state()).toBe("true");
		await answers();
		expect(state()).toBe(null);
		expect(textOf(buildBand(match))).toContain("24 m, 6 Holz");
		match.act("confirm");
		await answers();
		expect(state()).toBe(null);
	});

	// The page draws itself every 50 ms only. Whoever clicked and read at once saw the line before.
	it("asks for a new picture at once and shows no number of the line before", async () => {
		await lay();
		const seen: VNode[] = [];
		match.onLineMoved = () => seen.push(buildBand(match));
		const steps = [
			() => match.aim(1, 0),
			() => match.select(...at(40, 50), false),
			() => match.carry(...at(60, 50)),
		];
		for (const [i, step] of steps.entries()) {
			if (i === 2) {
				const grip = world.line?.ends[1];
				match.grab((grip?.x ?? 0) * 10 + 5, (grip?.y ?? 0) * 10 + 5);
			}
			const before = textOf(buildBand(match));
			expect(before).toMatch(/\d+ m, \d+ Holz/);
			step();
			expect(seen).toHaveLength(i + 1);
			const band = seen.at(-1) as VNode;
			expect(buttonOf(band, "Weg bauen")?.attributes["aria-disabled"]).toBe(
				"true",
			);
			expect(textOf(band)).not.toMatch(/\d+ m, \d+ Holz/);
			await answers();
		}
		// Nothing moved, nothing to draw.
		match.aim(0, 0);
		expect(seen).toHaveLength(3);
	});

	it("judges a hasty order by the line as it lies, not by the one before", async () => {
		await lay();
		const end = match.line?.ends[1];
		sim.spotAt = ({ x }) => (x === (end?.x ?? 0) + 1 ? "blocked" : "new");
		match.aim(1, 0);
		match.act("confirm");
		await answers();
		expect(sim.commands).toEqual([]);
		expect(match.news.current(0)?.text).toBe(match.previewBlock);
		match.aim(-1, 0);
		match.act("confirm");
		match.act("confirm");
		await answers();
		expect(sim.commands).toHaveLength(1);
	});

	it("stays inside the land at its edge", async () => {
		await lay();
		match.select(...at(95, 50), false);
		match.act("rotatePreview");
		match.select(...at(92, 50), false);
		match.act("rotatePreview");
		await answers();
		match.act("confirm");
		await answers();
		for (const { x } of match.line?.ends ?? []) expect(x).toBeLessThan(96);
	});
});

describe("a stretch that lies there", () => {
	beforeEach(() => {
		match.act("closeBuild");
		sim.change({ stretches: [stretch(), stretch({ id: 71, owner: 1 })] });
		sim.send(snapshot({ tick: 60 }));
	});
	const choose = () => match.select(...at(32, 40), false);

	it("is chosen with a click and shows its length", () => {
		choose();
		expect(match.state).toBe("Z4");
		expect(world.selection.stretch).toBe(70);
		const panel = stretchPanel(match, stretch());
		expect(textOf(panel)).toContain("20 m lang");
		expect(textOf(panel)).toContain("Hier geht es schneller voran");
		const priority = buttonOf(panel, "Vorrang");
		expect(priority?.attributes["aria-disabled"]).toBe("true");
		match.act("togglePriority");
		expect(match.news.current(0)?.text).toBe("Hier arbeitet niemand.");
		match.act("cancel");
		expect(match.state).toBe("Z0");
	});

	it("is marked under the pointer, like a building", () => {
		match.hover(...at(32, 40));
		expect(world.hovered).toEqual({ type: "stretch", id: 70 });
		world.under = { type: "building", id: 1, x: 12, y: 62 };
		match.hover(...at(12, 62));
		expect(world.hovered).toEqual({ type: "building", id: 1 });
		match.leaveWorld();
		expect(world.hovered).toBeNull();
	});

	it("is torn down only after a question that names what comes back", () => {
		choose();
		match.act("askDemolish");
		const question = dialog(match);
		if (!question) throw new Error("no question");
		expect(textOf(question)).toContain("Weg abreißen?");
		expect(textOf(question)).toContain("erhältst 2 Holz zurück.");
		expect(buttonOf(question, "Weg behalten")).toBeDefined();
		match.demolish();
		expect(sim.commands).toEqual([{ kind: "demolish", a: 70 }]);
		expect(match.state).toBe("Z0");
	});

	it("gives everything back while it is being built", () => {
		sim.send(snapshot({ tick: 20 }));
		choose();
		expect(textOf(stretchPanel(match, stretch()))).toContain(
			"Im Bau, noch 0:03",
		);
		match.act("askDemolish");
		const question = dialog(match);
		expect(question && textOf(question)).toContain("erhältst 5 Holz zurück.");
	});

	it("lets go of a stretch that is gone, with its question", () => {
		choose();
		match.act("askDemolish");
		sim.change({ stretches: [] });
		expect(match.dialog).toBeNull();
		expect(match.state).toBe("Z0");
	});

	it("explains every way that helps, also the trodden ones", () => {
		sim.change({ trails: [[{ x: 50, y: 60 }]] });
		match.explainAt(...at(50, 60), true);
		expect(match.explanation?.text).toBe("Hier geht es schneller voran");
		match.explainAt(...at(51, 60), true);
		expect(match.explanation).toBeNull();
	});
});
