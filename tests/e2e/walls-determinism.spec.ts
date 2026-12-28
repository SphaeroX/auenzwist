/**
 * A siege with men on the crown, gates, breaches and mending gives the native match in every
 * browser, also in what the display learns about the walls. Firefox and WebKit are started from
 * here if they are installed, because only `determinism.spec.ts` belongs to their own projects.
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
import { type Siege, siegeOn, siegesNatively } from "../support/native-walls";

let sieges: Siege[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	sieges = siegesNatively();
});

async function checkSieges(page: Page) {
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const [name] = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	expect(sieges).toHaveLength(2);
	for (const siege of sieges) {
		const url = `/assets/${name}`;
		const played = await page.evaluate(siegeOn, { url, siege });
		expect(played.loaded, "npm run build").toBe(0);
		expect(played.given).toBe(siege.commands.length);
		expect(firstDivergence(siege.sums, played.sums)).toBeNull();
		expect(played.sums).toEqual(siege.sums);
		const time = `${played.mean.toFixed(1)} ms, worst ${played.worst.toFixed(0)}`;
		test.info().annotations.push({ type: "step", description: time });
	}
}

test("a siege is the native one", async ({ page }) => {
	test.setTimeout(120_000);
	await checkSieges(page);
});

const others: [string, BrowserType][] = [
	["Firefox", firefox],
	["WebKit", webkit],
];
for (const [name, type] of others) {
	test(`a siege is the native one in ${name}`, async ({ baseURL }) => {
		test.skip(!existsSync(type.executablePath()), `${name} is not installed`);
		test.setTimeout(180_000);
		const browser = await type.launch({ channel: undefined, args: [] });
		try {
			await checkSieges(await browser.newPage({ baseURL }));
		} finally {
			await browser.close();
		}
	});
}
