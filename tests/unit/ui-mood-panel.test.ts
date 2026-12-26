/** Window with the reasons of the mood, hints in the header and news of coming and going. */
import { beforeEach, describe, expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { header } from "../../src/ui/parts/header";
import { moodPanel } from "../../src/ui/parts/mood-panel";
import { newsBar } from "../../src/ui/parts/news";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { folkDefinitions, folkSnapshot, parts } from "../support/folk-state";
import { createMap, snapshot } from "../support/state";

let sim: FakeSim;
let match: Match;
let now: number;

const every = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(every)];
const having = (node: VNode, name: string, value: unknown) =>
	every(node).filter((part) => part.attributes[name] === value);
const press = (node: VNode | undefined) =>
	(node?.attributes.onClick as (() => void) | undefined)?.();
const moodButton = () => {
	const [found] = having(header(match), "data-opens", "mood");
	if (!found) throw new Error("no button for the mood");
	return found;
};
const panel = () => {
	const shown = moodPanel(match);
	if (!shown) throw new Error("no window");
	return shown;
};
const told = () => match.news.current(now);

beforeEach(() => {
	now = 0;
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: folkDefinitions,
		guide: false,
		now: () => now,
	});
});

describe("window of the mood", () => {
	const state = {
		parts: parts({ variety: 14, supplies: 6, tavern: 8, water: 2 }),
		onTable: ["fish", "vegetables"] as const,
	};

	it("opens from the header and closes there, with Escape and with its cross", () => {
		sim.send(folkSnapshot(state));
		expect(moodButton().attributes["aria-expanded"]).toBe("false");
		expect(moodButton().attributes["aria-label"]).toBe(
			"Stimmung: 80 Prozent, Gründe zeigen",
		);
		press(moodButton());
		expect(match.overlay).toBe("mood");
		expect(moodButton().attributes["aria-expanded"]).toBe("true");
		press(moodButton());
		expect(match.overlay).toBeNull();
		press(moodButton());
		match.act("cancel");
		expect(match.overlay).toBeNull();
		press(moodButton());
		press(having(panel(), "aria-label", "Stimmung schließen")[0]);
		expect(match.overlay).toBeNull();
	});

	it("shows numbers that add up to the mood in the header", () => {
		sim.send(folkSnapshot(state));
		const table = every(panel()).find(({ tag }) => tag === "table");
		if (!table) throw new Error("no table");
		const rows = every(table).filter(({ tag }) => tag === "tr");
		const numbers = rows.map((row) =>
			Number(textOf(row.children[1] as VNode).replace("\u2212", "-")),
		);
		expect(rows.map((row) => textOf(row.children[0] as VNode))).toEqual([
			"Grundwert",
			"Fisch und Gemüse",
			"Die Schenke ist offen",
			"Volle Vorräte",
			"Übriges: Wasser",
			"Stimmung",
		]);
		expect(numbers).toEqual([50, 14, 8, 6, 2, 80]);
		expect(textOf(moodButton())).toContain("80 %");
	});

	it("writes a loss with a real minus sign", () => {
		sim.send(folkSnapshot({ parts: parts({ hunger: -27 }) }));
		expect(textOf(panel())).toContain("\u221227");
	});

	it("gets the focus on its title and names itself by it", () => {
		sim.send(folkSnapshot(state));
		const window = panel();
		const [title] = having(window, "data-overlay-focus", true);
		expect(title && textOf(title)).toBe("Stimmung 80 %");
		expect(window.attributes["aria-labelledby"]).toBe(title?.attributes.id);
		expect(window.attributes["data-overlay"]).toBe(true);
	});

	it("tells needs in words, not only in colours", () => {
		sim.send(folkSnapshot({ ...state, dryHomes: 1 }));
		const [needs] = having(panel(), "aria-label", "Bedürfnisse");
		expect(needs?.children.map((need) => textOf(need as VNode))).toEqual([
			"Essengut2 Speisen",
			"GeborgenheitmäßigWasser fehlt",
			"Geselligkeitmäßignur Schenke",
		]);
	});

	it("stays away without reasons from the simulation", () => {
		sim.send(snapshot());
		expect(moodPanel(match)).toBeNull();
	});

	it("leaves the news beside it in sight", () => {
		sim.send(folkSnapshot(state));
		match.toggleOverlay("mood");
		const bar = newsBar(match, new FakeWorld(), 0);
		expect(bar.attributes.class).toContain("ui-beside-mood");
	});
});

