/** Masons, portcullis and moat in the panels and in the build bar. Boards: `DeskPortcullis`, `DeskMoat`. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	type Advance,
	type LaidLine,
	type LinePlan,
	type Strongholds,
	type Tile,
	tileOperand,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { dialog } from "../../src/ui/parts/dialogs";
import { stretchPanel } from "../../src/ui/parts/stretch-panel";
import { wallPanel } from "../../src/ui/parts/wall-panel";
import { BUILT_ADVANCES } from "../../src/ui/research";
import { textOf, type VNode } from "../../src/ui/vdom";
import { buttonIn, having, isBlocked, press } from "../support/match-pages";
import {
	researchDefinitions,
	researchSnapshot,
	researchState,
} from "../support/research-state";
import { createMap, goods } from "../support/state";
import { FakeWallSim, piece, row, WallWorld } from "../support/wall-fakes";
import { answers, FakeWaySim, stretch } from "../support/way-fakes";

const ALL = ["masonsLodge", "portcullis", "moat"] as const;
/** Moats cost four times what the ways of the fake cost; the price does not matter here. */
class MoatSim extends FakeWallSim {
	readonly laid: LaidLine[] = [];
	override async planLine(line: LaidLine, from: Tile, to: Tile) {
		this.laid.push(line);
		if (line !== "moat") return super.planLine(line, from, to);
		const plan: LinePlan = await FakeWaySim.prototype.planLine.call(
			this,
			"way",
			from,
			to,
		);
		return plan;
	}
}

let sim: MoatSim;
let world: WallWorld;
let match: Match;

const strongholds = (part: Partial<Strongholds> = {}): Strongholds => ({
	gateRestTicks: 200,
	moatPrice: goods({ wood: 4 }),
	gates: new Map(),
	damaged: new Map(),
	moats: [],
	...part,
});

function show(
	part: Partial<Strongholds> = {},
	known: readonly Advance[] = ALL,
	tick = 100,
) {
	sim.send({
		...researchSnapshot({}, { tick }),
		research: researchState({ known }),
		strongholds: strongholds(part),
	});
}

beforeEach(() => {
	sim = new MoatSim();
	world = new WallWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions: researchDefinitions,
		guide: false,
		now: () => 0,
	});
	show();
	sim.changeWalls({ pieces: row() });
});

const choose = (id: number): void => {
	world.under = { type: "wall", id, x: 30.5, y: 40.5 };
	match.select(0, 0, false);
};
const panel = (): VNode => {
	const wall = match.selectedWall;
	const shown = wall && wallPanel(match, wall);
	if (!shown) throw new Error("no panel");
	return shown;
};
const plain = (node: VNode) => textOf(node).replaceAll("\u00a0", " ");

it("masons and moat can be studied now", () => {
	expect(BUILT_ADVANCES).toContain("masonsLodge");
	expect(BUILT_ADVANCES).toContain("moat");
});

describe("the masons", () => {
	const told = (...reasons: ("ok" | "enemyNear" | "notEnoughGoods")[]) => {
		show({ damaged: new Map(reasons.map((reason, i) => [201 + i, reason])) });
		choose(200);
		return plain(panel());
	};

	it("tell whether they work on the chosen wall", () => {
		expect(told("ok")).toContain("Die Bauhütte bessert hier aus.");
		expect(told("enemyNear")).toContain(
			"Die Bauhütte ruht: Feinde sind zu nahe.",
		);
		expect(told("notEnoughGoods")).toContain(
			"Die Bauhütte ruht: Dein Vorrat ist zu knapp.",
		);
		expect(told()).not.toContain("Bauhütte");
	});

	it("work on the wall as long as one piece can be mended", () => {
		expect(told("enemyNear", "ok")).toContain("bessert hier aus");
	});

	it("say nothing about other walls", () => {
		show({ damaged: new Map([[900, "ok"]]) });
		choose(200);
		expect(plain(panel())).not.toContain("Bauhütte");
	});
});

