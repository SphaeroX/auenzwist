/** Market order, staple and exchange in the interface. Boards: `DeskPreset`, `DeskStaple`, `DeskWard`. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	ADVANCES,
	type Advance,
	type SiteState,
	type StapleState,
	type TradeRights,
	WARES,
	type Ware,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { dialog } from "../../src/ui/parts/dialogs";
import { marketPanel } from "../../src/ui/parts/market-panel";
import { presetPanel } from "../../src/ui/parts/preset-panel";
import { BUILT_ADVANCES } from "../../src/ui/research";
import type { KeySettings } from "../../src/ui/settings";
import { swapped } from "../../src/ui/trade-rights";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	buttonIn,
	every,
	having,
	isBlocked,
	press,
} from "../support/match-pages";
import {
	researchDefinitions,
	type researchSnapshot,
	researchState,
} from "../support/research-state";
import { building, castles, createMap, goods } from "../support/state";
import { site, tradeSnapshot } from "../support/trade-state";

const MARKET = 36;
const LANDING = 40;
const market = building({
	id: MARKET,
	kind: "market",
	workers: 0,
	maxWorkers: 0,
	output: 0,
});
const landing = building({
	id: LANDING,
	kind: "landing",
	workers: 1,
	maxWorkers: 1,
	output: 0,
});
const wareId = (ware: Ware) => WARES.indexOf(ware);

const rights = (part: Partial<TradeRights> = {}): TradeRights => ({
	presets: Object.fromEntries(
		WARES.map((ware) => [ware, null]),
	) as TradeRights["presets"],
	exchange: { isOn: false, perThousand: { wood: 1120, stone: 1820 } },
	pile: 60,
	staples: new Map(),
	shares: new Map(),
	...part,
});
const isOn = {
	exchange: { ...rights().exchange, isOn: true },
};

let sim: FakeSim;
let match: Match;

interface Shown {
	known?: readonly Advance[];
	stock?: Partial<Record<Ware, number>>;
	steps?: Partial<Record<Ware, number>>;
	rights?: Partial<TradeRights>;
	site?: Partial<SiteState>;
	buildings?: Parameters<typeof researchSnapshot>[1];
	rafts?: NonNullable<Parameters<typeof tradeSnapshot>[0]>["rafts"];
}
const show = (part: Shown = {}) => {
	const { known = ["marketOrder", "staple", "exchange"] } = part;
	sim.send({
		...tradeSnapshot(
			{
				...(part.stock && { stock: part.stock }),
				...(part.steps && { steps: part.steps }),
				...(part.rafts && { rafts: part.rafts }),
				sites: new Map([[LANDING, site(part.site)]]),
			},
			{ buildings: [...castles, market, landing], ...part.buildings },
		),
		research: researchState({ known }),
		tradeRights: rights(part.rights),
	});
};
const orders = () => sim.commands;
const answered = () => new Promise((done) => setTimeout(done));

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

it("can be studied now", () => {
	for (const id of ["marketOrder", "staple", "exchange"] as const) {
		expect(BUILT_ADVANCES).toContain(id);
	}
});

it("leaves the smithcraft first while the introduction leads the player there", () => {
	const chosenAfter = (known: readonly Advance[], guide: boolean) => {
		match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions: researchDefinitions,
			guide,
			builtAdvances: BUILT_ADVANCES,
			now: () => 0,
		});
		show({ known });
		match.act("toggleResearch");
		return match.research?.chosen;
	};
	expect(chosenAfter([], true)).toBe("smithcraft");
	expect(chosenAfter([], false)).toBe("marketOrder");
	expect(chosenAfter(["smithcraft"], true)).toBe("marketOrder");
});

describe("market order", () => {
	const table = () => {
		const shown = marketPanel(match);
		if (!shown) throw new Error("no window");
		return shown;
	};
	const orderOf = (ware: Ware) => {
		const [found] = having(table(), "data-preset", ware);
		if (!found) throw new Error(`no button for ${ware}`);
		return found;
	};
	const board = (): VNode => {
		const shown = presetPanel(match);
		if (!shown) throw new Error("no board");
		return shown;
	};
	const sold = { isSale: true, steps: -1, stock: 100 };
	const presets = (part: Partial<TradeRights["presets"]>) => ({
		presets: { ...rights().presets, ...part },
	});

	beforeEach(() => match.openMarket());

	it("adds a column once it is known", () => {
		show({
			rights: presets({
				wood: { ...sold, steps: 0 },
				iron: { isSale: false, steps: 0, stock: 60 },
			}),
		});
		expect(textOf(table())).toContain("Vormerken");
		expect(table().attributes.class).toContain("azs-research-market");
		expect(textOf(orderOf("wood"))).toBe("Verkaufenab 6, über 100");
		expect(orderOf("wood").attributes["aria-label"]).toBe(
			"Holz vormerken, Verkaufen ab 6, über 100 Stück",
		);
		expect(textOf(orderOf("iron"))).toBe("Kaufenbis 36, unter 60");
		expect(textOf(orderOf("stone"))).toBe("Aus");
		expect(orderOf("stone").attributes["aria-label"]).toBe(
			"Stein vormerken, aus",
		);
		show({ known: [] });
		expect(textOf(table())).not.toContain("Vormerken");
		expect(table().attributes.class).not.toContain("azs-research-market");
	});

	it("opens a board beside the window, and Escape closes one after the other", () => {
		expect(presetPanel(match)).toBeNull();
		press(orderOf("wood"));
		expect(orderOf("wood").attributes["aria-expanded"]).toBe("true");
		expect(textOf(board())).toContain("Holz vormerken");
		press(orderOf("stone"));
		expect(textOf(board())).toContain("Stein vormerken");
		match.act("cancel");
		expect(presetPanel(match)).toBeNull();
		expect(match.overlay).toBe("market");
		match.act("cancel");
		expect(match.overlay).toBeNull();
	});

	it("does not stay open without its window", () => {
		press(orderOf("wood"));
		match.toggleOverlay("market");
		match.toggleOverlay("market");
		expect(presetPanel(match)).toBeNull();
	});

	it("trades nothing by the mere choice: the stock of now is the limit", async () => {
		show({ stock: { wood: 234 } });
		press(orderOf("wood"));
		press(buttonIn(board(), "Verkaufen"));
		expect(orders().at(-1)).toEqual({
			kind: "preset",
			a: wareId("wood"),
			b: 2,
			c: 0,
			d: 240,
		});
		await answered();
		press(buttonIn(board(), "Kaufen"));
		expect(orders().at(-1)).toMatchObject({ b: 1, c: 0, d: 230 });
	});

	it("keeps the limit when it turns round, and goes off", () => {
		show({ rights: presets({ wood: sold }) });
		press(orderOf("wood"));
		expect(buttonIn(board(), "Verkaufen").attributes["aria-pressed"]).toBe(
			"true",
		);
		press(buttonIn(board(), "Kaufen"));
		expect(orders().at(-1)).toMatchObject({ b: 1, c: 0, d: 100 });
		press(buttonIn(board(), "Aus"));
		expect(orders().at(-1)).toMatchObject({ a: wareId("wood"), b: 0 });
	});

	it("offers each price once and sends the most generous step", async () => {
		// Two steps fetch 6 coins, as in the real table.
		const works = researchDefinitions.works;
		if (!works) throw new Error("no works");
		const wood = {
			buy: [10, 10, 11, 12, 12, 13, 14, 14, 15, 16, 16],
			sell: [6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1],
			raft: 8,
		};
		match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions: {
				...researchDefinitions,
				works: { ...works, prices: { ...works.prices, wood } },
			},
			guide: false,
			builtAdvances: ADVANCES,
			now: () => 0,
		});
		show({ rights: presets({ wood: sold }) });
		match.openMarket();
		press(orderOf("wood"));
		const higher = buttonIn(board(), "Höherer Preis");
		expect(isBlocked(higher)).toBe(true);
		press(buttonIn(board(), "Niedrigerer Preis"));
		expect(orders().at(-1)).toMatchObject({ b: 2, c: -3, d: 100 });
		await answered();
		show({
			rights: presets({ wood: { isSale: false, steps: 1, stock: 60 } }),
		});
		expect(textOf(board())).toContain("Münzen je 10, bis\u221210+");
		expect(isBlocked(buttonIn(board(), "Niedrigerer Preis"))).toBe(true);
		press(buttonIn(board(), "Höherer Preis"));
		expect(orders().at(-1)).toMatchObject({ b: 1, c: 2, d: 60 });
	});

	it("counts every press, also before the simulation has answered", async () => {
		show({ rights: presets({ wood: sold }) });
		press(orderOf("wood"));
		// Both on the same picture: the next one is drawn later.
		const shown = board();
		press(buttonIn(shown, "10 weniger behalten"));
		press(buttonIn(shown, "Niedrigerer Preis"));
		press(buttonIn(shown, "10 weniger behalten"));
		expect(orders().at(-1)).toMatchObject({ c: -2, d: 80 });
		// What the simulation says counts again as soon as it has answered.
		await answered();
		expect(textOf(orderOf("wood"))).toContain("über 100");
	});

	it("moves the limit by ten between nothing and a full store", async () => {
		const at = (stock: number) =>
			show({ rights: presets({ wood: { ...sold, stock } }) });
		at(100);
		press(orderOf("wood"));
		press(buttonIn(board(), "10 mehr behalten"));
		expect(orders().at(-1)).toMatchObject({ b: 2, c: -1, d: 110 });
		await answered();
		press(buttonIn(board(), "10 weniger behalten"));
		expect(orders().at(-1)).toMatchObject({ d: 90 });
		await answered();
		at(0);
		expect(isBlocked(buttonIn(board(), "10 weniger behalten"))).toBe(true);
		at(match.player?.storage ?? 0);
		expect(isBlocked(buttonIn(board(), "10 mehr behalten"))).toBe(true);
		const before = orders().length;
		press(buttonIn(board(), "10 mehr behalten"));
		expect(orders()).toHaveLength(before);
	});

	it("says what the market will do", () => {
		show({ rights: presets({ iron: { isSale: false, steps: 0, stock: 60 } }) });
		press(orderOf("iron"));
		expect(textOf(board())).toContain(
			"Der Markt kauft je Sekunde 10 Eisen, solange der Preis stimmt.",
		);
		expect(buttonIn(board(), "10 mehr einlagern")).toBeDefined();
		press(orderOf("wood"));
		expect(textOf(board())).not.toContain("je Sekunde");
	});
});

describe("staple", () => {
	const panel = () => buildingPanel(match, landing);
	const pile = (part: Partial<StapleState>) => ({
		staples: new Map([
			[LANDING, { second: null, reserve: 0, piles: [0, 0] as const, ...part }],
		]),
	});
	const two = {
		site: { cargo: "wood", reserve: 100 },
		rights: pile({ second: "cloth", reserve: 10, piles: [20, 10] }),
	} as const;

	it("shows the pile and both wares with what stays of them", () => {
		show(two);
		const text = textOf(panel());
		expect(text).toContain("Im Stapel: 20 Holz, 10 Tuch");
		expect(text).toContain("Platz für je 30");
		expect(text).toContain("Waren: Holz und Tuch");
		expect(text).toContain("Holz bleibt");
		expect(text).toContain("Tuch bleibt");
		show({ site: { cargo: "wood" }, rights: pile({ piles: [40, 0] }) });
		expect(textOf(panel())).toContain("Im Stapel: 40 Holz");
		expect(textOf(panel())).toContain("Platz für 60");
		show();
		expect(textOf(panel())).toContain("Der Stapel ist leer");
		show({ known: [] });
		expect(textOf(panel())).not.toContain("Stapel");
	});

	it("takes a first, a second and instead of the first a third ware", () => {
		show({ site: { reserve: 50 } });
		press(buttonIn(panel(), "Holz"));
		expect(orders()).toEqual([
			{ kind: "loadRafts", a: LANDING, b: wareId("wood"), c: 50 },
		]);
		show({ site: { cargo: "wood", reserve: 50 } });
		press(buttonIn(panel(), "Tuch"));
		expect(orders().at(-1)).toEqual({
			kind: "staple",
			a: LANDING,
			b: wareId("cloth"),
			c: 50,
		});
		show(two);
		press(buttonIn(panel(), "Eisen"));
		expect(orders().slice(-2)).toEqual([
			{ kind: "loadRafts", a: LANDING, b: wareId("cloth"), c: 10 },
			{ kind: "staple", a: LANDING, b: wareId("iron"), c: 100 },
		]);
	});

	it("lets go of each of them", () => {
		show(two);
		press(buttonIn(panel(), "Tuch"));
		expect(orders()).toEqual([{ kind: "staple", a: LANDING, b: -1, c: 0 }]);
		press(buttonIn(panel(), "Holz"));
		expect(orders().at(-1)).toEqual({
			kind: "loadRafts",
			a: LANDING,
			b: wareId("cloth"),
			c: 10,
		});
		show({ site: { cargo: "wood", reserve: 20 } });
		press(buttonIn(panel(), "Holz"));
		expect(orders().at(-1)).toMatchObject({ kind: "loadRafts", b: -1 });
	});

	it("moves the rest of each ware by itself", () => {
		show(two);
		const more = every(panel()).filter(
			({ attributes }) => attributes["aria-label"] === "10 mehr behalten",
		);
		const [first, second] = more;
		if (!first || !second) throw new Error("two steppers expected");
		press(first);
		expect(orders().at(-1)).toMatchObject({
			kind: "loadRafts",
			b: wareId("wood"),
			c: 110,
		});
		press(second);
		expect(orders().at(-1)).toMatchObject({
			kind: "staple",
			b: wareId("cloth"),
			c: 20,
		});
	});

	it("speaks of weapons as of several", () => {
		show({ site: { cargo: "arms" } });
		expect(textOf(panel())).toContain("Waffen bleiben");
	});

	it("tells how many rafts leave and what they bring", () => {
		const waits = { cargo: "wood", raftProgress: 1 - 800 / 1200 } as const;
		show({ ...two, site: { ...waits, reserve: 100 } });
		const text = textOf(panel());
		// 20 wood at 8 and 10 cloth at 88 coins for ten.
		expect(text).toContain("Zwei Flößefahren in 1:20");
		expect(text).toContain("+104 Münzen");
		show({
			site: waits,
			stock: { wood: 5 },
			rights: pile({ piles: [10, 0] }),
		});
		expect(textOf(panel())).toContain("Ein Floßfährt in 1:20");
		expect(textOf(panel())).toContain("+8 Münzen");
		show({ site: waits, stock: { wood: 200 } });
		expect(textOf(panel())).toContain("Zwei Flöße");
		expect(textOf(panel())).toContain("+32 Münzen");
	});

	it("says why nothing leaves", () => {
		show({ stock: { wood: 5 }, site: { cargo: "wood", reserve: 0 } });
		expect(textOf(panel())).toContain("Kein Floßfährt ab 10");
		show({ stock: { wood: 50 }, site: { cargo: "wood", reserve: 60 } });
		expect(textOf(panel())).toContain("Kein Floßnichts über dem Rest");
		show({ site: { cargo: "wood", riverTiles: -1 } });
		expect(textOf(panel())).toContain("Hier trägt das Wasser kein Floß");
		show();
		expect(textOf(panel())).toContain("Wähle eine Ware");
	});
});

describe("exchange", () => {
	const band = () => buildBand(match);
	const tile = (kind: string) => {
		const [found] = having(band(), "data-kind", kind);
		if (!found) throw new Error(`no tile ${kind}`);
		return found;
	};
	const label = "Fehlendes mit Münzen bezahlen";

	it("reckons like the simulation, each ware rounded up by itself", () => {
		const have = goods({ stone: 300, coins: 1000 });
		const all = rights(isOn);
		expect(swapped(goods({ stone: 672 }), have, all)).toEqual({
			paid: goods({ stone: 300, coins: 678 }),
			instead: goods({ stone: 372 }),
			coins: 678,
		});
		const both = swapped(
			goods({ wood: 1, stone: 1, coins: 5 }),
			goods({}),
			all,
		);
		expect(both.paid).toEqual(goods({ coins: 9 }));
		expect(both.coins).toBe(4);
		const cost = goods({ stone: 672 });
		expect(swapped(cost, have, rights()).paid).toEqual(cost);
		expect(swapped(cost, have, undefined).coins).toBe(0);
	});

	it("is switched in the build bar once it is known", () => {
		match.act("openBuild");
		const button = buttonIn(band(), label);
		expect(button.attributes["aria-pressed"]).toBe("false");
		press(button);
		expect(orders().at(-1)).toEqual({ kind: "exchange", a: 1 });
		show({ rights: isOn });
		expect(buttonIn(band(), label).attributes["aria-pressed"]).toBe("true");
		press(buttonIn(band(), label));
		expect(orders().at(-1)).toEqual({ kind: "exchange", a: 0 });
		show({ known: [] });
		expect(textOf(band())).not.toContain(label);
	});

	it("opens tiles that the store alone could not pay", () => {
		match.act("openBuild");
		const poor = { wood: 5, stone: 0, coins: 200 };
		show({ stock: poor });
		expect(isBlocked(tile("house"))).toBe(true);
		show({ stock: poor, rights: isOn });
		expect(isBlocked(tile("house"))).toBe(false);
		press(tile("house"));
		expect(match.zone).toMatchObject({ type: "preview", building: "house" });
		show({ stock: { ...poor, coins: 1 }, rights: isOn });
		match.act("cancel");
		expect(isBlocked(tile("house"))).toBe(true);
		expect(tile("house").attributes.title).toMatch(/Münzen/);
	});

	it("names the price in the preview", () => {
		const house = match.definition("house").cost;
		const stock = { wood: house.wood - 5, stone: 500, coins: 200 };
		show({ stock, rights: isOn });
		match.act("openBuild");
		match.chooseBuilding("house");
		expect(textOf(band())).toContain("dazu 6 Münzen für 5 Holz");
		show({ stock: { ...stock, wood: house.wood }, rights: isOn });
		expect(textOf(band())).not.toContain("dazu");
		show({ stock });
		expect(textOf(band())).not.toContain("dazu");
	});

	it("gives back the coins of a building site", () => {
		const { cost } = match.definition("house");
		const one = building({ id: 50, kind: "house", progress: 0.3 });
		const shares = new Map([[50, goods({ wood: 5, coins: 6 })]]);
		show({
			rights: { shares },
			buildings: { buildings: [...castles, one] },
		});
		match.dialog = { type: "demolish", id: 50 };
		const shown = dialog(match, {} as KeySettings);
		if (!shown) throw new Error("no question");
		expect(textOf(shown)).toContain(`${cost.wood - 5} Holz`);
		expect(textOf(shown)).toContain("6 Münzen");
	});
});
