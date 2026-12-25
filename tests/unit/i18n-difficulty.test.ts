import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { t } from "../../src/i18n";

/** Values of the three opponents, in the order easy, medium, hard. */
function values(name: string): string[] {
	const data = readFileSync("crates/sim/src/data.rs", "utf8");
	const opponents = data.slice(data.indexOf("const OPPONENTS"));
	return [...opponents.matchAll(new RegExp(`\\b${name}: (.+),`, "g"))].map(
		([, value]) => value ?? "",
	);
}

/** `5 * MINUTE + 30 * SECOND` in seconds. */
function seconds(text: string): number {
	const part = (unit: string) =>
		Number(new RegExp(`(\\d+) \\* ${unit}`).exec(text)?.[1] ?? 0);
	return part("MINUTE") * 60 + part("SECOND");
}

describe("hints on the difficulty", () => {
	it("do not promise a late attack where the first one comes earliest", () => {
		const [easy = 0, medium = 0, hard = 0] = values("first_feud").map(seconds);
		expect(hard).toBeLessThan(medium);
		expect(medium).toBeLessThan(easy);
		expect(t("start.difficulty.hard.hint")).not.toMatch(/wartet|später/);
		expect(t("start.difficulty.hard.hint")).toMatch(/am frühesten/);
	});
});
