import { describe, expect, it } from "vitest";
import { h, textOf } from "../../src/ui/vdom";

describe("h", () => {
	it("keeps places of missing children, so later ones stay the same element", () => {
		const node = h("div", {}, null, h("b", {}, "x"), false, 3);
		expect(node.children).toHaveLength(4);
		expect(textOf(node)).toBe("x3");
	});

	it("flattens lists", () => {
		expect(textOf(h("ul", {}, [h("li", {}, "a"), h("li", {}, "b")]))).toBe(
			"ab",
		);
	});
});
