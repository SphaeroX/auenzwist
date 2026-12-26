/** The window of the mood stays readable and clear of the build bar in low windows. */
import { expect, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

test("the window of the mood leaves the build bar free", async ({ page }) => {
	test.setTimeout(180_000);
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto("/?seed=7");
	await startMatch(page);
	const mood = page.getByRole("region", { name: /^Stimmung \d+ %$/ });
	const tile = page.getByRole("button", { name: /^Holzfäller, / });
	// Keys do nothing until the loading picture is gone.
	await expect(async () => {
		await page.keyboard.press("b");
		await expect(tile).toBeVisible({ timeout: 2000 });
	}).toPass({ timeout: 60_000 });
	await page.getByRole("button", { name: /^Stimmung: / }).click();
	await expect(mood).toBeVisible();
	for (const [width, height] of [
		[1280, 720],
		[1280, 600],
		[1440, 900],
	] as const) {
		await test.step(`at ${width} x ${height}`, async () => {
			await page.setViewportSize({ width, height });
			await expect
				.poll(async () => {
					const above = await mood.boundingBox();
					const below = await page.locator(".azs-game-band").boundingBox();
					if (!above || !below) return "no box";
					return above.y + above.height <= below.y ? "free" : "covered";
				})
				.toBe("free");
			await expect(mood).toContainText("Was hilft");
		});
	}
});
