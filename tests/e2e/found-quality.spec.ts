/** The level that slow images led to in one match is the first level of the next one. */
import { expect, type Page, test } from "@playwright/test";
import { renderSize } from "../../src/world/quality";

test("the next match begins with the level that was found", async ({
	browser,
}) => {
	test.setTimeout(240_000);
	// Only a fine screen shows the difference.
	const context = await browser.newContext({
		viewport: { width: 1280, height: 720 },
		deviceScaleFactor: 2,
	});
	const page = await context.newPage();
	// The page believes that every image takes 45 ms.
	await page.addInitScript(() => {
		const state = window as unknown as { isSlow: boolean };
		state.isSlow = true;
		const { requestAnimationFrame: ask, performance: clock } = window;
		const real = clock.now.bind(clock);
		let extra = 0;
		clock.now = () => real() + extra;
		window.requestAnimationFrame = (work) =>
			ask.call(window, (time) => {
				if (state.isSlow) extra += 45;
				work(time + extra);
			});
	});
	const width = (from: Page) =>
		from
			.locator("canvas.ui-world")
			.evaluate((canvas: HTMLCanvasElement) => canvas.width);
	const start = async () => {
		await page.getByRole("button", { name: "Partie beginnen" }).click();
		await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
			timeout: 120_000,
		});
	};
	const low = renderSize("low", 1280, 720, 2).width;
	await page.goto("/?seed=7");
	await start();
	await expect.poll(() => width(page), { timeout: 90_000 }).toBe(low);

	await page.evaluate(() => {
		(window as unknown as { isSlow: boolean }).isSlow = false;
	});
	await page.keyboard.press("m");
	await page.getByRole("button", { name: "Partie aufgeben" }).click();
	await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
	await page
		.getByRole("dialog", { name: "Du hast aufgegeben." })
		.getByRole("button", { name: "Zur Startseite" })
		.click();
	await start();
	expect(await width(page)).toBe(low);
	await context.close();
});
