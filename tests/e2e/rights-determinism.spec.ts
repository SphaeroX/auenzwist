/**
 * Matches that the market rights decide, one for each side, with a save while a market is being
 * taken, are the native ones in Node and in every browser, and quick enough. Firefox and WebKit are
 * started from here if they are installed.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
import { MARKET_RIGHTS, RIGHT_TERM_TICKS } from "../../src/sim/protocol";
import { FINGERPRINT } from "../support/native-match";
import {
	type RightsMatch,
	rightsMatchesNatively,
	rightsMatchOn,
} from "../support/native-rights";

/** Milliseconds per step on average. */
const LIMIT = 2;
let matches: RightsMatch[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	matches = rightsMatchesNatively();
});

const folder = join(process.env.E2E_DIST ?? "dist", "assets");
function builtSim(): string {
	const names = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	expect(names).toHaveLength(1);
	return names[0] ?? "";
}

type Played = Awaited<ReturnType<typeof rightsMatchOn>>;

/** Returns the mean time of a step for every match. */
async function checkMatches(
	play: (match: RightsMatch) => Promise<Played>,
): Promise<number[]> {
	expect(matches).toHaveLength(2);
	const means: number[] = [];
	for (const [winner, match] of matches.entries()) {
		const rights = match.sums.at(-1)?.slice(-MARKET_RIGHTS.length) ?? [];
		expect(rights[MARKET_RIGHTS.held + winner]).toBe(RIGHT_TERM_TICKS);
		const played = await play(match);
		expect(
			played.half[FINGERPRINT],
			"the build is older than crates/sim: npm run build",
		).toBe(match.half[FINGERPRINT]);
		expect([played.started, played.loaded]).toEqual([0, 0]);
		expect(played.given).toBe(match.commands.length);
		expect(firstDivergence(match.sums, played.sums)).toBeNull();
		expect(played.sums).toEqual(match.sums);
		expect(played.half).toEqual(match.half);
		const description = `side ${winner} wins at ${match.last}: ${played.mean.toFixed(3)} ms`;
		test.info().annotations.push({ type: "step", description });
		means.push(played.mean);
	}
	return means;
}

async function inPage(page: Page): Promise<number[]> {
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	const url = `/assets/${builtSim()}`;
	return checkMatches((match) => page.evaluate(rightsMatchOn, { url, match }));
}

test("matches decided by market rights are the native ones and quick enough", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const means = await inPage(page);
	expect(Math.max(...means)).toBeLessThan(LIMIT);
});

test("matches decided by market rights are the native ones in Node", async () => {
	test.setTimeout(180_000);
	const wasm = readFileSync(join(folder, builtSim())).toString("base64");
	const url = `data:application/wasm;base64,${wasm}`;
	await checkMatches((match) => rightsMatchOn({ url, match }));
});

const others: [string, BrowserType][] = [
	["Firefox", firefox],
	["WebKit", webkit],
];
for (const [name, type] of others) {
	test(`matches decided by market rights are the native ones in ${name}`, async ({
		baseURL,
	}) => {
		test.skip(!existsSync(type.executablePath()), `${name} is not installed`);
		test.setTimeout(240_000);
		const browser = await type.launch({ channel: undefined, args: [] });
		try {
			await inPage(await browser.newPage({ baseURL }));
		} finally {
			await browser.close();
		}
	});
}
