/** Trading in one window. Boards: `DeskMarket`, `TradeMarks`. */
import { beforeEach, describe, expect, it } from "vitest";
import { WARES } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { marketPanel } from "../../src/ui/parts/market-panel";
import { newsBar } from "../../src/ui/parts/news";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	buttonIn,
	every,
	having,
	isBlocked,
	press,
} from "../support/match-pages";
import { building, castles, createMap } from "../support/state";
import { tradeDefinitions, tradeSnapshot } from "../support/trade-state";

const market = building({
	id: 36,
	kind: "market",
	workers: 0,
	maxWorkers: 0,
	output: 0,
});
let sim: FakeSim;
let world: FakeWorld;
let match: Match;

type Part = NonNullable<Parameters<typeof tradeSnapshot>[0]>;
const show = (part: Part = {}, one = market) =>
	sim.send(tradeSnapshot(part, { buildings: [...castles, one] }));
const click = () => {
	world.under = { type: "building", id: market.id, x: 20, y: 20 };
	match.select(200, 200, false);
};
const panel = () => {
	const shown = marketPanel(match);
	if (!shown) throw new Error("no window");
	return shown;
};
const rows = () => {
	const body = every(panel()).find(({ tag }) => tag === "tbody");
	return (body?.children ?? []).map((row) => textOf(row));
};

beforeEach(() => {
	sim = new FakeSim();
	world = new FakeWorld();
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions: tradeDefinitions,
		guide: false,
		now: () => 0,
	});
	show();
	click();
});

describe("opening", () => {
	it("happens with a click on the own market", () => {
		expect(match.overlay).toBe("market");
		expect(match.selectedBuilding?.id).toBe(market.id);
		const bar = newsBar(match, new FakeWorld(), 0);
		expect(bar.attributes.class).toContain("ui-beside-market");
		const [title] = having(panel(), "data-overlay-focus", true);
		expect(title && textOf(title)).toBe("Markt");
	});

	it("closes with Escape and keeps the market chosen until the second one", () => {
		match.act("cancel");
		expect(match.overlay).toBeNull();
		expect(match.selectedBuilding?.id).toBe(market.id);
		match.act("cancel");
		expect(match.selectedBuilding).toBeUndefined();
	});

	it("comes back from the panel of the market", () => {
		match.act("cancel");
		const trade = () => buttonIn(buildingPanel(match, market), "Handeln");
		expect(trade().attributes["data-opens"]).toBe("market");
		press(trade());
		expect(match.overlay).toBe("market");
		expect(trade().attributes["aria-expanded"]).toBe("true");
	});

	it("waits until the market stands", () => {
		match.act("cancel");
		match.act("cancel");
		show({}, { ...market, progress: 0.4 });
		click();
		expect(match.overlay).toBeNull();
		expect(match.selectedBuilding?.id).toBe(market.id);
	});

	it("ends with the choice of the market and with the market itself", () => {
		match.chooseSquads([]);
		expect(match.overlay).toBeNull();
		click();
		sim.send(tradeSnapshot());
		expect(match.overlay).toBeNull();
	});

	it("shows neither workers nor priority in the panel below", () => {
		const text = textOf(buildingPanel(match, market));
		expect(text).toContain("Kauft und verkauft Waren");
		expect(text).toContain("Abreißen");
		expect(text).not.toContain("Vorrang");
	});
});

describe("rows", () => {
	it("list every ware that is traded, with stock and price", () => {
		expect(rows()).toHaveLength(10);
		expect(rows()[0]).toContain("Holz200üblich10");
		expect(textOf(panel())).not.toContain("Brot");
		expect(textOf(panel())).not.toContain("Münzen10");
	});

	it("tell where the price goes", () => {
		show({ steps: { iron: 3, food: -2 } });
		const row = (name: string) => rows().find((text) => text.startsWith(name));
		// 36 + 3 times 6, and selling stays at rest.
		expect(row("Eisen")).toContain("hoch, fällt54");
		expect(row("Eisen")).toContain("+24");
		expect(row("Nahrung")).toContain("niedrig, steigt12");
		expect(row("Nahrung")).toContain("+6");
	});

	it("keep a blocked button within reach and tell the reason", () => {
		show({ stock: { cloth: 0, flour: 4, stone: 295, coins: 50 } });
		const cloth = buttonIn(panel(), /^10 Tuch kaufen/);
		expect(cloth.attributes["aria-label"]).toBe(
			"10 Tuch kaufen, kostet 96 Münzen, gesperrt: zu wenig Münzen",
		);
		expect(isBlocked(cloth)).toBe(true);
		expect(textOf(cloth)).toBe("96zu wenig Münzen");
		expect(textOf(buttonIn(panel(), /^10 Stein kaufen/))).toContain(
			"Lager voll",
		);
		expect(textOf(buttonIn(panel(), /^10 Tuch verkaufen/))).toContain(
			"nichts da",
		);
		const flour = buttonIn(panel(), /^10 Mehl verkaufen/);
		expect(flour.attributes["aria-label"]).toBe(
			"10 Mehl verkaufen, bringt 30 Münzen, gesperrt: nur 4 da",
		);
	});
});

describe("trading", () => {
	it("buys and sells ten with one click", () => {
		press(buttonIn(panel(), /^10 Eisen kaufen/));
		expect(sim.commands).toEqual([
			{ kind: "buy", a: WARES.indexOf("iron"), b: 1 },
		]);
		press(buttonIn(panel(), /^10 Holz verkaufen/));
		expect(sim.commands.at(-1)).toEqual({
			kind: "sell",
			a: WARES.indexOf("wood"),
			b: 1,
		});
		expect(match.overlay).toBe("market");
	});

	it("sends nothing from a blocked button but says why", () => {
		show({ stock: { coins: 20 } });
		press(buttonIn(panel(), /^10 Eisen kaufen/));
		press(buttonIn(panel(), /^10 Tuch verkaufen/));
		expect(sim.commands).toEqual([]);
		expect(match.news.current(0)?.text).toBe("Dafür fehlen Waren.");
		press(buttonIn(panel(), /^10 Eisen kaufen/));
		expect(match.news.current(0)?.text).toBe("Es fehlen 16 Münzen");
	});
});
