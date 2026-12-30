/** Music in the finished build while the tab is hidden: the browser draws no picture any more. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

interface Tab {
	isHidden: boolean;
	/** Pictures that wait until the tab is seen again. */
	waiting: FrameRequestCallback[];
	ear: AnalyserNode | null;
}
type WithTab = { tab: Tab };

/** Headless every tab counts as seen, so the page is told otherwise, as a browser would do it. */
async function prepare(page: Page): Promise<string[]> {
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	await page.addInitScript(() => {
		localStorage.setItem(
			"auenzwist.sound",
			JSON.stringify({ on: false, music: true, musicVolume: 100 }),
		);
		const tab: Tab = { isHidden: false, waiting: [], ear: null };
		Object.assign(window, { tab });
		Object.defineProperty(document, "hidden", { get: () => tab.isHidden });
		const draw = window.requestAnimationFrame.bind(window);
		window.requestAnimationFrame = (callback) =>
			draw((time) => {
				if (tab.isHidden) tab.waiting.push(callback);
				else callback(time);
			});
		const { connect } = AudioNode.prototype;
		AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
			if (to[0] instanceof AudioDestinationNode) {
				tab.ear = this.context.createAnalyser();
				tab.ear.fftSize = 8192;
				Reflect.apply(connect, this, [tab.ear]);
			}
			return Reflect.apply(connect, this, to);
		} as typeof connect;
	});
	return problems;
}
const setHidden = (page: Page, isHidden: boolean) =>
	page.evaluate((hidden) => {
		const { tab } = window as unknown as WithTab;
		tab.isHidden = hidden;
		document.dispatchEvent(new Event("visibilitychange"));
		if (hidden) return;
		for (const callback of tab.waiting.splice(0)) {
			window.requestAnimationFrame(callback);
		}
	}, isHidden);
/** How loud the last sixth of a second was on average. */
const loudness = (page: Page) =>
	page.evaluate(() => {
		const { ear } = (window as unknown as WithTab).tab;
		if (!ear) return 0;
		const values = new Float32Array(ear.fftSize);
		ear.getFloatTimeDomainData(values);
		return Math.sqrt(
			values.reduce((sum, value) => sum + value * value, 0) / values.length,
		);
	});

test("the music falls silent in a hidden tab and comes back", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const problems = await prepare(page);
	await page.goto("/?seed=5");
	await startMatch(page);
	// Only a key or click during the match opens the loudspeaker.
	await page.keyboard.press("k");
	await page.keyboard.press("k");
	const isHeard = () =>
		expect
			.poll(() => loudness(page), { timeout: 60_000 })
			.toBeGreaterThan(0.02);
	await isHeard();
	await setHidden(page, true);
	// Notes are handed over at least 1.5 s ahead, so without the change they would still sound.
	await page.waitForTimeout(1400);
	expect(await loudness(page)).toBeLessThan(0.001);
	await setHidden(page, false);
	await isHeard();
	expect(problems).toEqual([]);
});
