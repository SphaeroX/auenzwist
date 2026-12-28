/**
 * A battle of 420 men of all kinds, with arrows, sappers and flights, gives the native match in
 * every browser, also in what the display learns about it. Firefox and WebKit are started from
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
import { type Battle, battleOn, battlesNatively } from "../support/native-war";

let battles: Battle[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	battles = battlesNatively();
});

async function checkBattles(page: Page) {
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const [name] = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	expect(battles).toHaveLength(2);
	for (const battle of battles) {
		expect(battle.men).toBe(420);
		const url = `/assets/${name}`;
		const played = await page.evaluate(battleOn, { url, battle });
		expect(played.loaded, "npm run build").toBe(0);
		expect(played.given).toBe(battle.commands.length);
		expect(firstDivergence(battle.sums, played.sums)).toBeNull();
		expect(played.sums).toEqual(battle.sums);
		const time = `${played.mean.toFixed(1)} ms, worst ${played.worst.toFixed(0)}`;
		test.info().annotations.push({ type: "step", description: time });
	}
}

test("a battle of 420 men is the native one", async ({ page }) => {
	test.setTimeout(120_000);
	await checkBattles(page);
});

const others: [string, BrowserType][] = [
	["Firefox", firefox],
	["WebKit", webkit],
];
for (const [name, type] of others) {
	test(`a battle of 420 men is the native one in ${name}`, async ({
		baseURL,
	}) => {
		test.skip(!existsSync(type.executablePath()), `${name} is not installed`);
		test.setTimeout(180_000);
		const browser = await type.launch({ channel: undefined, args: [] });
		try {
			await checkBattles(await browser.newPage({ baseURL }));
		} finally {
			await browser.close();
		}
	});
}
