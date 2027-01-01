/** The chosen castle with a garrison says what it is in two lines, also in the larger window. */
import { expect, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import { bastionScenesNatively } from "../support/native-research";
import { lookAt, middle } from "../support/native-walls-play";

test.setTimeout(300_000);

test("the line under the name of the held castle breaks once at most", async ({
	page,
}) => {
	const [town] = bastionScenesNatively();
	if (!town) throw new Error("no scene");
	await page.setViewportSize({ width: 1280, height: 720 });
	await goOnFrom(page, town.save);
	await page.goto("/");
	await startMatch(page);
	const [x, y] = town.squad;
	await lookAt(page, { ...town, x, y }, x, y);
	const at = middle(page);
	await page.mouse.click(at.x, at.y - 6);
	await page.locator('[data-keep="enter"]').focus();
	await page.keyboard.press("Enter");
	const castle = page.getByRole("region", { name: "Marktburg", exact: true });
	await expect(castle).toContainText("Besatzung im Bergfried");
	for (const [width, height] of [
		[1280, 720],
		[1440, 900],
	] as const) {
		await page.setViewportSize({ width, height });
		await page.waitForTimeout(400);
		const text = castle.locator(".azs-game-name .body");
		const lines = await text.evaluate((one) => {
			const words = document.createRange();
			words.selectNodeContents(one);
			return new Set([...words.getClientRects()].map((box) => box.top)).size;
		});
		expect(lines, `${width} x ${height}`).toBeLessThanOrEqual(2);
	}
});
