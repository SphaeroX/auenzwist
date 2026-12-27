/**
 * 800 men on the march, with ways laid and torn down meanwhile, give the native match in every
 * browser. Firefox and WebKit are started from here if they are installed, because only
 * `determinism.spec.ts` belongs to their own projects.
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
import { type March, marchesNatively, marchOn } from "../support/native-march";

let marches: March[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	marches = marchesNatively();
});

async function checkMarches(page: Page) {
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const [name] = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	expect(marches).toHaveLength(2);
	for (const march of marches) {
		expect(march.men).toBe(800);
		const url = `/assets/${name}`;
		const played = await page.evaluate(marchOn, { url, march });
		expect(played.loaded, "npm run build").toBe(0);
		expect(played.given).toBe(march.commands.length);
		expect(firstDivergence(march.sums, played.sums)).toBeNull();
		expect(played.sums).toEqual(march.sums);
		const time = `${played.mean.toFixed(1)} ms, worst ${played.worst.toFixed(0)}`;
		test.info().annotations.push({ type: "step", description: time });
	}
}

test("a march of 800 men is the native one", async ({ page }) => {
	test.setTimeout(120_000);
	await checkMarches(page);
});

const others: [string, BrowserType][] = [
	["Firefox", firefox],
	["WebKit", webkit],
];
for (const [name, type] of others) {
	test(`a march of 800 men is the native one in ${name}`, async ({
		baseURL,
	}) => {
		test.skip(!existsSync(type.executablePath()), `${name} is not installed`);
		test.setTimeout(180_000);
		const browser = await type.launch({ channel: undefined, args: [] });
		try {
			await checkMarches(await browser.newPage({ baseURL }));
		} finally {
			await browser.close();
		}
	});
}