describe("the portcullis", () => {
	const gateWith = (
		rest: number,
		answer: "ok" | "notReady" | "blocked" | "unknownTarget" | "truce",
		thrown = 0,
	) => {
		show({ gates: new Map([[202, { rest, answer, thrown }]]) });
		choose(202);
		return panel();
	};
	const drop = (node: VNode) => buttonIn(node, /^Fallgatter/);

	beforeEach(() => {
		const pieces = row();
		pieces[2] = piece({ id: 202, x: 32, part: "gate", mode: "open" });
		sim.changeWalls({ pieces });
	});

	it("falls at once and without a question", () => {
		const shown = gateWith(0, "ok");
		expect(plain(shown)).toContain("Schließt sofort");
		expect(isBlocked(drop(shown))).toBe(false);
		press(drop(shown));
		expect(sim.commands).toEqual([{ kind: "dropGate", a: 202 }]);
		expect(match.dialog).toBeNull();
	});

	it("tells why it does not fall and gives no order", () => {
		for (const [rest, answer, text] of [
			[120, "notReady", "Noch 12 Sekunden"],
			[1, "notReady", "Noch 1 Sekunde"],
			[115, "unknownTarget", "Noch 12 Sekunden"],
			[0, "blocked", "Darunter ist kein Platz"],
			[0, "unknownTarget", "Das Tor ist schon zu"],
			[0, "truce", "Bis zum Ende der Frist herrscht Friede."],
		] as const) {
			const shown = gateWith(rest, answer);
			const button = drop(shown);
			expect(plain(shown)).toContain(text);
			expect(String(button.attributes["aria-label"])).toContain(text);
			expect(isBlocked(button)).toBe(true);
			press(button);
			expect(match.news.current(0)?.text).toContain(text.replace(/\.$/, ""));
		}
		expect(sim.commands).toEqual([]);
	});

	it("tells who was thrown out", () => {
		expect(plain(gateWith(190, "unknownTarget", 3))).toContain(
			"3 Feinde standen darunter. Sie sind verletzt und wieder draußen.",
		);
		expect(plain(gateWith(190, "unknownTarget", 1))).toContain(
			"Ein Feind stand darunter. Er ist verletzt und wieder draußen.",
		);
		expect(plain(gateWith(190, "unknownTarget"))).not.toContain("darunter");
	});

	it("is only there for gates that have one", () => {
		show();
		choose(202);
		expect(plain(panel())).not.toContain("Fallgatter");
	});
});

describe("the moat", () => {
	const tile = () => having(buildBand(match), "data-kind", "moat")[0];
	const own = (part = {}) =>
		stretch({ id: 300, line: "moat", begunTick: 0, buildTicks: 100, ...part });

	it("stands behind the postern once it is known", () => {
		match.act("openBuild");
		match.category = "defence";
		const found = tile();
		expect(found && plain(found)).toContain("Wassergraben");
		expect(found && plain(found)).toContain("20");
		show({}, ["masonsLodge", "portcullis"]);
		expect(tile()).toBeUndefined();
	});

	it("is laid like a wall and ordered on its own", async () => {
		match.act("openBuild");
		match.chooseLine("moat");
		await answers();
		expect(sim.laid).toContain("moat");
		expect(world.line?.kind).toBe("moat");
		expect(plain(buildBand(match))).toContain("Dicht vor deiner Mauer.");
		const ends = match.line?.ends;
		if (!ends) throw new Error("no line");
		match.act("confirm");
		await answers();
		expect(sim.commands).toEqual([
			{
				kind: "buildMoat",
				a: tileOperand(ends[0]),
				b: tileOperand(ends[1]),
			},
		]);
	});

	it("says where it does not belong", async () => {
		sim.spotAt = () => "blocked";
		sim.refusal = "needsOwnWall";
		match.act("openBuild");
		match.chooseLine("moat");
		await answers();
		expect(match.previewBlock).toBe("Nur dicht vor deiner Mauer.");
		match.act("confirm");
		await answers();
		expect(sim.commands).toEqual([]);
	});

	it("is chosen on the ground and filled up for half of its wood", () => {
		show({ moats: [own()] }, ALL, 100);
		world.under = { type: "ground", x: 31.5, y: 40.5 };
		match.select(0, 0, false);
		const chosen = match.selectedStretch;
		if (!chosen) throw new Error("nothing chosen");
		expect(world.selection.stretch).toBe(300);
		const shown = plain(stretchPanel(match, chosen));
		expect(shown).toContain("Leitern und Rammen kommen nicht hinüber");
		expect(shown).toContain("20 m lang");
		match.act("askDemolish");
		const asked = dialog(match, undefined as never);
		expect(asked && plain(asked)).toContain("Wassergraben abreißen?");
		expect(asked && plain(asked)).toContain("Du erhältst 10 Holz zurück.");
		match.demolish();
		expect(sim.commands).toEqual([{ kind: "demolish", a: 300 }]);
	});

	it("tells how long it takes and is left when it is gone", () => {
		show({ moats: [own({ begunTick: 60 })] });
		world.under = { type: "ground", x: 31.5, y: 40.5 };
		match.select(0, 0, false);
		const chosen = match.selectedStretch;
		expect(chosen && plain(stretchPanel(match, chosen))).toContain(
			"Im Bau, noch 0:06",
		);
		show();
		expect(match.state).toBe("Z0");
	});

	it("of the other house can be looked at, not chosen", () => {
		show({ moats: [own({ owner: 1 })] });
		world.under = { type: "ground", x: 31.5, y: 40.5 };
		match.select(0, 0, false);
		expect(match.selectedStretch).toBeUndefined();
		match.explainAt(0, 0, true);
		expect(match.explanation?.title).toBe("Wassergraben");
	});
});
