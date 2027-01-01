/** The moment the match halts, the interface shows its last state and not one from before. */
import { expect, type Page, test } from "@playwright/test";

// Without a GPU an image takes long, and the whole map is built first.
test.setTimeout(300_000);

declare global {
	interface Window {
		/** Draws again after `holdPictures`. */
		goOn?: () => void;
	}
}

/** From now on the page draws nothing, as if each picture took very long. */
const holdPictures = (page: Page) =>
	page.evaluate(() => {
		const draw = window.requestAnimationFrame;
		const waiting: FrameRequestCallback[] = [];
		window.requestAnimationFrame = (call) => waiting.push(call);
		window.goOn = () => {
			window.requestAnimationFrame = draw;
			for (const call of waiting) draw.call(window, call);
		};
	});

const goods = (page: Page) =>
	page
		.getByRole("button", { name: /^(Holz|Stein|Eisen|Nahrung|Münzen): / })
		.evaluateAll((all) =>
			all.map((one) => one.getAttribute("aria-label")?.split(",")[0]),
		);

for (const [way, key] of [
	["the menu", "m"],
	["a pause", "p"],
] as const) {
	test(`${way} shows the last state without waiting for a picture`, async ({
		page,
	}) => {
		await page.goto("/?seed=7&tempo=8");
		await page.getByRole("button", { name: /^Partie beginnen/ }).click();
		await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
			timeout: 120_000,
		});
		await holdPictures(page);
		const before = await goods(page);
		// Half a minute of the match.
		await page.waitForTimeout(4000);
		await page.keyboard.press(key);
		await page.waitForTimeout(500);
		const halted = await goods(page);
		await page.evaluate(() => window.goOn?.());
		await page.waitForTimeout(1500);
		expect(await goods(page)).toEqual(halted);
		expect(halted).not.toEqual(before);
	});
}
