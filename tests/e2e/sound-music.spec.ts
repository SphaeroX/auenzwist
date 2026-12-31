/** Music in the finished build: a worker computes it, it sounds, follows the match and can be off. */
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { decodeFeudLetter, decodeSnapshot } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import { TONES } from "../../src/sound/tones";
import { siteOfCarpenters } from "../support/carpenters";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";

/** Length of the wave of a deep stroke; no other tone is as long. Only the tense piece has it. */
const DEEP_DRUM = Math.floor(0.9 * 22_050);

/** A match shortly after the opponent has announced his march. */
async function announcedMarch(): Promise<number[]> {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const land = { size: 128, seats: 2 } as const;
	engine.create(48213, 0, land, { own: "garbenau", foe: "sturmhut" });
	for (let steps = 0; steps < 40_000; steps++) {
		engine.tick();
		if (steps % 10) continue;
		const { tick, feudTick, winner } = decodeSnapshot(engine.snapshot());
		if (winner !== null) break;
		const isPeace = decodeFeudLetter(engine.letter())?.isTruce;
		if (feudTick !== null && feudTick > tick && !isPeace) {
			return [...engine.save()];
		}
	}
	throw new Error("no march");
}

interface Heard {
	tones: number;
	/** Lengths of all waves that were played. */
	played: number[];
	contexts: number;
	/** Listens to everything that goes to the loudspeaker. */
	ears: AnalyserNode[];
}
type Listening = { heard: Heard };

/** Listens from the first moment on, without changing what the game does. */
async function listenIn(page: Page, settings: object): Promise<string[]> {
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	await page.addInitScript((stored) => {
		localStorage.setItem("auenzwist.sound", stored);
		const heard: Heard = { tones: 0, played: [], contexts: 0, ears: [] };
		Object.assign(window, { heard });
		window.Worker = class extends Worker {
			constructor(url: string | URL, options?: WorkerOptions) {
				super(url, options);
				this.addEventListener("message", ({ data }) => {
					if (data?.kind === "tone") heard.tones++;
				});
			}
		};
		window.AudioContext = class extends AudioContext {
			constructor(options?: AudioContextOptions) {
				super(options);
				heard.contexts++;
			}
		};
		const { connect } = AudioNode.prototype;
		AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
			if (to[0] instanceof AudioDestinationNode) {
				const ear = this.context.createAnalyser();
				ear.fftSize = 32_768;
				Reflect.apply(connect, this, [ear]);
				heard.ears.push(ear);
			}
			return Reflect.apply(connect, this, to);
		} as typeof connect;
		const { start } = AudioBufferSourceNode.prototype;
		AudioBufferSourceNode.prototype.start = function (...when) {
			heard.played.push(this.buffer?.length ?? 0);
			return Reflect.apply(start, this, when);
		};
	}, JSON.stringify(settings));
	return problems;
}
const played = (page: Page) =>
	page.evaluate(() => (window as unknown as Listening).heard.played);
const counted = (page: Page) =>
	page.evaluate(() => {
		const { tones, contexts } = (window as unknown as Listening).heard;
		return { tones, contexts };
	});
/** How loud the last seconds were on average. */
const loudness = (page: Page) =>
	page.evaluate(() => {
		const [ear] = (window as unknown as Listening).heard.ears;
		if (!ear) return 0;
		const values = new Float32Array(ear.fftSize);
		ear.getFloatTimeDomainData(values);
		return Math.sqrt(
			values.reduce((sum, value) => sum + value * value, 0) / values.length,
		);
	});
/** Only a key or click during the match opens the loudspeaker. */
async function wake(page: Page): Promise<void> {
	await page.keyboard.press("k");
	await page.keyboard.press("k");
}

test("calm music sounds, softer in a halted match, without the battle", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const problems = await listenIn(page, {
		on: false,
		music: true,
		musicVolume: 100,
	});
	await page.goto("/?seed=5");
	await startMatch(page);
	await wake(page);
	await expect
		.poll(async () => (await counted(page)).tones, { timeout: 60_000 })
		.toBe(TONES.length);
	await expect
		.poll(() => loudness(page), { timeout: 30_000 })
		.toBeGreaterThan(0.02);
	expect(await played(page)).not.toContain(DEEP_DRUM);
	expect((await counted(page)).contexts).toBe(1);

	/** Over several bars, because single notes differ more than the pause does. */
	const average = async () => {
		let sum = 0;
		for (let i = 0; i < 12; i++) {
			await page.waitForTimeout(700);
			sum += await loudness(page);
		}
		return sum / 12;
	};
	// The fade at the beginning is over by then.
	await page.waitForTimeout(3000);
	const running = await average();
	await page.keyboard.press("p");
	await page.waitForTimeout(1500);
	const halted = await average();
	expect(halted / running).toBeGreaterThan(0.3);
	expect(halted / running).toBeLessThan(0.75);
	expect(problems).toEqual([]);
});

test("an announced march brings the drum", async ({ page }) => {
	test.setTimeout(240_000);
	const save = await announcedMarch();
	const problems = await listenIn(page, { on: false, music: true });
	await goOnFrom(page, save);
	await page.goto("/?seed=48213");
	await startMatch(page);
	await wake(page);
	await expect
		.poll(async () => (await played(page)).includes(DEEP_DRUM), {
			timeout: 60_000,
		})
		.toBe(true);
	expect(problems).toEqual([]);
});

test("music that is off is neither computed nor played", async ({ page }) => {
	test.setTimeout(240_000);
	const problems = await listenIn(page, { on: false, music: false });
	await page.goto("/?seed=5");
	await startMatch(page);
	await wake(page);
	await page.waitForTimeout(5000);
	expect(await counted(page)).toEqual({ tones: 0, contexts: 0 });
	expect(await played(page)).toEqual([]);
	expect(problems).toEqual([]);
});

test("without music the carpenters are heard alone", async ({ page }) => {
	test.setTimeout(240_000);
	const problems = await listenIn(page, { on: true, music: false });
	await goOnFrom(page, await siteOfCarpenters(5));
	await page.goto("/?seed=5");
	await startMatch(page);
	await wake(page);
	await expect
		.poll(async () => (await played(page)).length, { timeout: 60_000 })
		.toBeGreaterThan(2);
	expect(await counted(page)).toEqual({ tones: 0, contexts: 1 });
	expect(problems).toEqual([]);
});
