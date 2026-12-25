/** Every text key the code asks for exists in the German file. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/de.json";

const keys = Object.keys(texts);

function sources(folder: string): [string, string][] {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) return sources(path);
		return path.endsWith(".ts")
			? [[path, readFileSync(path, "utf8")] as [string, string]]
			: [];
	});
}

/** Keys in calls of `t`; `${...}` stands for any part of a key. */
function askedFor(code: string): string[] {
	return [...code.matchAll(/\bt\(\s*(?:"([^"]+)"|`([^`]+)`)/g)].map(
		([, plain, template]) => plain ?? template ?? "",
	);
}

function exists(asked: string): boolean {
	const pattern = asked
		.split(/\$\{[^}]*\}/)
		.map((part) => part.replaceAll(".", "\\."))
		.join("[\\w.]+");
	return keys.some((key) => new RegExp(`^${pattern}$`).test(key));
}

describe("text keys in the code", () => {
	it("notices a missing key", () => {
		const asked = askedFor(
			't("app.name"); t("no.such"); t(`none.' + "$" + "{kind}.x`)",
		);
		expect(asked.filter((key) => !exists(key))).toEqual([
			"no.such",
			`none.\${kind}.x`,
		]);
	});

	it("all exist in the German file", () => {
		const asked = sources("src").flatMap(([path, code]) =>
			askedFor(code).map((key) => ({ path, key })),
		);
		expect(asked.length).toBeGreaterThan(100);
		expect(asked.filter(({ key }) => !exists(key))).toEqual([]);
	});
});
