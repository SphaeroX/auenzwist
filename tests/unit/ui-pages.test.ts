/** Pages around the match, as in the approved panel "States". */
import { describe, expect, it, vi } from "vitest";
import { loadingScreen, unsupportedScreen } from "../../src/ui/screens";
import { textOf, type VNode } from "../../src/ui/vdom";

const all = (nodes: (VNode | string)[]): VNode[] =>
	nodes.flatMap((node) =>
		typeof node === "string" ? [] : [node, ...all(node.children)],
	);

describe("page while loading", () => {
	it("can be left with a button", () => {
		const cancel = vi.fn();
		const buttons = all(loadingScreen(cancel)).filter(
			({ tag }) => tag === "button",
		);
		expect(buttons.map(textOf)).toEqual(["Abbrechen"]);
		expect(buttons[0]?.attributes.onClick).toBe(cancel);
	});
});

describe("page for browsers without graphics", () => {
	it("shows the sign for errors beside the title", () => {
		const heads = all(unsupportedScreen(() => {})).filter(({ children }) =>
			children.some((child) => typeof child === "object" && child.tag === "h1"),
		);
		const signs = heads
			.flatMap(({ children }) => all(children))
			.filter(({ tag }) => tag === "img")
			.map(({ attributes }) => String(attributes.src));
		expect(signs.some((source) => source.endsWith("/icons/error.svg"))).toBe(
			true,
		);
	});
});
