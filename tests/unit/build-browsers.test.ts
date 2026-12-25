/** The same match runs in all three browsers on GitHub, everything else in Chromium only. */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lines = readFileSync(".github/workflows/check-and-publish.yml", "utf8")
	.split(/\r?\n/)
	.map((line) => line.trim());

describe("determinism in the browsers", () => {
	it("installs the browsers before they are used", () => {
		const steps = [
			"run: npm run build",
			"run: npx playwright install --with-deps chromium firefox webkit",
			"run: npx playwright test --project=chromium",
			"run: npx playwright test determinism --project=firefox --project=webkit",
		].map((step) => lines.indexOf(step));
		expect(steps).not.toContain(-1);
		expect(steps).toEqual([...steps].sort((a, b) => a - b));
	});

	it("has the match in each browser and nothing else outside Chromium", () => {
		const run = spawnSync(
			process.execPath,
			["node_modules/@playwright/test/cli.js", "test", "--list"],
			{ encoding: "utf8" },
		);
		const files = (project: string) => [
			...new Set(
				[...run.stdout.matchAll(/^ *\[(\S+)\] › ([\w-]+)\.spec/gm)]
					.filter(([, name]) => name === project)
					.map(([, , file]) => file),
			),
		];
		expect(files("chromium")).toContain("determinism");
		expect(files("chromium")).toContain("demo");
		expect(files("firefox")).toEqual(["determinism"]);
		expect(files("webkit")).toEqual(["determinism"]);
		expect(files("mobile")).toEqual([]);
	}, 60_000);
});
