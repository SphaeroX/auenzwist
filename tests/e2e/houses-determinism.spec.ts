/**
 * Matches with houses, the letter of the feud, its answer and a save in the peace are the native
 * ones in Node and in every browser, and quick enough. Firefox and WebKit are started from here if
 * they are installed, because only `determinism.spec.ts` belongs to their own projects.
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
import { COMMANDS } from "../../src/sim/protocol";
import {
	type HouseMatch,
	houseMatchesNatively,
	houseMatchOn,
} from "../support/native-houses";
import { FINGERPRINT } from "../support/native-match";

/** Milliseconds per step on average. */
const LIMIT = 2;
let matches: HouseMatch[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	matches = houseMatchesNatively();
});

function assets(): { folder: string; name: string } {
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const names = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	expect(names).toHaveLength(1);
	return { folder, name: names[0] ?? "" };
}

type Played = Awaited<ReturnType<typeof houseMatchOn>>;

/** Returns the mean time of a step for every match. */
async function checkMatches(
	play: (match: HouseMatch) => Promise<Played>,
): Promise<number[]> {
	expect(matches).toHaveLength(4);
	const means: number[] = [];
	for (const match of matches) {
		const kinds = match.commands.map(([, , kind]) => kind);
		expect(kinds.filter((kind) => kind === COMMANDS.answerFeud)).toHaveLength(
			1,
		);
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
		const [, level, size, , own, foe] = match.start;
		const description = `${size}, level ${level}, house ${own} against ${foe}: ${played.mean.toFixed(3)} ms, worst ${played.worst.toFixed(1)}`;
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
	const url = `/assets/${assets().name}`;
	return checkMatches((match) => page.evaluate(houseMatchOn, { url, match }));
}

test("matches with houses are the native ones and quick enough", async ({
	page,
}) => {
	test.setTimeout(180_000);
	expect(Math.max(...(await inPage(page)))).toBeLessThan(LIMIT);
});

test("matches with houses are the native ones in Node", async () => {
	test.setTimeout(180_000);
	const { folder, name } = assets();
	const wasm = readFileSync(join(folder, name)).toString("base64");
	const url = `data:application/wasm;base64,${wasm}`;
	await checkMatches((match) => houseMatchOn({ url, match }));
});

const others: [string, BrowserType][] = [
	["Firefox", firefox],
	["WebKit", webkit],
];
for (const [name, type] of others) {
	test(`matches with houses are the native ones in ${name}`, async ({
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
