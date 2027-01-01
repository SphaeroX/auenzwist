/** Camp, master armourer and encirclement in the interface. Board: `DeskCamp`. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	ADVANCES,
	type Advance,
	type Campaign,
	type Command,
	type GameEvent,
	type Reason,
	type SquadState,
	type StandingBuilding,
	tileOperand,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { marketPanel } from "../../src/ui/parts/market-panel";
import { squadPanel } from "../../src/ui/parts/squad-panel";
import { BUILT_ADVANCES } from "../../src/ui/research";
import { goodsView } from "../../src/ui/trade";
import { textOf, type VNode } from "../../src/ui/vdom";
import { campaign, closed, ring } from "../support/campaign-state";
import { buttonIn, isBlocked, press } from "../support/match-pages";
import { researchDefinitions, researchState } from "../support/research-state";
import {
	device,
	FakeSiegeSim,
	SiegeWorld,
	siegeDefinitions,
	siegeOf,
} from "../support/siege-fakes";
import { building, castles, createMap, squad } from "../support/state";
import { site, tradeSnapshot } from "../support/trade-state";
import { warSquad } from "../support/war-state";

const CAMP = 90;
const ALL = ["fieldCamp", "masterArmourer", "encirclement"] as const;
const men = (part: Partial<SquadState> = {}): SquadState =>
	squad({ id: 60, kind: "spearman", x: 50.5, y: 40.5, ...part });
const camp = (part: Partial<StandingBuilding> = {}): StandingBuilding => ({
	...building({ id: CAMP, x: 52, y: 40, hp: 400, maxHp: 400 }),
	kind: "camp",
	workers: 0,
	maxWorkers: 0,
	...part,
});

let sim: FakeSiegeSim;
let world: SiegeWorld;
let match: Match;

interface Shown {
	known?: readonly Advance[];
	squads?: SquadState[];
	buildings?: StandingBuilding[];
	campaign?: Partial<Campaign>;
	wood?: number;
	fleeing?: number[];
	events?: GameEvent[];
}
function show(part: Shown = {}) {
	const { known = ALL, squads = [men()], buildings = [], wood = 200 } = part;
	sim.send({
		...tradeSnapshot(
			{
				stock: { wood, cloth: 30 },
				sites: new Map([[40, site({ cargo: "cloth" })]]),
			},
			{ buildings: [...castles, ...buildings], events: part.events ?? [] },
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
		campaign: campaign(part.campaign),
	});
}

beforeEach(() => {
	sim = new FakeSiegeSim();
	world = new SiegeWorld();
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
	match.chooseSquads([60]);
});

const plain = (node: VNode | null) =>
	node ? textOf(node).replaceAll("\u00a0", " ") : "";
const squadSide = () => squadPanel(match, match.selectedSquads);
const settle = () => new Promise((done) => setTimeout(done));
const PITCH = /^Lager aufschlagen/;
const open = async () => {
	press(buttonIn(squadSide(), PITCH));
	await settle();
};
const planned = () => sim.siegePlans.filter(({ kind }) => kind === "buildCamp");
const ordered = () => sim.commands.filter(({ kind }) => kind === "buildCamp");
const placeOf = (command?: Command) => command?.b;
const told = () => match.news.current(0)?.text ?? "";

it("can be studied now", () => {
	for (const id of ALL) expect(BUILT_ADVANCES).toContain(id);
});

describe("pitching a camp", () => {
	it("is offered with its price to squads on foot that know how", () => {
		expect(plain(squadSide())).toContain("Lager aufschlagen");
		expect(plain(squadSide())).toContain("40");
		expect(plain(squadSide())).toContain("20 s");
		show({ known: [] });
		expect(plain(squadSide())).not.toContain("Lager aufschlagen");
		show({ squads: [men({ kind: "mountedKnight" })] });
		expect(plain(squadSide())).not.toContain("Lager aufschlagen");
	});

	it("says why it cannot be done", () => {
		const reasonFor = (part: Shown) => {
			show(part);
			const button = buttonIn(squadSide(), PITCH);
			expect(isBlocked(button)).toBe(true);
			press(button);
			expect(match.camp?.aim).toBeNull();
			return plain(squadSide());
		};
		expect(reasonFor({ wood: 12 })).toContain("28 Holz");
		expect(
			reasonFor({
				buildings: [camp()],
				campaign: { camp: { id: CAMP, wounded: 0, isShelter: true } },
			}),
		).toContain("Davon gibt es nur eines.");
		expect(reasonFor({ fleeing: [60] })).toContain("flieht");
	});

	it("begins beside the squad, where the ground is free", async () => {
		sim.siegeAnswer = ({ b }) => (b === planned()[0]?.b ? "blocked" : "ok");
		await open();
		expect(match.state).toBe("Z2");
		expect(planned().length).toBe(2);
		expect(world.preview).toMatchObject({ building: "camp", allowed: true });
		expect(placeOf(planned()[1])).toBe(
			tileOperand({ x: world.preview?.x ?? 0, y: world.preview?.y ?? 0 }),
		);
		expect(plain(squadSide())).toContain("Freier Grund, genug Abstand.");
	});

	it("follows the mouse and is built with a click", async () => {
		await open();
		match.hover(540, 430);
		await settle();
		// The middle of the tents lies below the pointer.
		expect(world.preview).toMatchObject({ x: 53, y: 42 });
		match.select(540, 430, false);
		await settle();
		const b = tileOperand({ x: 53, y: 42 });
		expect(ordered()).toEqual([{ kind: "buildCamp", a: 60, b }]);
		expect(match.camp?.aim).toBeNull();
		expect(world.preview).toBeNull();
		expect(match.squads).toEqual([60]);
	});

	it("is moved by the arrow keys, built with Enter and given up with Escape", async () => {
		await open();
		const { x = 0, y = 0 } = world.preview ?? {};
		match.aim(2, -1);
		await settle();
		expect(world.preview).toMatchObject({ x: x + 2, y: y - 1 });
		match.act("cancel");
		expect(match.camp?.aim).toBeNull();
		expect(match.squads).toEqual([60]);
		await open();
		match.act("confirm");
		await settle();
		expect(ordered()).toHaveLength(1);
	});

	it.each([
		["tooNearFoe", "Zu nah an der feindlichen Burg."],
		["enemyNear", "Feinde sind zu nahe."],
		["tooFarAway", "Zu weit weg."],
	] satisfies [Reason, string][])(
		"refuses a place with %s",
		async (reason, text) => {
			sim.siegeAnswer = () => reason;
			await open();
			expect(world.preview?.allowed).toBe(false);
			expect(plain(squadSide())).toContain(text);
			match.act("confirm");
			await settle();
			expect(ordered()).toEqual([]);
			expect(told()).toBe(text);
		},
	);

	it("is built by the nearest of several squads on foot", async () => {
		show({
			squads: [
				men(),
				men({ id: 61, x: 70.5 }),
				men({ id: 62, kind: "mountedKnight", x: 71 }),
			],
		});
		match.chooseSquads([60, 61, 62]);
		await open();
		match.hover(720, 410);
		await settle();
		expect(planned().at(-1)?.a).toBe(61);
	});

	it("ends when the squad falls or something else is chosen", async () => {
		await open();
		show({ squads: [men({ id: 61 })] });
		expect(match.camp?.aim).toBeNull();
		expect(world.preview).toBeNull();
		match.chooseSquads([61]);
		await open();
		match.chooseSquads([]);
		expect(match.camp?.aim).toBeNull();
		expect(world.preview).toBeNull();
	});

	it("keeps the preview through new states", async () => {
		await open();
		show();
		await settle();
		expect(world.preview).toMatchObject({ building: "camp" });
	});

	it("has no place in the build bar", () => {
		match.act("openBuild");
		expect(plain(buildBand(match))).not.toContain("Feldlager");
	});
});

describe("a chosen camp", () => {
	const shown = (
		part: Partial<NonNullable<Campaign["camp"]>> = {},
		tents: Partial<StandingBuilding> = {},
	) => {
		const state = { id: CAMP, wounded: 0, isShelter: true, ...part };
		show({ buildings: [camp(tents)], campaign: { camp: state } });
		world.under = { type: "building", id: CAMP, x: 53, y: 41 };
		match.chooseSquads([]);
		match.select(0, 0, false);
		const chosen = match.selectedBuilding;
		return plain(chosen ? buildingPanel(match, chosen) : null);
	};

	it("tells its state, who recovers and what it is for", () => {
		const text = shown({ wounded: 3 });
		expect(text).toContain("Feldlager");
		expect(text).toContain("Zuflucht für deine Trupps");
		expect(text).toContain("Unversehrt");
		expect(text).toContain("400 von 400 Trefferpunkte");
		expect(text).toContain("3 Verwundete");
		expect(text).toContain("erholen sich hier");
		expect(text).toContain(
			"Rückzug (X) führt hierher, wenn das Lager näher ist als die Burg.",
		);
		expect(text).toContain("Abreißen");
		expect(text).not.toContain("Vorrang");
	});

	it("counts a single one and none", () => {
		expect(shown({ wounded: 1 })).toContain("1 Verwundeter");
		expect(shown({ wounded: 1 })).toContain("erholt sich hier");
		expect(shown()).toContain("Keine Verwundeten");
	});

	it("warns while enemies stand before it", () => {
		const text = shown({ isShelter: false });
		expect(text).toContain("Feinde stehen vor dem Lager.");
		expect(text).not.toContain("führt hierher");
	});

	it("is pitched by its squad alone", () => {
		const text = shown({ isShelter: false }, { progress: 0.5 });
		expect(text).toContain("Im Bau, 50 % fertig");
		expect(text).toContain("Der Trupp schlägt es auf.");
		expect(text).not.toContain("Feinde stehen");
		expect(text).not.toContain("Verwundete");
	});

	it("can be torn down after a question", () => {
		shown();
		match.act("askDemolish");
		expect(match.dialog).toEqual({ type: "demolish", id: CAMP });
	});
});

describe("a squad on the run", () => {
	const shelter = {
		buildings: [camp()],
		campaign: { camp: { id: CAMP, wounded: 0, isShelter: true } },
		fleeing: [60],
	};
	it("gathers in the camp as at the castle", () => {
		show(shelter);
		expect(plain(squadSide())).toContain("Sammelt sich im Lager.");
	});
	it("hears that both places will do", () => {
		show({ ...shelter, squads: [men({ x: 90.5 })] });
		expect(plain(squadSide())).toContain("an der Burg oder im Lager");
	});
	it("finds no shelter in a threatened camp", () => {
		const state = { id: CAMP, wounded: 0, isShelter: false };
		show({ ...shelter, campaign: { camp: state } });
		expect(plain(squadSide())).not.toContain("im Lager");
	});
});

describe("the master armourer", () => {
	const ram = device({ squad: 60, workLeft: 1800, crew: 12 });
	beforeEach(() => {
		show({
			squads: [men({ kind: "sapper" })],
			campaign: { hands: new Map([[500, 24]]) },
		});
		sim.changeSiege(siegeOf({ gear: [ram] }));
	});
	it("counts every hand at a site", () => {
		const text = plain(squadSide());
		expect(text).toContain("24 Mann");
		// 1800 steps of work for 24 men are seven and a half seconds.
		expect(text).toContain("0:08");
	});
	it("counts the crew alone while nobody knows how", () => {
		show({ known: [], squads: [men({ kind: "sapper" })] });
		expect(plain(squadSide())).toContain("12 Mann");
	});
});

describe("encirclement", () => {
	const panelOf = (one: StandingBuilding) => {
		world.under = { type: "building", id: one.id, x: 0, y: 0 };
		match.chooseSquads([]);
		match.select(0, 0, false);
		const chosen = match.selectedBuilding;
		return plain(chosen ? buildingPanel(match, chosen) : null);
	};
	const castle = castles[0] as StandingBuilding;

	it("shows at the own castle which sides the enemy holds", () => {
		expect(panelOf(castle)).not.toContain("Feinde");
		show({ campaign: { own: ring(["north", "east", "west"]) } });
		expect(panelOf(castle)).toContain("Feinde im Norden, Osten und Westen");
		show({ campaign: { own: closed() } });
		expect(panelOf(castle)).toContain("Burg eingeschlossen");
		expect(panelOf(castle)).toContain("Keine Waren kommen mehr hinein.");
	});

	it("explains why workplaces stand still", () => {
		const quarry = building({
			id: 30,
			kind: "quarry",
			stall: "storageFull",
			workers: 2,
			maxWorkers: 2,
		});
		show({ buildings: [quarry] });
		expect(panelOf(quarry)).toContain("Lager voll");
		show({ buildings: [quarry], campaign: { own: closed() } });
		expect(panelOf(quarry)).toContain("Steht still: Burg eingeschlossen");
		expect(panelOf(quarry)).not.toContain("Lager voll");
	});

	it("does not advise another store in the overview of wares", () => {
		const weaver = building({
			id: 31,
			kind: "weaver",
			stall: "storageFull",
			workers: 2,
			maxWorkers: 2,
		});
		show({ buildings: [weaver] });
		expect(goodsView(match.snapshot)?.sentence).toContain("Lager");
		show({ buildings: [weaver], campaign: { own: closed() } });
		expect(goodsView(match.snapshot)?.sentence).toContain("eingeschlossen");
	});

	it("blocks buying at the market, not selling", () => {
		const market = building({ id: 36, kind: "market" });
		show({ buildings: [market], campaign: { own: closed() } });
		const panel = marketPanel(match);
		expect(panel && isBlocked(buttonIn(panel, /kaufen/))).toBe(true);
		expect(plain(panel)).toContain("Eingeschlossen");
	});

	it("holds the raft back, unless the town knows how to escort it", () => {
		const landing = building({
			id: 40,
			kind: "landing",
			workers: 1,
			maxWorkers: 1,
		});
		const both = { buildings: [landing], campaign: { own: closed() } };
		show(both);
		expect(panelOf(landing)).toContain("Die Burg ist eingeschlossen.");
		show({ ...both, known: ["escortRight"] });
		expect(panelOf(landing)).not.toContain("eingeschlossen");
	});

	it("tells besiegers before the castle which sides are open", () => {
		const foe = castles[1] as StandingBuilding;
		const near = men({ x: foe.x + 2, y: foe.y - 8 });
		const state = ring(["north", "south"]);
		show({ squads: [near], campaign: { foe: state } });
		match.chooseSquads([60]);
		expect(plain(squadSide())).toContain(
			"Zur Einschließung fehlen noch Osten und Westen.",
		);
		show({ squads: [near], campaign: { foe: closed() } });
		expect(plain(squadSide())).toContain("Die Burg ist eingeschlossen.");
		show({ squads: [near], known: [], campaign: { foe: ring() } });
		expect(plain(squadSide())).not.toContain("Einschließung");
		show({ campaign: { foe: state } });
		expect(plain(squadSide())).not.toContain("Einschließung");
	});

	it.each([
		["encirclementBegins", 0, "Sturmhut hat deine Burg eingeschlossen."],
		["encirclementEnds", 0, "Der Weg zu deiner Burg ist wieder frei."],
		["encirclementBegins", 1, "Du hast die Burg von Sturmhut eingeschlossen."],
		[
			"encirclementEnds",
			1,
			"Die Burg von Sturmhut ist nicht mehr eingeschlossen.",
		],
	] as const)("tells of %s for player %i", (kind, owner, text) => {
		show({ events: [{ kind, owner, x: 10, y: 10, a: 0 }] });
		expect(told()).toBe(text);
	});
});
