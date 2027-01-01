/** Outwall, hoardings, outwork and keep in the interface. Boards: `DeskWard` to `DeskFort`. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	ADVANCES,
	type Advance,
	type AnyLine,
	type Bastions,
	type GameEvent,
	type LinePlan,
	type Reason,
	type Ring,
	type SquadState,
	type Tile,
	tileOperand,
	type WallPiece,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { wallPanel } from "../../src/ui/parts/wall-panel";
import { BUILT_ADVANCES } from "../../src/ui/research";
import { textOf, type VNode } from "../../src/ui/vdom";
import { canCarry, wallRefund } from "../../src/ui/walls";
import type { OutworkPreview } from "../../src/world/view";
import {
	bastions,
	garrison,
	outwallRules,
	outwork,
} from "../support/bastion-state";
import { campaign, closed, ring } from "../support/campaign-state";
import { buttonIn, having, isBlocked, press } from "../support/match-pages";
import { researchDefinitions, researchState } from "../support/research-state";
import {
	FakeSiegeSim,
	SiegeWorld,
	siegeDefinitions,
} from "../support/siege-fakes";
import { castles, createMap, goods, squad } from "../support/state";
import { tradeSnapshot } from "../support/trade-state";
import { piece, row, wallsOf } from "../support/wall-fakes";
import { warSquad } from "../support/war-state";
import { FakeWaySim } from "../support/way-fakes";

const ALL = ["outwall", "hoardings", "keep", "outwork"] as const;
const men = (part: Partial<SquadState> = {}): SquadState =>
	squad({ id: 60, kind: "spearman", x: 50.5, y: 40.5, ...part });

class BastionSim extends FakeSiegeSim {
	readonly laid: AnyLine[] = [];
	override async planLine(line: AnyLine, from: Tile, to: Tile) {
		this.laid.push(line);
		if (line !== "outwall") return super.planLine(line as "wall", from, to);
		const plan: LinePlan = await FakeWaySim.prototype.planLine.call(
			this,
			"way",
			from,
			to,
		);
		return plan;
	}
}
class BastionWorld extends SiegeWorld {
	outwork: OutworkPreview | null = null;
	setOutwork(preview: OutworkPreview | null) {
		this.outwork = preview;
	}
}

let sim: BastionSim;
let world: BastionWorld;
let match: Match;

interface Shown {
	known?: readonly Advance[];
	squads?: SquadState[];
	bastions?: Partial<Bastions>;
	wood?: number;
	stone?: number;
	fleeing?: number[];
	events?: GameEvent[];
	castleHp?: number;
	ring?: Ring;
}
function show(part: Shown = {}) {
	const { known = ALL, squads = [men()], wood = 300, stone = 300 } = part;
	sim.send({
		...tradeSnapshot(
			{ stock: { wood, stone } },
			{
				buildings: castles.map((one) => ({
					...one,
					hp: one.owner === 0 ? (part.castleHp ?? one.hp) : one.hp,
				})),
				events: part.events ?? [],
			},
		),
		squads,
		war: {
			arrows: new Int32Array(),
			arrowCount: 0,
			squads: new Map(
				squads.map(({ id }) => [
					id,
					warSquad({ flees: part.fleeing?.includes(id) ?? false }),
				]),
			),
		},
		research: researchState({ known }),
		bastions: bastions(part.bastions),
		campaign: campaign({ own: part.ring ?? ring() }),
	});
}
const stand = (pieces: WallPiece[]) =>
	sim.changeWalls({ ...wallsOf({ pieces }), outwall: outwallRules });

beforeEach(() => {
	sim = new BastionSim();
	sim.walls = wallsOf({ outwall: outwallRules });
	world = new BastionWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions: { ...researchDefinitions, ...siegeDefinitions },
		guide: false,
		builtAdvances: ADVANCES,
		now: () => 0,
	});
	show();
});

const plain = (node: VNode | null) =>
	node ? textOf(node).replaceAll("\u00a0", " ") : "";
const settle = () => new Promise((done) => setTimeout(done));
const squadSide = () => squadPanel(match, match.selectedSquads);
const told = () => match.news.current(0)?.text ?? "";
const ordered = (kind: string) =>
	sim.commands.filter((command) => command.kind === kind);
const choose = (id: number) => {
	world.under = { type: "wall", id, x: 30, y: 40 };
	match.select(0, 0, false);
};
const wallSide = (): VNode => {
	const panel = match.selectedWall && wallPanel(match, match.selectedWall);
	if (!panel) throw new Error("no wall is chosen");
	return panel;
};
const castleSide = (): VNode => {
	const castle = match.ownBuildings.find(({ kind }) => kind === "castle");
	const panel = castle && buildingPanel(match, castle);
	if (!panel) throw new Error("no castle");
	return panel;
};

it("can be studied now", () => {
	for (const id of ALL) expect(BUILT_ADVANCES).toContain(id);
});

describe("an outwall", () => {
	it("stands in the build bar once it is known", () => {
		match.act("openBuild");
		match.category = "defence";
		expect(plain(buildBand(match))).toContain("Zwinger");
		show({ known: [] });
		expect(plain(buildBand(match))).not.toContain("Zwinger");
	});

	it("is laid like a wall, with an order of its own", async () => {
		match.act("openBuild");
		match.chooseLine("outwall");
		await settle();
		expect(sim.laid).toContain("outwall");
		match.act("confirm");
		await settle();
		expect(ordered("buildOutwall")).toHaveLength(1);
		expect(ordered("buildLine")).toEqual([]);
	});

	it("is shown with its own strength, and carries neither gate nor men", () => {
		const low = row({ isOutwall: true, hp: 450, stage: "damaged" });
		stand(low);
		choose(200);
		const text = plain(wallSide());
		expect(text).toContain("Zwinger");
		expect(text).toContain("450 von 900");
		expect(text).toContain("2,5 m hoch");
		expect(text).not.toContain("Hurden");
		const walls = wallsOf({ pieces: low, outwall: outwallRules });
		expect(canCarry(walls, low[2] as WallPiece, "gate")).toBe(false);
		expect(wallRefund(walls, low, bastions()).stone).toBe(35);
	});

	it("tells when it falls", () => {
		show({
			events: [{ kind: "wallLost", owner: 0, x: 30, y: 40, a: 5 }],
		});
		expect(told()).toContain("Dein Zwinger ist eingestürzt.");
	});
});

describe("hoardings", () => {
	const BUILD = /^Hurden bauen/;
	beforeEach(() => {
		stand(row());
		choose(202);
	});

	it("are ordered for the whole stretch at once", async () => {
		const side = wallSide();
		expect(plain(side)).toContain("50 Holz, 40 s");
		press(buttonIn(side, BUILD));
		await settle();
		expect(ordered("buildHoarding")).toEqual([
			{ kind: "buildHoarding", a: 202 },
		]);
	});

	it("say what is missing", () => {
		show({ wood: 12 });
		const button = buttonIn(wallSide(), BUILD);
		expect(isBlocked(button)).toBe(true);
		expect(plain(wallSide())).toContain("38 Holz");
		press(button);
		expect(ordered("buildHoarding")).toEqual([]);
	});

	it("are offered on stone walls only, and only when known", () => {
		show({ known: [] });
		expect(plain(wallSide())).not.toContain("Hurden");
		show();
		stand(row({ part: "palisade" }));
		expect(plain(wallSide())).not.toContain("Hurden");
	});

	it("show how far they are, and what they are good for", () => {
		const all = (readyTicks: number, burnTicks = 0) => ({
			hoardings: new Map(
				row().map(({ id }) => [id, { readyTicks, burnTicks }] as const),
			),
		});
		show({ bastions: all(120) });
		expect(plain(wallSide())).toContain("Hurden im Bau");
		expect(plain(wallSide())).toContain("0:12");
		show({ bastions: all(0) });
		const text = plain(wallSide());
		expect(text).toContain("Hurden stehen");
		expect(text).toContain("5 von 5 Stück");
		expect(text).toContain("Trägt Hurden");
		expect(text).toContain("Am Mauerfuß hilft kein Schirm.");
		show({ bastions: all(0, 40) });
		expect(plain(wallSide())).toContain("Die Hurden brennen.");
	});

	it("bring half their wood back, or all of it while they are built", () => {
		const walls = wallsOf({ pieces: row() });
		const hung = (readyTicks: number) =>
			bastions({
				hoardings: new Map([[200, { readyTicks, burnTicks: 0 }]]),
			});
		expect(wallRefund(walls, row(), hung(0)).wood).toBe(5);
		expect(wallRefund(walls, row(), hung(9)).wood).toBe(10);
	});

	it("tell when they burn", () => {
		const event = { owner: 0, x: 30, y: 40, a: 1 };
		show({ events: [{ kind: "wallBurns", ...event }] });
		expect(told()).toBe("Deine Hurden brennen.");
	});
});

describe("an outwork", () => {
	const BUILD = /^Vorwerk bauen/;
	const block = (part: Partial<WallPiece> = {}) =>
		[0, 1, 2, 3].map((i) =>
			piece({
				id: 300 + i,
				line: 7,
				x: 30 + (i % 2),
				y: 40 + (i >> 1),
				...part,
			}),
		);
	const open = async () => {
		press(buttonIn(squadSide(), BUILD));
		await settle();
	};
	beforeEach(() => match.chooseSquads([60]));

	it("is offered to squads on foot with its price", () => {
		expect(plain(squadSide())).toContain("Vorwerk bauen");
		expect(plain(squadSide())).toContain("25 s");
		show({ squads: [men({ kind: "mountedKnight" })] });
		expect(plain(squadSide())).not.toContain("Vorwerk");
		show({ stone: 20 });
		expect(isBlocked(buttonIn(squadSide(), BUILD))).toBe(true);
		expect(plain(squadSide())).toContain("100 Stein");
		show({ bastions: { outworks: [outwork()] } });
		expect(plain(squadSide())).toContain("Davon gibt es nur eines.");
	});

	it("is placed with the mouse", async () => {
		await open();
		expect(plain(squadSide())).toContain("Fertig in 25 s, Platz für 16 Mann");
		match.hover(540, 430);
		await settle();
		expect(world.outwork).toMatchObject({ x: 53, y: 42, isAllowed: true });
		match.select(540, 430, false);
		await settle();
		const b = tileOperand({ x: 53, y: 42 });
		expect(ordered("buildOutwork")).toEqual([
			{ kind: "buildOutwork", a: 60, b },
		]);
		expect(world.outwork).toBeNull();
	});

	it("is placed with keys and given up with Escape", async () => {
		await open();
		const { x = 0, y = 0 } = world.outwork ?? {};
		match.aim(2, -1);
		await settle();
		expect(world.outwork).toMatchObject({ x: x + 2, y: y - 1 });
		match.act("cancel");
		expect(world.outwork).toBeNull();
		await open();
		match.act("confirm");
		await settle();
		expect(ordered("buildOutwork")).toHaveLength(1);
	});

	it("keeps away from markets", async () => {
		sim.siegeAnswer = ({ kind }): Reason =>
			kind === "buildOutwork" ? "tooNearMarket" : "ok";
		await open();
		expect(world.outwork?.isAllowed).toBe(false);
		expect(plain(squadSide())).toContain("Zu nah an einem Markt.");
		match.act("confirm");
		await settle();
		expect(ordered("buildOutwork")).toEqual([]);
	});

	it("is shown under its name, with room for men and no gate", () => {
		stand(block());
		show({ bastions: { outworks: [outwork()] } });
		choose(300);
		const text = plain(wallSide());
		expect(text).toContain("Vorwerk");
		expect(text).toContain("16 Mann");
		expect(text).not.toContain("Mauer bauen");
	});

	it("says whether somebody builds it", () => {
		stand(block({ isUp: false, readyTick: 200 }));
		const state = (hasBuilders: boolean) => {
			show({
				bastions: { outworks: [outwork({ buildTicks: 200, hasBuilders })] },
			});
			choose(300);
			return plain(wallSide());
		};
		expect(state(true)).toContain("Der Trupp baut es.");
		expect(state(false)).toContain("Der Bau ruht.");
	});

	it("brings back half of what still stands of it", () => {
		const walls = wallsOf({ pieces: block() });
		const own = bastions({ outworks: [outwork()] });
		expect(wallRefund(walls, block(), own)).toEqual(
			goods({ wood: 15, stone: 60 }),
		);
		expect(wallRefund(walls, block().slice(1), own)).toEqual(
			goods({ wood: 11, stone: 45 }),
		);
		const begun = bastions({ outworks: [outwork({ buildTicks: 90 })] });
		expect(wallRefund(walls, block({ isUp: false }), begun)).toEqual(
			goods({ wood: 30, stone: 120 }),
		);
		// Somebody stands in the place of the last piece: only that one is paid back in full.
		const last = block().map((one, i) => ({ ...one, isUp: i < 3 }));
		expect(wallRefund(walls, last, begun)).toEqual(
			goods({ wood: 7 + 11, stone: 30 + 45 }),
		);
	});
});

describe("the keep", () => {
	const ENTER = /^In den Bergfried/;
	const LEAVE = /^Ausrücken/;
	beforeEach(async () => {
		match.chooseSquads([60]);
		await settle();
	});

	it("takes a squad that stands at the gate, and shows the castle", async () => {
		expect(plain(squadSide())).toContain("nahe am Burgtor");
		press(buttonIn(squadSide(), ENTER));
		await settle();
		expect(ordered("garrison")).toEqual([{ kind: "garrison", a: 60, b: 1 }]);
		expect(match.selectedBuilding?.kind).toBe("castle");
	});

	it.each([
		["notNearCastle", "Erst nah ans Burgtor"],
		["onlyOne", "Dort liegt schon eine Besatzung."],
		["tooFewMen", "Dafür braucht es 4 Mann."],
	] satisfies [Reason, string][])("says %s", async (reason, text) => {
		sim.siegeAnswer = () => reason;
		match.chooseSquads([]);
		match.chooseSquads([60]);
		await settle();
		const button = buttonIn(squadSide(), ENTER);
		expect(isBlocked(button)).toBe(true);
		expect(plain(squadSide())).toContain(text);
		press(button);
		await settle();
		expect(ordered("garrison")).toEqual([]);
	});

	it("is not for riders", () => {
		show({ squads: [men({ kind: "mountedKnight" })] });
		expect(plain(squadSide())).not.toContain("Bergfried");
	});

	it("shows its garrison at the castle and lets it out", async () => {
		show({ squads: [], bastions: { garrisons: [garrison()] } });
		const side = castleSide();
		expect(plain(side)).toContain("12 Spießknechte");
		expect(plain(side)).toContain("Besatzung im Bergfried");
		expect(plain(side)).toContain("Die Burg fällt erst mit dem letzten Mann");
		press(buttonIn(side, LEAVE));
		await settle();
		expect(ordered("garrison")).toEqual([{ kind: "garrison", a: 60, b: 0 }]);
	});

	it("gives the garrison a row of its own while the castle is surrounded", () => {
		const rows = () => having(castleSide(), "class", "ui-work-line");
		const garrisons = [garrison()];
		show({ squads: [], bastions: { garrisons } });
		expect(rows()).toHaveLength(0);
		show({ squads: [], bastions: { garrisons }, ring: closed() });
		const [first, second] = rows();
		expect(plain(first ?? null)).toContain("Burg eingeschlossen");
		expect(plain(first ?? null)).not.toContain("Besatzung");
		expect(plain(second ?? null)).toContain("Besatzung im Bergfried");
		expect(plain(second ?? null)).toContain("Ausrücken");
	});

	it("keeps them in while the castle lies broken", async () => {
		const answer = "notReady";
		show({
			squads: [],
			castleHp: 0,
			bastions: { garrisons: [garrison({ answer })] },
		});
		const button = buttonIn(castleSide(), LEAVE);
		expect(isBlocked(button)).toBe(true);
		expect(plain(castleSide())).toContain("Erst die Burg ausbessern");
		press(button);
		await settle();
		expect(ordered("garrison")).toEqual([]);
	});

	it("tells of a stand in the keep", () => {
		const event = { kind: "keepHolds", x: 30, y: 40, a: 0 } as const;
		show({ events: [{ ...event, owner: 0 }] });
		expect(told()).toBe("Die Besatzung hält den Bergfried.");
	});

	it("tells nothing of the garrison of the foe", () => {
		show({ bastions: { garrisons: [garrison({ owner: 1 })] } });
		expect(plain(castleSide())).not.toContain("Besatzung");
	});
});
