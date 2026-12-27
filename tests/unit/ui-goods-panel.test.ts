/** Overview of the wares: which chain runs, which one stalls and why. Boards: `DeskGoods`, `TradeMarks`. */
import { beforeEach, describe, expect, it } from "vitest";
import type { BuildingState } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { goodsPanel } from "../../src/ui/parts/goods-panel";
import { header } from "../../src/ui/parts/header";
import { moodPanel } from "../../src/ui/parts/mood-panel";
import { newsBar } from "../../src/ui/parts/news";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every, having, press } from "../support/match-pages";
import { building, castles, createMap, snapshot } from "../support/state";
import { lack, tradeDefinitions, tradeSnapshot } from "../support/trade-state";

let sim: FakeSim;
let match: Match;
let now: number;

type Part = NonNullable<Parameters<typeof tradeSnapshot>[0]>;
const show = (part: Part = {}, own: BuildingState[] = [], tick = 0) =>
	sim.send(tradeSnapshot(part, { buildings: [...castles, ...own], tick }));
const panel = () => {
	const shown = goodsPanel(match);
	if (!shown) throw new Error("no window");
	return shown;
};
const sentence = () => {
	const [line] = having(panel(), "role", "status");
	return line && textOf(line);
};
const chain = (name: string) => {
	const found = having(panel(), "data-chain", name)[0];
	if (!found) throw new Error(`no chain ${name}`);
	return textOf(found);
};
const wares = () => buttonIn(header(match), /^Waren/);

const field = building({ id: 30, kind: "grainField", output: 8 });
const mill = building({ id: 31, kind: "mill", output: 9 });
const bakery = building({ id: 32, kind: "bakery", output: 36 });
const weaver = building({ id: 33, kind: "weaver", output: 4 });
const smithy = building({ id: 34, kind: "smithy", output: 6 });
const stands = (
	one: BuildingState,
	stall: BuildingState["stall"] = "noMaterial",
): BuildingState => ({ ...one, stall, output: 0 });

beforeEach(() => {
	now = 0;
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: tradeDefinitions,
		guide: false,
		now: () => now,
	});
	show();
});

describe("opening", () => {
	it("works from the header and closes there, with Escape and with its cross", () => {
		expect(wares().attributes["aria-expanded"]).toBe("false");
		press(wares());
		expect(match.overlay).toBe("goods");
		expect(wares().attributes["aria-expanded"]).toBe("true");
		press(wares());
		expect(match.overlay).toBeNull();
		press(wares());
		match.act("cancel");
		expect(match.overlay).toBeNull();
		press(wares());
		press(buttonIn(panel(), "Waren schließen"));
		expect(match.overlay).toBeNull();
	});

	it("takes the place of map and mood", () => {
		match.toggleOverlay("mood");
		expect(moodPanel(match)).not.toBeNull();
		press(wares());
		expect(match.overlay).toBe("goods");
		match.act("toggleMap");
		expect(match.overlay).toBe("map");
	});

	it("is not offered by a simulation without wares", () => {
		sim.send(snapshot());
		expect(() => wares()).toThrow();
		expect(goodsPanel(match)).toBeNull();
	});

	it("leaves the news beside it in sight and gives its title the focus", () => {
		press(wares());
		const bar = newsBar(match, new FakeWorld(), 0);
		expect(bar.attributes.class).toContain("ui-beside-goods");
		const [title] = having(panel(), "data-overlay-focus", true);
		expect(title && textOf(title)).toBe("Waren");
		expect(panel().attributes["data-overlay"]).toBe(true);
	});
});

