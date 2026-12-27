/** Panels of fields, workshops and landing. Boards: `DeskMill`, `DeskSmithy`, `DeskLanding`, `TradeMarks`. */
import { beforeEach, describe, expect, it } from "vitest";
import { type RaftState, type Trade, WARES } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every, press } from "../support/match-pages";
import { building, castles, createMap, squad } from "../support/state";
import {
	lack,
	site,
	tradeDefinitions,
	tradeSnapshot,
} from "../support/trade-state";

let sim: FakeSim;
let match: Match;

type Part = NonNullable<Parameters<typeof tradeSnapshot>[0]>;
const panelOf = (one: ReturnType<typeof building>, part: Part = {}) => {
	sim.send(tradeSnapshot(part, { buildings: [...castles, one] }));
	return buildingPanel(match, one);
};
const at = (id: number, part: Parameters<typeof site>[0]): Trade["sites"] =>
	new Map([[id, site(part)]]);
const raft = (part: Partial<RaftState> = {}): RaftState => ({
	id: 70,
	owner: 0,
	ware: "cloth",
	amount: 20,
	x: 30,
	y: 40,
	heading: 0,
	ticksLeft: 290,
	...part,
});

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: tradeDefinitions,
		guide: false,
		now: () => 0,
	});
});

describe("workshops", () => {
	const mill = building({ id: 30, kind: "mill", output: 9 });

	it("never count more hands than places while the builders pack up", () => {
		const text = textOf(panelOf({ ...mill, workers: 4, maxWorkers: 3 }));
		expect(text).toContain("3 von 3");
	});

	it("show input, output and pace in two lines", () => {
		const panel = panelOf(mill, {
			sites: at(30, { supply: 8, ready: 4, makes: "flour" }),
		});
		const text = textOf(panel);
		expect(text).toContain("Mahlt 4 Korn zu 4 Mehl");
		expect(text).toContain("8 von 12 KornEingang");
		expect(text).toContain("4 von 12 Mehl9 je Minute");
		expect(text).toContain("voll besetzt");
		const lines = every(panel).filter(
			({ attributes }) => attributes.class === "ui-work-line",
		);
		expect(lines).toHaveLength(2);
	});

	it("name the ware that is missing and why it does not come", () => {
		const text = textOf(
			panelOf(
				{ ...mill, stall: "noMaterial", output: 0 },
				{ sites: at(30, { ready: 4 }), own: { lacks: [lack()] } },
			),
		);
		expect(text).toContain("Steht still: kein Korn");
		expect(text).toContain("0 von 12 KornEs fehlt ein Kornfeld");
		expect(text).toContain("0 je Minute, sonst 9");
	});

	it("tell what a full crew would make", () => {
		const text = textOf(
			panelOf({ ...mill, workers: 2, output: 6 }, { sites: at(30, {}) }),
		);
		expect(text).toContain("6 je Minute, voll besetzt 9");
	});

	it("keep the single line of the dairy for a field", () => {
		const field = building({
			id: 30,
			kind: "grainField",
			workers: 1,
			maxWorkers: 2,
			output: 4,
		});
		const text = textOf(panelOf(field, { sites: at(30, {}) }));
		expect(text).toContain("4 Korn je Minute");
		expect(text).toContain("bei voller Besetzung 8");
	});
});

describe("smithy", () => {
	const smithy = building({ id: 30, kind: "smithy", output: 6 });
	const sites = at(30, { supply: 4, ready: 2, makes: "tools" });

	it("changes between tools and arms with two buttons", () => {
		const panel = panelOf(smithy, { sites });
		expect(textOf(panel)).toContain("4 von 6 Eisen");
		expect(textOf(panel)).toContain(
			"2 von 6 Werkzeug6 je Minute, bis 20 im Lager",
		);
		const [tools, arms] = ["Werkzeug", "Waffen"].map((name) =>
			buttonIn(panel, name),
		);
		expect(tools?.attributes["aria-pressed"]).toBe("true");
		expect(arms?.attributes["aria-pressed"]).toBe("false");
		if (arms) press(arms);
		expect(sim.commands).toEqual([{ kind: "forge", a: 30, b: 1 }]);
		if (tools) press(tools);
		// Tools are made already.
		expect(sim.commands).toHaveLength(1);
	});

	it("says that there is enough instead of blaming the store", () => {
		const full = { ...smithy, stall: "storageFull", output: 0 } as const;
		const arms = at(30, { makes: "arms" });
		const text = textOf(panelOf(full, { sites: arms }));
		expect(text).toContain("Steht still: genug Waffen");
		expect(text).toContain("bis 24 im Lager");
		expect(textOf(panelOf(full, { sites }))).toContain(
			"Steht still: genug Werkzeug",
		);
	});
});

