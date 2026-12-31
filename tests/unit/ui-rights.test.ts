/** Market rights in the running match: tab, map, news, advice and the crests on the map. */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type MarketRight,
	type MarketRights,
	RIGHT_TAKING_TICKS,
	RIGHT_TERM_TICKS,
	type Snapshot,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { drawMap } from "../../src/ui/minimap";
import { guidePanel } from "../../src/ui/parts/guide-panel";
import { mapPanel } from "../../src/ui/parts/map-panel";
import { newsBar } from "../../src/ui/parts/news";
import { holderOf, newsOf, standingOf, termOf } from "../../src/ui/rights";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { createMap, definitions, snapshot } from "../support/state";

afterEach(() => vi.unstubAllGlobals());

const FREE: MarketRight = {
	owner: null,
	claimant: null,
	progress: 0,
	isContested: false,
};
const of = (owner: number, part: Partial<MarketRight> = {}): MarketRight => ({
	...FREE,
	owner,
	...part,
});
const rights = (
	markets: MarketRight[] = [FREE, FREE, FREE],
	held: [number, number] = [0, 0],
	isOpen = true,
): MarketRights => ({ isOpen, markets, held });
/** Steps after which so many seconds are left. */
const left = (seconds: number) => RIGHT_TERM_TICKS - seconds * 10;
const almost = (seconds: number) => RIGHT_TAKING_TICKS - seconds * 10;

const MARKETS = [
	{ x: 50, y: 40 },
	{ x: 20, y: 30 },
	{ x: 60, y: 70 },
];

function begun({ guide = false } = {}) {
	const sim = new FakeSim();
	const world = new FakeWorld();
	const clock = { now: 0 };
	const match = new Match({
		sim,
		world,
		map: { ...createMap(), markets: MARKETS },
		definitions,
		guide,
		now: () => clock.now,
		houses: { own: "binsenfurt", foe: "sturmhut" },
	});
	const send = (given: MarketRights, part: Partial<Snapshot> = {}) =>
		sim.send(snapshot({ rights: given, ...part }));
	return { sim, world, match, clock, send };
}

const all = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];
const byClass = (node: VNode, name: string) =>
	all(node).find(({ attributes }) =>
		String(attributes.class ?? "")
			.split(" ")
			.includes(name),
	);
const pictures = (node: VNode | undefined) =>
	node
		? all(node).flatMap(
				({ attributes }) =>
					/([\w-]+)\.svg/.exec(String(attributes.src))?.[1] ?? [],
			)
		: [];

const FOE_ALL = rights([of(1), of(1), of(1)], [0, left(460)]);
const OWN_ALL = rights([of(0), of(0), of(0)], [left(460), 0]);

