/** Toll, carts, hired men and market day in the interface. Boards: `DeskStaple`, `DeskCart`, `DeskHire`. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	ADVANCES,
	type Advance,
	ALL_TROOPS,
	type CartRoute,
	type Commerce,
	type SquadState,
	WARES,
	type Ware,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { marketPanel } from "../../src/ui/parts/market-panel";
import { BUILT_ADVANCES } from "../../src/ui/research";
import { textOf } from "../../src/ui/vdom";
import { commerce } from "../support/commerce-state";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, having, isBlocked, press } from "../support/match-pages";
import { researchDefinitions, researchState } from "../support/research-state";
import { building, castles, createMap, goods, squad } from "../support/state";
import { site, tradeSnapshot } from "../support/trade-state";

const [MARKET, LANDING, BARRACKS] = [36, 40, 44];
const house = (id: number, kind: "market" | "landing" | "barracks") =>
	building({
		id,
		kind,
		workers: kind === "landing" ? 1 : 0,
		maxWorkers: kind === "landing" ? 1 : 0,
		output: 0,
	});
const market = house(MARKET, "market");
const landing = house(LANDING, "landing");
const barracks = house(BARRACKS, "barracks");
const wareId = (ware: Ware) => WARES.indexOf(ware);

let sim: FakeSim;
let match: Match;

interface Shown {
	known?: readonly Advance[];
	stock?: Partial<Record<Ware, number>>;
	commerce?: Parameters<typeof commerce>[0];
	squads?: SquadState[];
}
const show = (part: Shown = {}) => {
	const { known = ["tollRight", "escortRight", "hiredTroops", "marketDay"] } =
		part;
	const snapshot = tradeSnapshot(
		{
			...(part.stock && { stock: part.stock }),
			sites: new Map([[LANDING, site({})]]),
		},
		{ buildings: [...castles, market, landing, barracks] },
	);
	sim.send({
		...snapshot,
		...(part.squads && { squads: part.squads }),
		research: researchState({ known }),
		commerce: commerce(part.commerce),
	});
};
const orders = () => sim.commands;
const told = () => match.news.current(0)?.text ?? "";

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: researchDefinitions,
		guide: false,
		builtAdvances: ADVANCES,
		now: () => 0,
	});
	show();
});

it("can be studied now, toll not yet", () => {
	for (const id of ["escortRight", "hiredTroops", "marketDay"] as const) {
		expect(BUILT_ADVANCES).toContain(id);
	}
	// `research-trade.spec.ts` still expects it to be missing.
	expect(BUILT_ADVANCES).not.toContain("tollRight");
});

describe("toll", () => {
	const text = () => textOf(buildingPanel(match, landing));
	const toll = (part: Partial<Commerce["toll"]>) =>
		show({ commerce: { toll: { landing: LANDING, ...part } } });

	it("names what a merchant pays or why none does", () => {
		toll({});
		expect(text()).toContain("Zoll: 8 Münzen");
		expect(text()).toContain("je Kaufmann");
		toll({ stop: "noWorkers" });
		expect(text()).toContain("Kein Zoll");
		expect(text()).toContain("niemand am Steg");
		toll({ stop: "enemyNear" });
		expect(text()).toContain("Feinde sind zu nahe");
		toll({ stop: "noWay" });
		expect(text()).toContain("kein Weg führt vorbei");
		toll({ landing: 99 });
		expect(text()).toContain("Kein Zoll");
		expect(text()).toContain("nur an einem Steg");
	});

	it("is not spoken of before it is known", () => {
		show({ known: [] });
		expect(text()).not.toContain("Zoll");
	});
});

describe("the carts of a market", () => {
	const panel = () => buildingPanel(match, market);
	const route = (part: Partial<CartRoute>): Shown["commerce"] => ({
		routes: [
			[
				MARKET,
				{ ware: "cloth", reserve: 0, ticksLeft: 0, hasWay: true, ...part },
			],
		],
	});

	it("take a ware, leave it and keep a rest at home", () => {
		expect(textOf(panel())).toContain("Karren: keine");
		expect(textOf(panel())).toContain("Kein KarrenWähle eine Ware");
		press(buttonIn(panel(), "Tuch"));
		const cart = { kind: "cart", a: MARKET };
		expect(orders().at(-1)).toEqual({ ...cart, b: wareId("cloth"), c: 0 });
		show({ commerce: route({ reserve: 10 }) });
		expect(buttonIn(panel(), "Tuch").attributes["aria-pressed"]).toBe("true");
		press(buttonIn(panel(), "10 mehr behalten"));
		expect(orders().at(-1)).toEqual({ ...cart, b: wareId("cloth"), c: 20 });
		press(buttonIn(panel(), "Eisen"));
		expect(orders().at(-1)).toEqual({ ...cart, b: wareId("iron"), c: 10 });
		press(buttonIn(panel(), "Tuch"));
		expect(orders().at(-1)).toEqual({ ...cart, b: -1, c: 0 });
	});

	it("tell when they leave and what they bring", () => {
		show({
			stock: { cloth: 20 },
			commerce: route({ reserve: 10, ticksLeft: 350 }),
		});
		expect(textOf(panel())).toContain("10 Tuchfährt in 0:35");
		expect(textOf(panel())).toContain("+88 Münzen");
		expect(textOf(panel())).toContain("60 s nach Abfahrt");
		show({ stock: { cloth: 90 }, commerce: route({}) });
		expect(textOf(panel())).toContain("20 Tuchfährt gleich ab");
	});

	it("say why none leaves", () => {
		show({ stock: { cloth: 4 }, commerce: route({}) });
		expect(textOf(panel())).toContain("Karren wartetfährt ab 10");
		show({ stock: { cloth: 10 }, commerce: route({ reserve: 10 }) });
		expect(textOf(panel())).toContain("Karren wartetnichts über dem Rest");
		show({ stock: { cloth: 90 }, commerce: route({ hasWay: false }) });
		expect(textOf(panel())).toContain("Karren wartetkein Weg über Land");
		expect(textOf(panel())).not.toContain("Münzen60 s");
	});

	it("are told of while one is under way", () => {
		const wagon = {
			id: 9,
			owner: 0,
			isCart: true,
			ware: "cloth",
			amount: 10,
			x: 9,
			y: 9,
			heading: 0,
		} as const;
		show({
			stock: { cloth: 90 },
			commerce: { ...route({ ticksLeft: 800 }), wagons: [wagon] },
		});
		expect(textOf(panel())).toContain("Karren unterwegsnächster in 1:20");
		show({
			stock: { cloth: 90 },
			commerce: { ...route({ ticksLeft: 500 }), wagons: [wagon] },
		});
		expect(textOf(panel())).toContain("20 Tuchfährt in 0:50");
	});

	it("make room for the window of the market", () => {
		match.openMarket();
		expect(textOf(panel())).not.toContain("Karren");
		expect(textOf(panel())).not.toContain("Markttag");
		show({ known: [] });
		match.act("cancel");
		expect(textOf(panel())).not.toContain("Karren");
		expect(textOf(panel())).not.toContain("Markttag");
	});
});

describe("the day of the market", () => {
	const button = (name = "Markttag ausrufen") =>
		buttonIn(buildingPanel(match, market), new RegExp(`^${name}`));
	const day = (part: Partial<Commerce["day"]>, stock?: Shown["stock"]) =>
		show({ commerce: { day: part }, ...(stock && { stock }) });

	it("is called with coins and food", () => {
		expect(textOf(buildingPanel(match, market))).toContain("20 Nahrung, 60 s");
		expect(isBlocked(button())).toBe(false);
		press(button());
		expect(orders().at(-1)).toEqual({ kind: "marketDay" });
	});

	it("names why it cannot be called, to the eye and to the ear", () => {
		const before = orders().length;
		const blocked = (text: string, name?: string) => {
			expect(textOf(buildingPanel(match, market))).toContain(text);
			expect(isBlocked(button(name))).toBe(true);
			expect(button(name).attributes["aria-label"]).toContain(text);
			press(button(name));
			expect(told()).toContain(text);
		};
		day({ answer: "enemyNear" });
		blocked("Feinde sind zu nahe");
		day({ answer: "notReady", rest: 3700 });
		blocked("Noch 6:10 Minuten");
		day({ answer: "notReady", rest: 5000, ticksLeft: 200 });
		blocked("Noch 20 Sekunden", "Markttag läuft");
		day({ answer: "notEnoughGoods" }, { coins: 30, food: 50 });
		blocked("10 Münzen");
		expect(orders()).toHaveLength(before);
	});

	it("shows its prices in the window", () => {
		match.openMarket();
		const window = () => {
			const shown = marketPanel(match);
			if (!shown) throw new Error("no window");
			return shown;
		};
		const usual = researchDefinitions.works?.prices.wood?.sell[0] ?? 0;
		show({ stock: { wood: 50 }, commerce: { sale: { wood: usual } } });
		expect(textOf(window())).not.toContain("Markttag");
		const label = /^10 Holz verkaufen/;
		expect(buttonIn(window(), label).attributes["aria-label"]).toContain(
			`bringt ${usual} Münzen`,
		);
		show({
			stock: { wood: 50 },
			commerce: { sale: { wood: 11 }, day: { ticksLeft: 420 } },
		});
		expect(buttonIn(window(), label).attributes["aria-label"]).toContain(
			"bringt 11 Münzen",
		);
		expect(textOf(window())).toContain("Markttag: Verkaufen bringt mehr");
	});
});

describe("hired men", () => {
	const panel = () => buildingPanel(match, barracks);
	const spearmen = ALL_TROOPS.indexOf("spearman");
	const hire = () => press(buttonIn(panel(), "Für Sold anwerben"));

	beforeEach(() => show({ stock: { coins: 200 } }));

	it("are chosen with a switch and come with one click", () => {
		expect(buttonIn(panel(), "Aus deinem Volk").attributes).toMatchObject({
			"aria-pressed": "true",
		});
		hire();
		expect(buttonIn(panel(), "Für Sold anwerben").attributes).toMatchObject({
			"aria-pressed": "true",
		});
		const text = textOf(panel());
		expect(text).toContain("Söldner");
		expect(text).toContain("Sofort bereit, danach 40 s Ruhe");
		expect(text).not.toContain("Ritter zu Fuß12");
		expect(having(panel(), "data-hire", "spearman")).toHaveLength(1);
		expect(having(panel(), "data-hire", "archer")).toHaveLength(1);
		press(buttonIn(panel(), /^Spießknechte/));
		expect(orders().at(-1)).toEqual({
			kind: "hire",
			a: BARRACKS,
			b: spearmen,
		});
		press(buttonIn(panel(), "Aus deinem Volk"));
		expect(having(panel(), "data-hire", "spearman")).toHaveLength(0);
	});

	it("wait for coins and for the rest of the barracks", () => {
		hire();
		const before = orders().length;
		show({ stock: { coins: 50 } });
		const button = () => buttonIn(panel(), /^Spießknechte/);
		expect(isBlocked(button())).toBe(true);
		expect(button().attributes["aria-label"]).toContain("70 Münzen");
		show({ stock: { coins: 200 }, commerce: { rests: [[BARRACKS, 272]] } });
		expect(textOf(button())).toContain("Noch 28 Sekunden");
		press(button());
		expect(told()).toContain("Noch 28 Sekunden");
		show({ stock: { coins: 200 }, commerce: { rests: [[BARRACKS, 7]] } });
		expect(textOf(button())).toContain("Noch 1 Sekunde");
		expect(orders()).toHaveLength(before);
	});

	it("are no choice before the contracts are known", () => {
		hire();
		show({ known: [] });
		expect(textOf(panel())).not.toContain("Sold");
		expect(having(panel(), "data-hire", "spearman")).toHaveLength(0);
	});

	it("cannot be filled up, and nobody asks for it", () => {
		const weak = squad({ id: 70, kind: "spearman", figures: 2 });
		show({ squads: [weak], commerce: { men: [[70, 2]] } });
		match.chooseSquads([70]);
		expect(match.refillBlock).toBe("Söldner lassen sich nicht auffüllen.");
		show({ squads: [weak] });
		expect(match.refillBlock).not.toBe("Söldner lassen sich nicht auffüllen.");
	});
});

it("tells when the day of the market is over", () => {
	const snapshot = tradeSnapshot({}, { buildings: [...castles, market] });
	const over = (owner: number) =>
		sim.send({
			...snapshot,
			tick: snapshot.tick + 1 + owner,
			research: researchState({ known: ["marketDay"] }),
			commerce: commerce(),
			events: [{ kind: "marketDayOver", owner, x: 0, y: 0, a: 0 }],
		});
	over(1);
	expect(told()).toBe("");
	over(0);
	expect(told()).toBe("Der Markttag ist vorbei.");
});

it("prices hire and day as the simulation says", () => {
	expect(commerce().hire.price).toEqual(goods({ coins: 120 }));
});
