/** The way through the interface with Tab, and what stays visible in a low window. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

// Without a GPU an image takes long, and the whole map is built first.
test.setTimeout(240_000);

/** The control with the focus: its label or its words. */
const focused = (page: Page) =>
	page.evaluate(() => {
		const element = document.activeElement;
		return element?.getAttribute("aria-label") ?? element?.textContent ?? "";
	});

/** Walks once around and tells whether the focus reached the world. */
async function meetsWorld(page: Page, steps: number, key: string) {
	for (let i = 0; i < steps; i++) {
		await page.keyboard.press(key);
		const isWorld = await page.evaluate(
			() => document.activeElement?.classList.contains("ui-world") ?? false,
		);
		if (isWorld) return true;
	}
	return false;
}

test("a window keeps the focus out of the world behind it", async ({
	page,
}) => {
	await page.goto("/?seed=7");
	await startMatch(page);
	const world = page.locator("canvas.ui-world");

	await page.keyboard.press("m");
	await expect(page.getByRole("heading", { name: "Menü" })).toBeFocused();
	expect(await meetsWorld(page, 12, "Tab")).toBe(false);
	expect(await meetsWorld(page, 12, "Shift+Tab")).toBe(false);

	await page.getByRole("button", { name: "Einstellungen" }).press("Enter");
	const settings = page.getByRole("dialog", { name: "Einstellungen" });
	await settings.getByRole("button", { name: "Fertig" }).focus();
	expect(await meetsWorld(page, 4, "Tab")).toBe(false);
	await settings.getByRole("switch").focus();
	expect(await meetsWorld(page, 4, "Shift+Tab")).toBe(false);

	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await expect(world).toBeFocused();
	await page.keyboard.press("b");
	await expect(page.getByRole("region", { name: "Bauen" })).toBeVisible();
});

test("Tab leads from the world to the tiles, and back to the last one", async ({
	page,
}) => {
	await page.goto("/?seed=7");
	await startMatch(page);
	const world = page.locator("canvas.ui-world");
	await page.keyboard.press("b");
	await expect(page.getByRole("region", { name: "Bauen" })).toBeVisible();
	await page.keyboard.press("Tab");
	expect(await focused(page)).toMatch(/^Wohnhaus, /);
	await page.keyboard.press("Tab");
	expect(await focused(page)).toMatch(/^Holzfäller, /);
	await page.keyboard.press("Enter");
	await expect(world).toBeFocused();
	await page.keyboard.press("Tab");
	expect(await focused(page)).toMatch(/^Holzfäller, /);

	// Only the first Tab goes there; after that the page has its usual order.
	await world.focus();
	await page.keyboard.press("Tab");
	expect(await focused(page)).toMatch(/^Holz: /);
});

test("Tab shows its ring after it ended the recording of a key", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByRole("button", { name: "Einstellungen" }).click();
	const settings = page.getByRole("dialog", { name: "Einstellungen" });
	await settings.getByRole("button", { name: /^Halten, / }).click();
	await page.keyboard.press("Tab");
	const next = settings.getByRole("button", { name: /^Rückzug, / });
	await expect(next).toBeFocused();
	const ring = await next.evaluate((element) => {
		const { outlineStyle, boxShadow } = getComputedStyle(element);
		return outlineStyle !== "none" || boxShadow !== "none";
	});
	expect(ring).toBe(true);
});

for (const [width, height] of [
	[1280, 720],
	[1440, 900],
] as const) {
	test(`the map leaves an open panel free at ${width} x ${height}`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height });
		await page.goto("/?seed=7");
		await startMatch(page);
		// The castle stands in the middle of the picture.
		await page.mouse.click(width / 2, height / 2 - 20);
		const panel = page.getByRole("region", { name: "Marktburg" });
		await expect(panel).toBeVisible();
		await page.keyboard.press("k");
		const map = page.getByRole("region", { name: "Karte" });
		await expect(map).toBeVisible();
		const [above, below] = [await map.boundingBox(), await panel.boundingBox()];
		if (!above || !below) throw new Error("no box");
		expect(above.y + above.height).toBeLessThanOrEqual(below.y);
		const middle = page.locator(".azs-game-mapp__mid");
		const spare = await middle.evaluate(
			(element) => element.scrollWidth - element.clientWidth,
		);
		expect(spare).toBeLessThanOrEqual(0);
	});
}