describe("chains", () => {
	it("are not a shortage while nothing of them is built", () => {
		for (const name of ["bread", "cloth", "smithy"]) {
			expect(chain(name)).toContain("noch nicht gebaut");
		}
		expect(sentence()).toBe("Noch arbeitet keine Kette.");
		expect(wares().attributes["aria-label"]).toBe("Waren");
	});

	it("run with stock and change per minute", () => {
		show({ stock: { grain: 12, flour: 7, bread: 42 } }, [field, mill, bakery]);
		expect(sentence()).toBe("Alle Ketten laufen.");
		const text = chain("bread");
		expect(text).toContain("läuft");
		// 8 grown, 9 ground; 9 ground, 6 baked.
		expect(text).toContain("12\u22121Korn");
		expect(text).toContain("7+3Mehl");
		expect(text).toContain("42Brot");
	});

	it("take the iron of the smithy from what the header shows", () => {
		const mine = building({ id: 40, kind: "ironMine", output: 4 });
		show({ stock: { iron: 30 } }, [mine, smithy]);
		expect(chain("smithy")).toContain("30\u22122Eisen");
		const iron = buttonIn(header(match), /^Eisen/);
		expect(iron.attributes["aria-label"]).toContain("um 2 je Minute");
	});

	it("tell the first step that is still missing without a warning", () => {
		show({}, [field]);
		expect(chain("bread")).toContain("unvollständig");
		expect(sentence()).toBe("Für Brot fehlt noch eine Mühle.");
		show({}, [field, mill]);
		expect(sentence()).toBe("Für Brot fehlt noch ein Backhaus.");
		expect(wares().attributes["aria-label"]).toBe("Waren");
	});
});

describe("shortage", () => {
	const lacking = (part: Parameters<typeof lack>[0], own: BuildingState[]) =>
		show({ own: { lacks: [lack(part)] } }, own);

	it("names the building that is missing", () => {
		lacking({ stalled: mill.id }, [stands(mill), bakery]);
		expect(sentence()).toBe("Brot stockt: Es fehlt ein Kornfeld.");
		expect(chain("bread")).toContain("stockt");
		expect(wares().attributes["aria-label"]).toBe("Waren, Brot stockt");
		const signs = every(wares()).filter(({ attributes }) =>
			String(attributes.src).endsWith("warning.svg"),
		);
		expect(signs).toHaveLength(1);
	});

	it.each([
		["noBuilding", "mill", "Brot stockt: Es fehlt eine Mühle."],
		["underConstruction", "mill", "Brot stockt: Die Mühle ist noch im Bau."],
		["noWorkers", "grainField", "Brot stockt: Im Kornfeld fehlen Leute."],
		["noWay", "mill", "Brot stockt: Die Mühle hat keinen Weg zum Lager."],
		["storeFull", "mill", "Brot stockt: Das Lager ist voll."],
	] as const)("%s of %s", (cause, kind, text) => {
		const ware = kind === "mill" ? "flour" : "grain";
		lacking({ stalled: bakery.id, cause, kind, ware }, [stands(bakery)]);
		expect(sentence()).toBe(text);
	});

	it("tells when too little comes, and of which ware", () => {
		lacking(
			{
				stalled: smithy.id,
				ware: "iron",
				kind: "ironMine",
				cause: "tooLittle",
			},
			[stands(smithy)],
		);
		expect(sentence()).toBe("Die Schmiede stockt: Es kommt zu wenig Eisen.");
	});

	it("puts bread before cloth and cloth before the smithy", () => {
		const forge = lack({
			stalled: smithy.id,
			ware: "iron",
			kind: "ironMine",
		});
		const flax = lack({ stalled: weaver.id, ware: "flax", kind: "flaxField" });
		const own = [stands(smithy), stands(weaver), stands(bakery)];
		show({ own: { lacks: [forge, flax] } }, own);
		expect(sentence()).toBe("Tuch stockt: Es fehlt ein Flachsfeld.");
		show({ own: { lacks: [forge, flax, lack({ stalled: bakery.id })] } }, own);
		expect(sentence()).toContain("Brot stockt");
	});

	it("sees what stands still for other reasons", () => {
		show({}, [
			building({ id: 35, kind: "flaxField" }),
			stands(weaver, "noPath"),
		]);
		expect(sentence()).toBe(
			"Tuch stockt: Die Weberei hat keinen Weg zum Lager.",
		);
		show({}, [stands(field, "noWorkers"), mill, bakery]);
		expect(sentence()).toBe("Brot stockt: Im Kornfeld fehlen Leute.");
		show({}, [field, mill, stands(bakery, "storageFull")]);
		expect(sentence()).toBe("Brot stockt: Das Lager ist voll.");
	});

	it("is none when there is plenty: full of grain, or tools enough", () => {
		show({}, [stands(field, "storageFull"), mill, bakery]);
		expect(sentence()).toBe("Alle Ketten laufen.");
		show({}, [stands(smithy, "storageFull")]);
		expect(sentence()).toBe("Alle Ketten laufen.");
	});

	it("leaves the enemy out", () => {
		show({}, [{ ...stands(bakery), owner: 1 }]);
		expect(chain("bread")).toContain("noch nicht gebaut");
	});
});

