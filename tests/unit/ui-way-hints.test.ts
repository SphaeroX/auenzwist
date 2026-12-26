/** What the page tells about ways: whom they help, when, and that a building can cut them. */
import { beforeEach, describe, expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { stretchPanel } from "../../src/ui/parts/stretch-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
} from "../support/state";
import { answers, FakeWaySim, stretch, WayWorld } from "../support/way-fakes";

let sim: FakeWaySim;
let world: WayWorld;
let match: Match;

beforeEach(() => {
	sim = new FakeWaySim();
	world = new WayWorld();
	const now = () => 0;
	const map = createMap();
	match = new Match({ sim, world, map, definitions, guide: false, now });
	sim.send(snapshot({ tick: 60 }));
});

const every = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(every)];

describe("a building on a way", () => {
	const place = async (x: number, y: number) => {
		match.hover(x * 10, y * 10);
		await answers();
		return textOf(buildBand(match));
	};
	beforeEach(() => {
		match.act("openBuild");
		match.chooseBuilding("house");
	});

	it("is announced for built and trodden ways before it is built", async () => {
		sim.change({ stretches: [stretch()], trails: [[{ x: 50, y: 60 }]] });
		const warning = "Guter Platz, verbaut aber einen Weg.";
		// A house takes two tiles by two around the pointer.
		expect(await place(32, 41)).toContain(warning);
		expect(await place(32, 40)).toContain(warning);
		expect(await place(51, 61)).toContain(warning);
		expect(match.previewBlock).toBeNull();
	});

	it("is not announced beside a way", async () => {
		sim.change({ stretches: [stretch()], trails: [[{ x: 50, y: 60 }]] });
		for (const [x, y] of [
			[32, 42],
			[32, 39],
			[36, 41],
			[52, 60],
		] as const) {
			const text = await place(x, y);
			expect(text).toContain("Guter Platz.");
			expect(text).not.toContain("verbaut");
		}
	});

	it("is named in the panel of the way it cuts", () => {
		const cut = "Unterbrochen, ein Gebäude steht darauf";
		expect(textOf(stretchPanel(match, stretch()))).not.toContain(cut);
		const house = building({ kind: "house", x: 34, y: 39 });
		sim.send(snapshot({ tick: 60, buildings: [...castles, house] }));
		const panel = textOf(stretchPanel(match, stretch()));
		expect(panel).toContain(cut);
		expect(panel).not.toContain("Hier geht es schneller voran");
	});
});

it("does not praise a way that is still being built", () => {
	sim.send(snapshot({ tick: 20 }));
	const panel = textOf(stretchPanel(match, stretch()));
	expect(panel).toContain("Noch im Bau, erst fertig geht es hier schneller");
	expect(panel).not.toContain("Hier geht es schneller voran");
});

describe("the first piece", () => {
	const lay = async () => {
		match.act("openBuild");
		match.chooseLine("way");
		await answers();
		return match.line?.plan?.tiles ?? [];
	};

	it("lies in full view, not only with both ends", async () => {
		// A tower hides a narrow strip of every row in the middle of the picture.
		const isHidden = (x: number) => Math.floor(x / 10) === 12;
		world.pick = (x, y) =>
			isHidden(x)
				? { type: "building", id: 1, x: x / 10, y: y / 10 }
				: { type: "ground", x: x / 10, y: y / 10 };
		const tiles = await lay();
		expect(tiles).toHaveLength(5);
		expect(tiles.map(({ x }) => x)).not.toContain(12);
	});

	it("lies before the castle rather than behind it", async () => {
		// As near above as below in the picture; the viewer stands below.
		sim.spotAt = ({ y }) => (Math.abs(y - 62) < 5 ? "blocked" : "new");
		const tiles = await lay();
		expect(tiles[0]?.y).toBeGreaterThan(62);
	});
});

it("tells whom a way helps and where it should lead", async () => {
	match.act("openBuild");
	const tile = every(buildBand(match)).find(
		({ attributes }) => attributes["data-kind"] === "way",
	);
	const title = String(tile?.attributes.title);
	expect(title).toContain("Träger und Trupps");
	expect(title).toContain("Burgtor");
	match.chooseLine("way");
	await answers();
	expect(textOf(buildBand(match))).toContain(
		"Freie Strecke, Träger und Trupps gehen hier schneller.",
	);
});
