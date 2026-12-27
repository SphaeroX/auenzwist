/** The long row of the build bar: turned by the wheel and by its buttons, led by the introduction. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

const row = (page: Page) => page.locator(".ui-tiles");
const position = (page: Page) =>
	row(page).evaluate((element) => element.scrollLeft);
const turner = (page: Page, side: "links" | "rechts") =>
	page.getByTitle(`Weitere Gebäude ${side}`);

for (const size of [
	{ width: 1280, height: 720 },
	{ width: 1440, height: 900 },
]) {
	test(`every building is within reach of the mouse at ${size.width}`, async ({
		page,
	}) => {
		test.setTimeout(120_000);
		await page.setViewportSize(size);
		await page.goto("/?seed=3");
		await startMatch(page);
		await page.keyboard.press("b");
		const tower = page.locator('[data-kind="tower"]');
		const wood = page.locator('[data-kind="woodcutter"]');

		// The introduction begins with the woodcutter.
		await expect(wood).toHaveAttribute("data-wanted", "");
		await expect(wood).toBeInViewport({ ratio: 1 });
		await expect(turner(page, "links")).toBeHidden();
		await expect(turner(page, "rechts")).toBeVisible();
		await expect(tower).not.toBeInViewport();

		await wood.hover();
		await page.mouse.wheel(0, 3000);
		await expect(tower).toBeInViewport({ ratio: 1 });
		await expect(turner(page, "rechts")).toBeHidden();

		const end = await position(page);
		await turner(page, "links").click();
		await expect.poll(() => position(page)).toBeLessThan(end - 300);
		await page.mouse.wheel(0, -3000);
		await expect.poll(() => position(page)).toBe(0);
		await expect(turner(page, "links")).toBeHidden();

		// A single category has room for all of its tiles.
		await page.getByRole("button", { name: "Handwerk" }).click();
		await expect(turner(page, "rechts")).toBeHidden();
	});
}