describe("foot", () => {
	it("leads to the market, or tells to build one", () => {
		expect(textOf(panel())).toContain(
			"Baue einen Markt, dann kannst du handeln.",
		);
		const market = building({ id: 36, kind: "market", maxWorkers: 0 });
		show({}, [{ ...market, progress: 0.5 }]);
		expect(textOf(panel())).toContain("Der Markt ist noch im Bau.");
		show({}, [market]);
		press(buttonIn(panel(), "Markt öffnen"));
		expect(match.overlay).toBe("market");
		expect(match.selectedBuilding?.id).toBe(market.id);
	});
});

describe("news", () => {
	const lacks = [lack({ stalled: bakery.id })];
	const text = "Brot stockt: Es fehlt ein Kornfeld.";

	it("warn after half a minute of standing still, once until it runs again", () => {
		const own = [stands(bakery)];
		show({ own: { lacks } }, own, 100);
		show({ own: { lacks } }, own, 390);
		expect(match.news.current(now)).toBeNull();
		show({ own: { lacks } }, own, 400);
		expect(match.news.current(now)).toMatchObject({ tone: "warning", text });
		match.news.close();
		now = 200_000;
		show({ own: { lacks } }, own, 4000);
		expect(match.news.current(now)).toBeNull();
		show({}, [bakery], 4010);
		show({ own: { lacks } }, own, 4020);
		show({ own: { lacks } }, own, 4400);
		expect(match.news.current(now)?.text).toBe(text);
	});

	it("say nothing about a short pause", () => {
		const own = [stands(bakery)];
		for (let tick = 0; tick < 3000; tick += 100) {
			const isShort = tick % 300 !== 0;
			show({ own: { lacks: isShort ? lacks : [] } }, isShort ? own : [], tick);
		}
		expect(match.news.current(now)).toBeNull();
	});
});

describe("bread on the table", () => {
	it("is a dish of its own in the header and not part of the store of the castle", () => {
		show({ stock: { bread: 25 }, folk: { castleStock: 40 } });
		const food = every(header(match)).find(
			({ tag, children: [button] }) =>
				tag === "li" && button && textOf(button).endsWith("Nahrung"),
		);
		const tip = food ? textOf(food) : "";
		expect(tip).toContain("Brot25");
		expect(tip).toContain("Burgvorrat15");
	});

	it("counts among the reasons and needs of the mood", () => {
		show({
			own: { hasBread: true },
			folk: {
				onTable: ["fish"],
				parts: {
					...{ hunger: 0, variety: 14, supplies: 0, beds: 0 },
					...{ losses: 0, water: 0, tavern: 0, feast: 0 },
				},
			},
		});
		match.toggleOverlay("mood");
		const text = textOf(moodPanel(match) ?? "");
		expect(text).toContain("Fisch und Brot+14");
		expect(text).toContain("2 Speisen");
	});
});
