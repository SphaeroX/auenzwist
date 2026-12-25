import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/de.json";
import { type TextKey, t } from "../../src/i18n/index";
import {
	BUILDINGS,
	DIFFICULTIES,
	FORMATIONS,
	GOODS,
	MOOD_FLAGS,
	REASONS,
	STALLS,
	TROOPS,
} from "../../src/sim/protocol";

const keys = Object.keys(texts);

function sources(folder: string): string[] {
	return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) return sources(path);
		return path.endsWith(".ts") ? [readFileSync(path, "utf8")] : [];
	});
}

const code = ["src/ui", "src/input"]
	.flatMap(sources)
	.concat(readFileSync("src/main.ts", "utf8"))
	.join("\n");

describe("texts", () => {
	it("fills in parameters", () => {
		expect(t("squad.men", { figures: 8, max: 12 })).toBe("8 von 12 Mann");
	});

	it("exist for everything the simulation can name", () => {
		const needed = [
			...GOODS.map((good) => `good.${good}`),
			...BUILDINGS.flatMap((kind) => [
				`building.${kind}.name`,
				`building.${kind}.does`,
			]),
			...TROOPS.flatMap((kind) => [`troop.${kind}.name`, `troop.${kind}.does`]),
			...FORMATIONS.map((formation) => `squad.formation.${formation}`),
			...REASONS.filter((r) => r !== "ok").map((r) => `reason.${r}`),
			...STALLS.filter((s) => s !== "none").map((s) => `building.stall.${s}`),
			...Object.keys(MOOD_FLAGS).map((flag) => `mood.flag.${flag}`),
			...DIFFICULTIES.map((d) => `start.difficulty.${d}`),
		];
		expect(needed.filter((key) => !keys.includes(key))).toEqual([]);
	});

	it("are all in use", () => {
		const patterns = [...code.matchAll(/["`]([\w.${}]+)["`]/g)].map(
			([, literal = ""]) =>
				new RegExp(
					`^${literal.replaceAll(".", "\\.").replace(/\$\{[^}]*\}/g, "[\\w.]+")}$`,
				),
		);
		const useful = patterns.filter((p) => !/^\^\[/.test(p.source));
		expect(keys.filter((key) => !useful.some((p) => p.test(key)))).toEqual([]);
	});

	it("are never empty and leave no hole unnamed", () => {
		for (const key of keys) {
			expect(t(key as TextKey).trim(), key).not.toBe("");
		}
	});

	it("do not appear as German sentences in the code", () => {
		const literals = [...code.matchAll(/"([^"\n]*[äöüßÄÖÜ][^"\n]*)"/g)];
		expect(literals.map(([, literal]) => literal)).toEqual([]);
	});
});