describe("the tab of the market rights", () => {
	const danger = of(0, { claimant: 1, progress: almost(32) });
	const taking = { ...FREE, claimant: 0, progress: almost(32) };
	const both = { ...danger, isContested: true };
	it.each([
		[
			"the opponent holds all",
			FOE_ALL,
			"Sturmhut hält alle Märkte: noch 7:40",
			"crest-sturmhut",
			true,
		],
		[
			"the player holds all, even while one is in danger",
			rights([danger, of(0), of(0)], [left(460), 0]),
			"Du hältst alle Märkte: noch 7:40",
			"crest-binsenfurt",
			false,
		],
		[
			"the opponent takes a market",
			rights([taking, danger, of(1)]),
			"Westmarkt in Gefahr: noch 0:32",
			"trade-market",
			true,
		],
		[
			"the player takes a market",
			rights([both, taking, of(1)]),
			"Westmarkt: noch 0:32",
			"trade-market",
			false,
		],
		[
			"both stand there",
			rights([of(0), both, FREE]),
			"Westmarkt umkämpft",
			"trade-market",
			false,
		],
		[
			"nothing moves",
			rights([of(0), of(1), FREE]),
			"Märkte: du 1, Sturmhut 1",
			"trade-market",
			false,
		],
		[
			"the opponent takes a free one",
			rights([{ ...FREE, claimant: 1, progress: 9 }, FREE, FREE]),
			"Märkte: du 0, Sturmhut 0",
			"trade-market",
			false,
		],
	])("tells that %s", (_, given, text, sign, warns) => {
		const { match, world, send } = begun();
		send(given);
		const tab = byClass(newsBar(match, world, 0), "azs-match-tab");
		expect(tab && textOf(tab)).toBe(`${text}K`);
		expect(pictures(tab)).toEqual([sign]);
		const isWarning = String(tab?.attributes.class).includes("--warn");
		expect(isWarning).toBe(warns);
	});

	it("names the market with the shortest time, in the order of the markets", () => {
		const { markets } = rights();
		const at = (progress: number) => of(0, { claimant: 1, progress });
		const two = rights([markets[0] ?? FREE, at(100), at(200)]);
		expect(standingOf(two)).toMatchObject({ kind: "danger", market: 2 });
		const equal = rights([FREE, at(200), at(200)]);
		expect(standingOf(equal)).toMatchObject({ kind: "danger", market: 1 });
	});

	it("rounds the rest up, so that it never tells 0:00 too early", () => {
		const { match, world, send } = begun();
		send(rights([of(0), of(0), of(0)], [RIGHT_TERM_TICKS - 1, 0]));
		expect(textOf(newsBar(match, world, 0))).toContain("noch 0:01");
	});

	it("is there from the end of the peace on, but not beside the map", () => {
		const { match, world, send } = begun();
		const tab = () => byClass(newsBar(match, world, 0), "azs-match-tab");
		send(rights(undefined, undefined, false));
		expect(tab()).toBeUndefined();
		send(rights());
		const shown = tab();
		if (!shown) throw new Error("no tab");
		expect(shown.attributes["data-opens"]).toBe("map");
		(shown.attributes.onClick as () => void)();
		expect(match.overlay).toBe("map");
		expect(tab()).toBeUndefined();
	});

	it("is missing in a match without this rule", () => {
		const { sim, match, world } = begun();
		sim.send(snapshot());
		expect(byClass(newsBar(match, world, 0), "azs-match-tab")).toBeUndefined();
	});
});

describe("the map", () => {
	const panel = (given: MarketRights) => {
		const { match, world, send } = begun();
		send(given);
		return mapPanel(match, world, { marker: null });
	};

	it.each([
		["Sturmhut hält alle drei. Noch 7:40.", FOE_ALL, true],
		["Du hältst alle drei. Noch 7:40.", OWN_ALL, false],
		[
			"Deine Frist ruht bei 7:40.",
			rights([of(0), of(1), of(0)], [left(460), 0]),
			false,
		],
		[
			"Die Frist von Sturmhut ruht bei 7:40.",
			rights([of(0), of(1), of(1)], [10, left(460)]),
			false,
		],
		[
			"Marktrechte gibt es erst nach dem Frieden.",
			rights(undefined, undefined, false),
			false,
		],
	])("tells: %s", (text, given, warns) => {
		const node = byClass(panel(given), "azs-match-term");
		expect(node && textOf(node)).toBe(text);
		expect(pictures(node)).toEqual(warns ? ["warning"] : []);
	});

	it("tells no term where nobody ever held all three", () => {
		const node = panel(rights([of(0), of(1), FREE]));
		expect(byClass(node, "azs-match-term")).toBeUndefined();
	});

	it("lists the three markets with crest and house, or free", () => {
		const list = byClass(
			panel(rights([of(0), of(1), FREE])),
			"azs-game-rechte",
		);
		const entries = list ? all(list).filter(({ tag }) => tag === "li") : [];
		expect(entries.map(textOf)).toEqual([
			"BrückenmarktBinsenfurt",
			"WestmarktSturmhut",
			"Furtmarktfrei",
		]);
		expect(pictures(list)).toEqual(["crest-binsenfurt", "crest-sturmhut"]);
	});

	it("explains both ways to win", () => {
		expect(textOf(panel(rights()))).toContain(
			"Stehst du 45 Sekunden allein an einem Markt, gehört dir sein Marktrecht. Du gewinnst, wenn die Marktburg von Sturmhut fällt oder du alle drei Marktrechte insgesamt zehn Minuten hältst.",
		);
	});

	it("does not speak of rights in a match without this rule", () => {
		const { sim, match, world } = begun();
		sim.send(snapshot());
		const node = mapPanel(match, world, { marker: null });
		expect(textOf(node)).not.toContain("Marktrecht");
	});
});

