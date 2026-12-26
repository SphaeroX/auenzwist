/** Panel of a building, point by point as on the board `DeskBuilding`. */
import { beforeEach, describe, expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { buildBand } from "../../src/ui/parts/build-bar";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { dialog } from "../../src/ui/parts/dialogs";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
} from "../support/state";

let sim: FakeSim;
let match: Match;

const every = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(every)];
const buttonOf = (node: VNode, text: string) =>
	every(node).find(
		(part) => part.tag === "button" && textOf(part).startsWith(text),
	);
const isBlocked = (node: VNode, text: string) =>
	buttonOf(node, text)?.attributes["aria-disabled"] === "true";
const show = (part: Parameters<typeof building>[0]) => {
	const one = building({ id: 10, ...part });
	sim.send(snapshot({ buildings: [...castles, one] }));
	return one;
};

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	sim.send(snapshot());
});

describe("panel of a building", () => {
	it("always has Vorrang and Abreißen, blocked where they make no sense", () => {
		const [castle] = castles;
		if (!castle) throw new Error("no castle");
		const panel = buildingPanel(match, { ...castle, maxWorkers: 0 });
		expect(isBlocked(panel, "Vorrang")).toBe(true);
		expect(isBlocked(panel, "Abreißen")).toBe(true);
		const woodcutter = show({ kind: "woodcutter", maxWorkers: 2 });
		const other = buildingPanel(match, woodcutter);
		expect(isBlocked(other, "Vorrang")).toBe(false);
		expect(isBlocked(other, "Abreißen")).toBe(false);
	});

	it("tells how long two men still build, and what is missing without them", () => {
		const { buildSeconds } = match.definition("woodcutter");
		const site = show({ kind: "woodcutter", progress: 0.5, workers: 2 });
		const seconds = String(Math.ceil(buildSeconds / 2)).padStart(2, "0");
		expect(textOf(buildingPanel(match, site))).toContain(
			`Im Bau, noch 0:${seconds}`,
		);
		const idle = show({ kind: "woodcutter", progress: 0.5, workers: 0 });
		expect(textOf(buildingPanel(match, idle))).not.toContain("noch 0:");
	});

	it("explains the building from its name field and closes it again", () => {
		match.explainBuilding("woodcutter", 5, 6);
		expect(match.explanation).toMatchObject({
			title: "Holzfäller",
			x: 5,
			y: 6,
			stays: true,
		});
		expect(match.explanation?.text).toContain("Arbeitsplätze");
		match.explainBuilding("woodcutter", 5, 6);
		expect(match.explanation).toBeNull();
	});

	it("asks with its name, what will be missing and what comes back", () => {
		show({ kind: "woodcutter" });
		match.setDialog({ type: "demolish", id: 10 });
		const question = dialog(match);
		if (!question) throw new Error("no question");
		const { wood } = match.definition("woodcutter").cost;
		expect(textOf(question)).toContain("Holzfäller abreißen?");
		expect(textOf(question)).toContain(
			"Hier wird dann kein Holz mehr geschlagen.",
		);
		expect(textOf(question)).toContain(`${Math.floor(wood / 2)} Holz`);
		expect(buttonOf(question, "Holzfäller behalten")).toBeDefined();
	});
});

it("names the building on the button that builds it", () => {
	match.act("openBuild");
	match.chooseBuilding("woodcutter");
	expect(buttonOf(buildBand(match), "Holzfäller bauen")).toBeDefined();
});
