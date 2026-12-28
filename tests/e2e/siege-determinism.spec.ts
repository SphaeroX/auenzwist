/**
 * A siege with ladders, a ram, a sling, a shelter, fire and bees gives the native match in every
 * browser, also in what the display learns about the gear. Firefox and WebKit are started from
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
import {
	crowdsNatively,
	type Siege,
	siegeOn,
	siegesNatively,
} from "../support/native-siege";

let sieges: Siege[];
let crowds: Siege[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	sieges = siegesNatively();
	crowds = crowdsNatively();
});

/** Returns the mean time of a step for each of them. */
async function checkSieges(page: Page, sieges: Siege[]): Promise<number[]> {
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const [name] = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	expect(sieges).toHaveLength(2);
	const means: number[] = [];
	for (const siege of sieges) {
		const url = `/assets/${name}`;
		const played = await page.evaluate(siegeOn, { url, siege });
		expect(played.loaded, "npm run build").toBe(0);
		expect(played.given).toBe(siege.commands.length);
		expect(firstDivergence(siege.sums, played.sums)).toBeNull();
		expect(played.sums).toEqual(siege.sums);
		const time = `${played.mean.toFixed(1)} ms, worst ${played.worst.toFixed(0)}`;
		test.info().annotations.push({ type: "step", description: time });
		means.push(played.mean);
	}
	return means;
}

test("a siege with gear is the native one", async ({ page }) => {
	test.setTimeout(120_000);
	await checkSieges(page, sieges);
});

test("800 men with gear are the native ones and quick enough", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const means = await checkSieges(page, crowds);
	expect(Math.max(...means)).toBeLessThan(8);
});

const others: [string, BrowserType][] = [
	["Firefox", firefox],
	["WebKit", webkit],
];
for (const [name, type] of others) {
	test(`a siege with gear is the native one in ${name}`, async ({
		baseURL,
	}) => {
		test.skip(!existsSync(type.executablePath()), `${name} is not installed`);
		test.setTimeout(180_000);
		const browser = await type.launch({ channel: undefined, args: [] });
		try {
			const page = await browser.newPage({ baseURL });
			await checkSieges(page, sieges);
			await checkSieges(page, crowds);
		} finally {
			await browser.close();
		}
	});
}
