/** The design values in the code are those of the design system. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Token {
	name: string;
	value: string | { light: string };
}

const design = JSON.parse(
	readFileSync("docs/design/auenzwist-design-system/tokens.json", "utf8"),
) as Record<string, { tokens?: Token[] }>;
const css = readFileSync("src/ui/styles/tokens.css", "utf8");

/** Spaces carry no meaning here; the design file writes `{ink}` for `var(--ink)`. */
const plain = (value: string) =>
	value
		.replace(/\{([\w-]+)\}/g, "var(--$1)")
		.replace(/\s+/g, "")
		.toLowerCase();

const inCode = new Map<string, string>();
for (const [, name = "", value = ""] of css.matchAll(
	/^\t--([\w-]+):([^;]+);/gm,
)) {
	inCode.set(name, plain(value));
}

const tokens = Object.values(design).flatMap(({ tokens = [] }) => tokens);

describe("design tokens", () => {
	it("cover colours, spacing, focus, transitions and icon sizes", () => {
		expect(tokens.length).toBeGreaterThan(40);
	});

	it.each(tokens.map((token) => [token.name, token] as const))(
		"%s has the approved value",
		(name, { value }) => {
			const wanted = typeof value === "string" ? value : value.light;
			expect(inCode.get(name)).toBe(plain(wanted));
		},
	);
});
