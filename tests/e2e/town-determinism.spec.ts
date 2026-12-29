/**
 * The computer builds the same town in every browser as natively, with the same goals, reasons and
 * sites, and takes little time for it. Firefox and WebKit are started from here if they are
 * installed, because only `determinism.spec.ts` belongs to their own projects.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
	type BrowserType,
	expect,
	firefox,
	type Page,
	test,
	webkit,
} from "@playwright/test";
import { firstDivergence } from "../../src/sim/divergence";
import { type Town, townOn, townsNatively } from "../support/native-town";

/** Milliseconds per step on average. */
const LIMIT = 2;
let towns: Town[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	towns = townsNatively();
});

async function checkTowns(page: Page): Promise<number[]> {
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const [name] = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	expect(towns).toHaveLength(4);
	const means: number[] = [];
	for (const town of towns) {
		const url = `/assets/${name}`;
		const played = await page.evaluate(townOn, { url, town });
		expect(played.loaded, "npm run build").toBe(0);
		expect(firstDivergence(town.sums, played.sums)).toBeNull();
		expect(played.sums).toEqual(town.sums);
		const description = `${town.size} from minute ${town.minute}: ${played.mean.toFixed(3)} ms, deciding ${played.deciding.toFixed(3)}, worst ${played.worst.toFixed(1)}`;
		test.info().annotations.push({ type: "step", description });
		means.push(played.mean);
	}
	return means;
}

test("the computer builds the native town and is quick enough", async ({
	page,
}) => {
	test.setTimeout(120_000);
	expect(Math.max(...(await checkTowns(page)))).toBeLessThan(LIMIT);
});

const others: [string, BrowserType][] = [
	["Firefox", firefox],
	["WebKit", webkit],
];
for (const [name, type] of others) {
	test(`the computer builds the native town in ${name}`, async ({
		baseURL,
	}) => {
		test.skip(!existsSync(type.executablePath()), `${name} is not installed`);
		test.setTimeout(180_000);
		const browser = await type.launch({ channel: undefined, args: [] });
		try {
			await checkTowns(await browser.newPage({ baseURL }));
		} finally {
			await browser.close();
		}
	});
}