describe("the crests on the map", () => {
	it("stand at every market that is held", () => {
		const places: { name: string; x: number; y: number }[] = [];
		const known: Record<string, unknown> = {
			measureText: () => ({ width: 40 }),
			drawImage: (image: { name: string }, x: number, y: number) =>
				places.push({ name: image.name, x, y }),
		};
		const context = new Proxy(known, {
			get: (from, name: string) => from[name] ?? (() => undefined),
			set: (from, name: string, value) => {
				from[name] = value;
				return true;
			},
		});
		vi.stubGlobal("window", { devicePixelRatio: 1 });
		vi.stubGlobal("document", { documentElement: {} });
		vi.stubGlobal("getComputedStyle", () => ({
			getPropertyValue: (token: string) => token,
		}));
		const crest = (name: string) => ({
			name,
			complete: true,
			naturalWidth: 240,
			naturalHeight: 280,
		});
		const canvas = { clientWidth: 448, width: 448, getContext: () => context };
		drawMap(
			canvas as unknown as HTMLCanvasElement,
			{ name: "land" } as unknown as HTMLCanvasElement,
			{ ...createMap(), markets: MARKETS },
			{
				snapshot: snapshot({
					buildings: [],
					rights: rights([of(1), FREE, of(0)]),
				}),
				sizeOf: () => 2,
				selectedSquads: new Set(),
				groups: [],
				riverName: null,
				crests: [crest("own"), crest("other")] as unknown as HTMLImageElement[],
				view: [],
				marker: null,
			},
		);
		const crests = places.filter(({ name }) => name !== "land");
		expect(crests.map(({ name }) => name)).toEqual(["other", "own"]);
		for (const [i, market] of [MARKETS[0], MARKETS[2]].entries()) {
			const { x = 0, y = 0 } = crests[i] ?? {};
			const scale = 448 / 96;
			const way = Math.hypot(
				x + 11 - (market?.x ?? 0) * scale,
				y + 13 - (market?.y ?? 0) * scale,
			);
			expect(way).toBeLessThan(40);
		}
	});
});

