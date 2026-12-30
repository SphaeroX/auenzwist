/** In the finished build a worker computes all sounds, and what it computed is played. */
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { decodeLinePlan, decodeMap } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { COMMANDS, LINES, tileOperand } from "../../src/sim/protocol";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";

/** 14 voices in four variants. */
const WAVES = 56;
/** A product that stands only in the function that computes a voice, also in the build. */
const MARK = "length*7919";
const SEED = 5;

/** A match in which carpenters work at a long palisade beside the castle of the player. */
async function siteOfCarpenters(): Promise<number[]> {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const land = { size: 128, seats: 2 } as const;
	engine.create(SEED, 0, land, { own: "binsenfurt", foe: "sturmhut" });
	const { castles } = decodeMap(engine.map(), engine.places());
	const castle = castles[0] ?? { x: 0, y: 0 };
	const palisade = LINES.indexOf("palisade");
	for (let y = castle.y + 7; y < castle.y + 20; y++) {
		for (let x = castle.x - 12; x < castle.x + 8; x++) {
			const from = tileOperand({ x, y });
			const to = tileOperand({ x: x + 11, y });
			const plan = decodeLinePlan(engine.planLine(0, palisade, from, to));
			if (plan.reason !== "ok" || plan.cost.wood < 40) continue;
			const answer = engine.command(
				0,
				COMMANDS.buildLine,
				palisade,
				from,
				to,
				0,
			);
			if (answer === 0) return [...engine.save()];
		}
	}
	throw new Error("no place for a palisade");
}

interface Heard {
	/** Waves that came from a worker, and sounds that were played. */
	waves: number;
	played: number;
}
const heardIn = (page: Page) =>
	page.evaluate(() => (window as unknown as { heard: Heard }).heard);

/** Counts from the first moment on, without changing what the game does. */
async function listenIn(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const heard = { waves: 0, played: 0 };
		Object.assign(window, { heard });
		window.Worker = class extends Worker {
			constructor(url: string | URL, options?: WorkerOptions) {
				super(url, options);
				this.addEventListener("message", ({ data }) => {
					if (data?.wave instanceof Float32Array) heard.waves++;
				});
			}
		};
		const { start } = AudioBufferSourceNode.prototype;
		AudioBufferSourceNode.prototype.start = function (...when) {
			heard.played++;
			return Reflect.apply(start, this, when);
		};
	});
}

/** How often the page itself, not a worker, called the function with the mark. */
async function callsInPage(page: Page): Promise<number> {
	let calls = 0;
	for (const { source, functions } of await page.coverage.stopJSCoverage()) {
		if (!source) continue;
		for (
			let at = source.indexOf(MARK);
			at >= 0;
			at = source.indexOf(MARK, at + 1)
		) {
			const around = functions
				.map(({ ranges }) => ranges[0])
				.filter((range) => range !== undefined)
				.filter(
					({ startOffset, endOffset }) => startOffset <= at && at < endOffset,
				)
				.sort(
					(a, b) => a.endOffset - a.startOffset - (b.endOffset - b.startOffset),
				);
			calls += around[0]?.count ?? 0;
		}
	}
	return calls;
}

test("no sound is computed in the page, and carpenters are heard", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	const scripts = new Set<string>();
	page.on("response", (response) => {
		if (response.url().endsWith(".js")) scripts.add(response.url());
	});
	await listenIn(page);
	await goOnFrom(page, await siteOfCarpenters());
	await page.coverage.startJSCoverage({ resetOnNavigation: false });
	await page.goto(`/?seed=${SEED}`);
	await startMatch(page);
	// Only a key or click during the match opens the loudspeaker.
	await page.keyboard.press("k");
	await page.keyboard.press("k");
	await expect
		.poll(async () => (await heardIn(page)).played, { timeout: 60_000 })
		.toBeGreaterThan(2);
	await expect
		.poll(async () => (await heardIn(page)).waves, { timeout: 60_000 })
		.toBe(WAVES);
	expect(await callsInPage(page)).toBe(0);
	// The mark is still that of the function, or the zero above would say nothing.
	const texts = await Promise.all(
		[...scripts].map(async (url) => (await page.request.get(url)).text()),
	);
	expect(texts.some((text) => text.includes(MARK))).toBe(true);
	expect(problems).toEqual([]);
});

test("without the worker the match is silent and goes on", async ({ page }) => {
	test.setTimeout(240_000);
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	await listenIn(page);
	let refused = 0;
	await page.route(/render-worker/, (route) => {
		refused++;
		return route.abort();
	});
	await goOnFrom(page, await siteOfCarpenters());
	await page.goto(`/?seed=${SEED}`);
	await startMatch(page);
	await page.keyboard.press("k");
	await page.keyboard.press("k");
	await expect.poll(() => refused, { timeout: 30_000 }).toBeGreaterThan(0);
	const clock = page.locator(".azs-dtime");
	const time = await clock.textContent();
	await expect(clock).not.toHaveText(time ?? "", { timeout: 20_000 });
	await page.waitForTimeout(3000);
	expect(await heardIn(page)).toEqual({ waves: 0, played: 0 });
	expect(problems).toEqual([]);
});
