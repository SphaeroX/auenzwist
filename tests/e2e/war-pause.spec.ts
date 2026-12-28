/** A fight of 400 against 400 can be halted and goes on, again and again. */
import { expect, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { type Fields, fieldsNatively, goOnFrom } from "../support/native-field";

let fields: Fields;

test.beforeAll(() => {
	test.setTimeout(300_000);
	fields = fieldsNatively();
});

test("halts a fight of 800 men and goes on", async ({ page }) => {
	test.setTimeout(180_000);
	await page.setViewportSize({ width: 1440, height: 900 });
	await goOnFrom(page, fields.field);
	await page.goto("/?seed=12");
	await startMatch(page);
	const clock = page.locator(".azs-dtime");
	// The words about the halt give way to news of the fight, so the button and the clock count.
	for (let round = 0; round < 3; round++) {
		await page.waitForTimeout(2500);
		await page.keyboard.press("p");
		await expect(page.getByRole("button", { name: "Weiter" })).toBeVisible();
		await page.waitForTimeout(500);
		const time = await clock.textContent();
		await page.waitForTimeout(2500);
		expect(await clock.textContent()).toBe(time);
		await page.keyboard.press("p");
		await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
		await expect(clock).not.toHaveText(time ?? "", { timeout: 20_000 });
	}
});
