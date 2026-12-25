/** The start page plays on a new land that others can play again. */
import { describe, expect, it } from "vitest";
import { readPageOptions } from "../../src/ui/page-options";
import { startScreen } from "../../src/ui/screens";
import type { VNode } from "../../src/ui/vdom";

const words = (node: VNode | string | null | false): string =>
	!node
		? ""
		: typeof node === "string"
			? node
			: node.children.map(words).join(" ");

describe("the land of a match", () => {
	it("can be chosen in the address", () => {
		expect(readPageOptions("?seed=7&size=256")).toEqual({
			seed: 7,
			land: { size: 256, seats: 2 },
		});
		expect(readPageOptions("?size=128&seats=4")).toEqual({
			land: { size: 128, seats: 4 },
		});
	});

	it("ignores lands that do not exist", () => {
		expect(readPageOptions("?size=96")).toEqual({});
		expect(readPageOptions("?size=256&seats=5")).toEqual({});
		expect(readPageOptions("?size=large")).toEqual({});
	});

	it("is named on the start page", () => {
		const page = (size: 128 | 256) =>
			startScreen(
				{
					difficulty: "easy",
					seed: 48213,
					guide: true,
					showsKeys: false,
					land: { size, seats: 2 },
				},
				{ change: () => {}, play: () => {} },
			)
				.map(words)
				.join(" ");
		expect(page(128)).toContain("Gegen Sturmhut, leicht, kleine Karte");
		expect(page(256)).toContain("Gegen Sturmhut, leicht, große Karte");
	});
});