describe("the news of the market rights", () => {
	it("come once at every change", () => {
		const free = rights();
		expect(newsOf(rights(undefined, undefined, false), free)).toEqual([
			{ kind: "open" },
		]);
		expect(newsOf(free, free)).toEqual([]);
		const mine = rights([FREE, of(0), FREE]);
		const his = rights([FREE, of(1), FREE]);
		expect(newsOf(free, mine)).toEqual([{ kind: "won", market: 1 }]);
		expect(newsOf(his, mine)).toEqual([{ kind: "won", market: 1 }]);
		expect(newsOf(mine, his)).toEqual([{ kind: "lost", market: 1 }]);
		expect(newsOf(free, his)).toEqual([{ kind: "taken", market: 1 }]);
		const before = rights([of(1), of(0), of(1)], [0, 40]);
		expect(newsOf(before, rights([of(1), of(1), of(1)], [0, 40]))).toEqual([
			{ kind: "foeAll", ticks: RIGHT_TERM_TICKS - 40 },
		]);
		expect(newsOf(undefined, his)).toEqual([]);
	});

	const message = (before: MarketRights, next: MarketRights) => {
		const { match, send, clock } = begun();
		send(before);
		send(next);
		const { text, tone, place } = match.news.current(clock.now) ?? {};
		return { text, tone, place };
	};
	const west = { x: 20.5, y: 30.5 };

	it.each([
		[
			"open",
			rights(undefined, undefined, false),
			rights(),
			"info",
			"Die Märkte sind frei. Wer 45 Sekunden allein an einem steht, hält sein Marktrecht.",
			null,
		],
		[
			"won",
			rights(),
			rights([FREE, of(0), FREE]),
			"success",
			"Das Marktrecht am Westmarkt gehört dir.",
			west,
		],
		[
			"lost",
			rights([FREE, of(0), FREE]),
			rights([FREE, of(1), FREE]),
			"warning",
			"Sturmhut hat dir das Marktrecht am Westmarkt genommen.",
			west,
		],
		[
			"taken",
			rights(),
			rights([FREE, of(1), FREE]),
			"info",
			"Sturmhut hält nun das Marktrecht am Westmarkt.",
			west,
		],
		[
			"foeAll",
			rights([of(1), of(0), of(1)], [0, left(460)]),
			FOE_ALL,
			"warning",
			"Sturmhut hält alle drei Marktrechte. Nimm ihm eines, sonst gewinnt er in 7:40.",
			null,
		],
	])("have a sentence: %s", (_, before, next, tone, text, place) => {
		expect(message(before, next)).toEqual({ text, tone, place });
	});

	it("wait until the end of the peace is told", () => {
		const { match, send, clock } = begun();
		const letter = {
			isOpen: false,
			from: 1,
			house: "sturmhut",
			arrivedTick: 1,
			endTick: 9,
			answer: "accept",
			hasGrace: true,
			isTruce: true,
		} as const;
		send(rights(undefined, undefined, false), { tick: 8, letter });
		send(rights(), { tick: 9, letter: { ...letter, isTruce: false } });
		expect(match.news.current(0)?.text).toContain("Der Friede ist vorbei.");
		clock.now = 9001;
		expect(match.news.current(9001)?.text).toContain("Die Märkte sind frei.");
	});

	it("say nothing about a match that is decided", () => {
		const { match, send } = begun();
		send(rights([of(1), of(0), of(1)]));
		send(FOE_ALL, { winner: 1 });
		expect(match.news.current(0)).toBeNull();
	});
});

describe("the advice of the introduction", () => {
	it("comes when the markets are free and goes with the first right", () => {
		const { match, send } = begun({ guide: true });
		const text = () => {
			const panel = guidePanel(match);
			return panel ? textOf(panel) : "";
		};
		send(rights(undefined, undefined, false), { tick: 10 });
		expect(text()).toContain("1 von 6");
		send(rights(), { tick: 11 });
		expect(text()).toContain("Rat für die Fehde");
		expect(text()).toContain("Halte die drei Märkte");
		expect(text()).toContain(
			"Es gibt noch einen Weg zum Sieg: Halte alle drei Märkte. Wo sie liegen, zeigt die Karte (K).",
		);
		send(rights([of(0), FREE, FREE]), { tick: 12 });
		expect(text()).toContain("1 von 6");
	});

	it("makes room for the steps after two minutes and does not come back", () => {
		const { match, send } = begun({ guide: true });
		send(rights(undefined, undefined, false), { tick: 10 });
		send(rights(), { tick: 11 });
		expect(match.guide?.topic).toBe("rights");
		expect(match.guide?.isAdvice).toBe(true);
		send(rights(), { tick: 11 + 1200 });
		expect(match.guide?.topic).toBe("woodcutter");
		match.restartGuide();
		send(rights(), { tick: 11 + 1201 });
		expect(match.guide?.topic).toBe("woodcutter");
	});
});

describe("who holds the markets", () => {
	it("is one house or nobody", () => {
		expect(holderOf(undefined)).toBeNull();
		expect(holderOf(rights())).toBeNull();
		expect(holderOf(rights([of(0), of(1), of(0)]))).toBeNull();
		expect(holderOf(FOE_ALL)).toBe(1);
		expect(holderOf(OWN_ALL)).toBe(0);
	});

	it("shows the term that is nearer to its end while both rest", () => {
		const given = rights([of(0), of(1), of(0)], [300, 200]);
		expect(termOf(given)).toMatchObject({ kind: "rests", owner: 0 });
	});
});