describe("hints in the header", () => {
	const tipOf = (name: string) => {
		const item = every(header(match)).find(({ tag, children: [button] }) => {
			return tag === "li" && button && textOf(button).endsWith(name);
		});
		return item ? textOf(item) : "";
	};

	it("tell how much there is of each food", () => {
		sim.send(
			folkSnapshot({
				larder: { fish: 62, vegetables: 48, cheese: 0 },
				castleStock: 17,
			}),
		);
		const tip = tipOf("Nahrung");
		for (const row of ["Fisch62", "Gemüse48", "Käse0", "Burgvorrat17"]) {
			expect(tip).toContain(row);
		}
		expect(tip).toContain("Dein Volk verbraucht 6 je Minute.");
		expect(tip).toContain("Verschiedene Speisen heben die Stimmung.");
	});

	it("tell how many workers are missing in the whole town", () => {
		sim.send(folkSnapshot({ missingWorkers: 3 }));
		expect(tipOf("Volk")).toContain("3 Arbeiter fehlen im Ort.");
		sim.send(folkSnapshot({ missingWorkers: 1 }));
		expect(tipOf("Volk")).toContain("1 Arbeiter fehlt im Ort.");
		sim.send(folkSnapshot({ missingWorkers: 0 }));
		expect(tipOf("Volk")).not.toContain("im Ort");
	});
});

describe("news of coming and going", () => {
	const left = { kind: "residentLeft", owner: 0, x: 12, y: 62, a: 0 } as const;

	it("warn before the first one leaves", () => {
		sim.send(folkSnapshot({ movement: "wavering" }));
		sim.send(folkSnapshot({ movement: "restless" }));
		expect(told()).toMatchObject({
			tone: "warning",
			text: "Bewohner wollen fortziehen.",
		});
	});

	it("tell of leaving once a minute, not for each one", () => {
		sim.send(folkSnapshot({ movement: "leaving" }, { events: [left] }));
		expect(told()).toMatchObject({
			tone: "warning",
			text: "Bewohner ziehen fort.",
		});
		match.news.close();
		now = 15_000;
		sim.send(folkSnapshot({ movement: "leaving" }, { events: [left] }));
		expect(told()).toBeNull();
		now = 61_000;
		sim.send(folkSnapshot({ movement: "leaving" }, { events: [left] }));
		expect(told()?.text).toBe("Bewohner ziehen fort.");
	});

	it("tell when people come again, but not whenever a bed becomes free", () => {
		sim.send(folkSnapshot({ movement: "arriving" }));
		sim.send(folkSnapshot({ movement: "full" }));
		sim.send(folkSnapshot({ movement: "arriving" }));
		expect(told()).toBeNull();
		sim.send(folkSnapshot({ movement: "wavering" }));
		sim.send(folkSnapshot({ movement: "arriving" }));
		expect(told()).toMatchObject({
			tone: "success",
			text: "Es ziehen wieder Bewohner zu.",
		});
	});

	it("do not repeat themselves when the mood sways", () => {
		sim.send(folkSnapshot({ movement: "wavering" }));
		sim.send(folkSnapshot({ movement: "arriving" }));
		match.news.close();
		now = 20_000;
		sim.send(folkSnapshot({ movement: "wavering" }));
		sim.send(folkSnapshot({ movement: "arriving" }));
		expect(told()).toBeNull();
	});
});
