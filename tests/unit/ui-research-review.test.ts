/** What a review found in the window of the research: held keys, double presses, the letter below it. */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import type { GameEvent, Snapshot } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { messageBar } from "../../src/ui/parts/news";
import { researchWindow } from "../../src/ui/parts/research-window";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every, having, press } from "../support/match-pages";
import {
	desk,
	researchDefinitions,
	researchSnapshot,
} from "../support/research-state";
import { createMap } from "../support/state";

const ARRIVED = 4500;
const END = ARRIVED + 900;

let sim: FakeSim;
let match: Match;

const at = (tick: number, part: Partial<Snapshot> = {}): Snapshot => ({
	...researchSnapshot({}, { buildings: [desk()] }),
	tick,
	...part,
});

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: researchDefinitions,
		guide: false,
		now: () => 0,
	});
	sim.send(at(ARRIVED - 1));
	match.act("toggleResearch");
	match.research?.choose("smithcraft");
});

const page = (): VNode => {
	if (!match.research) throw new Error("no research");
	return researchWindow(match, match.research);
};
const go = () => {
	const [button] = having(page(), "data-go", true);
	if (!button) throw new Error("no button");
	return button;
};
/** Whether the browser would still click what has the focus. */
const clicks = (key: string, repeat: boolean) => {
	let isPrevented = false;
	const event = { key, repeat, preventDefault: () => (isPrevented = true) };
	const handler = page().attributes.onKeydown as
		| ((event: unknown) => void)
		| undefined;
	handler?.(event);
	return !isPrevented;
};

describe("coins", () => {
	it("are not spent by a key that is held down", () => {
		expect(clicks("Enter", true)).toBe(false);
		expect(clicks("Enter", false)).toBe(true);
		expect(clicks("Tab", true)).toBe(true);
	});

	it("are asked for once, however fast the button is pressed", async () => {
		let answer = (_: "ok" | "notEnoughGoods") => {};
		const asked: unknown[] = [];
		sim.command = (command) => {
			asked.push(command);
			return new Promise((resolve) => {
				answer = resolve;
			});
		};
		press(go());
		press(go());
		expect(asked).toHaveLength(1);
		// After a refusal the player may try again.
		answer("notEnoughGoods");
		await new Promise((resolve) => setTimeout(resolve));
		press(go());
		expect(asked).toHaveLength(2);
	});
});

describe("a letter that comes while the window is open", () => {
	const arrive = () => {
		const event: GameEvent = {
			kind: "feudLetter",
			owner: 1,
			x: 80,
			y: 30,
			a: 0,
		} as GameEvent;
		sim.send(
			at(ARRIVED, {
				events: [event],
				letter: {
					isOpen: true,
					from: 1,
					house: match.houses.foe,
					arrivedTick: ARRIVED,
					endTick: END,
					answer: null,
					hasGrace: true,
					isTruce: true,
				},
			}),
		);
	};
	const bar = () => messageBar(match, 0);

	it("is told and waits as a tab with its time", () => {
		expect(textOf(bar())).toBe("");
		arrive();
		expect(match.state).toBe("Z8");
		const text = textOf(bar());
		expect(text).toContain("Fehdebrief: noch 3 Tage");
		expect(text).toContain("Ein Fehdebrief von Sturmhut ist da.");
	});

	it("opens from there and closes the research; L does nothing here, so it is not named", () => {
		arrive();
		const tab = buttonIn(bar(), /^Fehdebrief: noch 3 Tage$/);
		expect(tab.attributes["aria-keyshortcuts"]).toBeUndefined();
		press(tab);
		expect(match.overlay).toBe("letter");
		expect(match.research?.isOpen).toBe(false);
	});
});

describe("the mouse", () => {
	it("reaches the window: between the controls the layer lets it through", () => {
		const css = readFileSync("src/ui/styles/app.css", "utf8");
		const [, list = ""] = /\.ui-layer\s+:is\(([^{]*)\)\s*\{/.exec(css) ?? [];
		const [name = ""] = String(page().attributes.class).split(" ");
		expect(list.split(",").map((part) => part.trim())).toContain(`.${name}`);
		expect(every(page()).length).toBeGreaterThan(50);
	});
});
