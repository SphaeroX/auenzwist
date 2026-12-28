/** With the keyboard no tile of the build bar hides below a button that turns the row. */
import { expect, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

test("a focused tile lies free beside the buttons of the row", async ({
	page,
}) => {
	test.setTimeout(120_000);
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto("/?seed=3");
	await startMatch(page);
	await page.keyboard.press("b");
	const tiles = page.locator(".ui-tiles .az-build-tile");
	await expect(tiles.first()).toBeVisible();
	const count = await tiles.count();
	expect(count).toBeGreaterThan(12);
	/** Pixels of the focused tile below a button, for every tile. */
	const covered = () =>
		page.evaluate(() => {
			const tile = document.activeElement?.getBoundingClientRect();
			if (!tile) return -1;
			const under = [...document.querySelectorAll(".ui-turner")]
				.map((button) => button.getBoundingClientRect())
				.filter(({ width }) => width > 0)
				.map(
					(box) =>
						Math.min(box.right, tile.right) - Math.max(box.left, tile.left),
				);
			return Math.max(0, ...under);
		});
	const hidden: string[] = [];
	const look = async () => {
		await page.waitForTimeout(80);
		const pixels = await covered();
		const kind = await page.evaluate(() =>
			document.activeElement?.getAttribute("data-kind"),
		);
		if (pixels > 0) hidden.push(`${kind}: ${Math.round(pixels)}`);
	};
	await tiles.first().focus();
	for (let i = 1; i < count; i++) {
		await page.keyboard.press("Tab");
		await look();
	}
	for (let i = 1; i < count; i++) {
		await page.keyboard.press("Shift+Tab");
		await look();
	}
	expect(hidden).toEqual([]);
});