describe("landing", () => {
	const landing = building({
		id: 30,
		kind: "landing",
		workers: 1,
		maxWorkers: 1,
		output: 0,
	});
	const cloth = (part: Parameters<typeof site>[0] = {}) =>
		at(30, { cargo: "cloth", reserve: 10, ...part });

	it("offers nine wares, but no food", () => {
		const panel = panelOf(landing, { sites: at(30, {}) });
		expect(textOf(panel)).toContain("Ware: keine");
		expect(textOf(panel)).toContain("Kein FloßWähle eine Ware");
		expect(() => buttonIn(panel, "Nahrung")).toThrow();
		press(buttonIn(panel, "Tuch"));
		expect(sim.commands).toEqual([
			{ kind: "loadRafts", a: 30, b: WARES.indexOf("cloth"), c: 0 },
		]);
	});

	it("puts the chosen ware away with a second click", () => {
		const panel = panelOf(landing, { sites: cloth() });
		expect(buttonIn(panel, "Tuch").attributes["aria-pressed"]).toBe("true");
		press(buttonIn(panel, "Tuch"));
		expect(sim.commands).toEqual([{ kind: "loadRafts", a: 30, b: -1, c: 10 }]);
	});

	it("keeps a reserve in steps of ten", () => {
		const panel = panelOf(landing, { sites: cloth() });
		expect(textOf(panel)).toContain("Bleibt im Lager");
		press(buttonIn(panel, "10 mehr behalten"));
		press(buttonIn(panel, "10 weniger behalten"));
		expect(sim.commands.map(({ c }) => c)).toEqual([20, 0]);
		const none = panelOf(landing, { sites: cloth({ reserve: 0 }) });
		const less = buttonIn(none, "10 weniger behalten");
		expect(less.attributes["aria-disabled"]).toBe("true");
		press(less);
		expect(sim.commands).toHaveLength(2);
	});

	const say = (stock: number, part: Parameters<typeof site>[0] = {}) =>
		textOf(panelOf(landing, { stock: { cloth: stock }, sites: cloth(part) }));

	it("tells load, departure and what it brings", () => {
		// 16 above the reserve: a raft carries whole tens.
		const text = say(26, { raftProgress: 1 / 3 });
		expect(text).toContain("10 von 20 an Bordfährt in 1:20");
		expect(text).toContain("+88 Münzen30 Sekunden nach der Abfahrt");
		expect(say(90, { raftProgress: 0.5 })).toContain("+176 Münzen");
		expect(say(90)).toContain("20 von 20 an Bordfährt gleich ab");
	});

	it("tells why no raft leaves", () => {
		expect(say(14)).toContain("4 von 20 bereitfährt ab 10");
		expect(say(10)).toContain("0 von 20 bereitkein Tuch über 10");
		expect(say(90, { riverTiles: -1 })).toContain(
			"Kein FloßHier trägt das Wasser kein Floß",
		);
	});

	it("tells of the raft that is on its way", () => {
		const text = textOf(
			panelOf(landing, {
				stock: { cloth: 40 },
				sites: cloth({ raftProgress: 0.125 }),
				rafts: [raft()],
			}),
		);
		expect(text).toContain("Floß unterwegsnächstes in 1:45");
	});
});

describe("news of the rafts", () => {
	const landing = building({ id: 30, kind: "landing" });
	const told = () => match.news.current(0);

	it("tell when it casts off and what it brought", () => {
		panelOf(landing);
		panelOf(landing, { rafts: [raft()] });
		expect(told()).toMatchObject({
			tone: "info",
			text: "Dein Floß ist abgefahren.",
			place: { x: 30, y: 40 },
		});
		panelOf(landing, { rafts: [raft({ ticksLeft: 1 })] });
		panelOf(landing);
		expect(told()).toMatchObject({
			tone: "success",
			text: "Das Floß brachte 176 Münzen.",
		});
	});

	it("say nothing about those of the enemy", () => {
		panelOf(landing);
		panelOf(landing, { rafts: [raft({ owner: 1 })] });
		panelOf(landing);
		expect(told()).toBeNull();
	});
});

describe("introduction", () => {
	it("mentions the smithy once after the first squad, and counts no step for it", () => {
		sim = new FakeSim();
		match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions: tradeDefinitions,
			guide: true,
			now: () => 0,
		});
		const own = (["woodcutter", "fisher", "house", "barracks"] as const).map(
			(kind, i) => building({ id: 60 + i, kind }),
		);
		sim.send(tradeSnapshot({}, { buildings: [...castles, ...own] }));
		expect(match.guide?.current).toBe("squad");
		expect(match.news.current(0)).toBeNull();
		const squads = [squad()];
		const march = () =>
			sim.send(tradeSnapshot({}, { buildings: [...castles, ...own], squads }));
		march();
		expect(match.news.current(0)?.text).toBe(
			"Eine Schmiede macht Waffen für neue Trupps. Was fehlt, steht oben unter „Waren“.",
		);
		match.news.close();
		march();
		expect(match.news.current(0)).toBeNull();
		expect(match.guide?.total).toBe(6);
	});
});

describe("explanations", () => {
	it("say when a raft and when the market pays", () => {
		match.explainBuilding("landing", 0, 0);
		expect(match.explanation?.text).toContain(
			"Lohnt sich für Tuch und für volle Lager",
		);
		match.closeExplanation();
		match.explainBuilding("market", 0, 0);
		expect(match.explanation?.text).toContain(
			"Lohnt sich, wenn dir eine Ware fehlt",
		);
	});
});
