/** The size of the map is chosen on the start page and remembered. Board: `DeskStartLand`. */
import { describe, expect, it } from "vitest";
import { type StartState, startScreen } from "../../src/ui/screens";
import { chosenStart, readStart, saveStart } from "../../src/ui/start-settings";
import { textOf, type VNode } from "../../src/ui/vdom";

const SMALL = { size: 128, seats: 2 } as const;
const LARGE = { size: 256, seats: 2 } as const;

const all = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];

function memory(text: string | null = null) {
	let kept = text;
	return {
		getItem: () => kept,
		setItem: (_: string, next: string) => {
			kept = next;
		},
	};
}

function page(first: Partial<StartState> = {}) {
	let state: StartState = {
		difficulty: "easy",
		seed: 5,
		guide: true,
		showsKeys: false,
		...first,
	};
	const nodes = () =>
		startScreen(state, {
			change: (part) => {
				state = { ...state, ...part };
			},
			play: () => {},
		}).flatMap(all);
	const answers = () =>
		nodes().find(
			({ attributes }) =>
				attributes.role === "group" && attributes["aria-labelledby"] === "land",
		)?.children as VNode[];
	return {
		answers: () => answers().map(textOf),
		chosen: () =>
			answers()
				.filter(({ attributes }) => attributes["aria-pressed"] === "true")
				.map(textOf),
		choose: (word: string) => {
			const button = answers().find((one) => textOf(one) === word);
			(button?.attributes.onClick as (() => void) | undefined)?.();
		},
		text: () => nodes().map(textOf).join(" "),
		state: () => state,
	};
}

describe("the field for the map", () => {
	it("offers both sizes, the small one at first", () => {
		const start = page();
		expect(start.answers()).toEqual(["kleine Karte", "große Karte"]);
		expect(start.chosen()).toEqual(["kleine Karte"]);
	});

	it("changes the choice and the words of the main button", () => {
		const start = page();
		start.choose("große Karte");
		expect(start.chosen()).toEqual(["große Karte"]);
		expect(start.state().land).toEqual(LARGE);
		expect(start.text()).toContain("Gegen Sturmhut, leicht, große Karte");
	});

	it("always chooses two seats, four are left to the address", () => {
		const start = page({ land: { size: 128, seats: 4 } });
		expect(start.chosen()).toEqual(["kleine Karte"]);
		start.choose("große Karte");
		expect(start.state().land).toEqual(LARGE);
	});
});

describe("the chosen map", () => {
	it("is remembered with the rest", () => {
		const storage = memory();
		const kept = readStart(storage);
		expect(kept.land).toBeUndefined();
		saveStart(storage, chosenStart(kept, kept, { land: LARGE }));
		expect(readStart(storage).land).toEqual(LARGE);
		saveStart(
			storage,
			chosenStart(readStart(storage), kept, { difficulty: "hard" }),
		);
		expect(readStart(storage)).toMatchObject({
			difficulty: "hard",
			land: LARGE,
		});
		saveStart(storage, chosenStart(kept, kept, { land: SMALL }));
		expect(readStart(storage).land).toEqual(SMALL);
	});

	it("is not overwritten by the land of the address", () => {
		const kept = { ...readStart(memory()), land: LARGE };
		const shown = { ...kept, land: { size: 128, seats: 4 } } as const;
		expect(chosenStart(kept, shown, { guide: false }).land).toEqual(LARGE);
	});

	it("survives nonsense", () => {
		for (const text of [
			'{"land":96}',
			'{"land":"256"}',
			'{"land":{"size":256,"seats":4}}',
			'{"land":null}',
			"{",
		]) {
			expect(readStart(memory(text)).land, text).toBeUndefined();
		}
	});
});
