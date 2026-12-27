/** Wares in the finished build: a lack is named, a chain runs until there is bread, the market trades. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

/** Places on the ground, clear of header, guide, and build bar. */
const SPOTS = Array.from({ length: 187 }, (_, i) => ({
	x: 60 + (i % 17) * 60,
	y: 110 + Math.floor(i / 17) * 38,
}));

const goodsButton = (page: Page) =>
	page.getByRole("button", { name: /^Waren(, .+ stockt)?$/ });
const goodsWindow = (page: Page) => page.getByRole("region", { name: "Waren" });
const marketWindow = (page: Page) =>
	page
		.getByRole("region", { name: "Markt", exact: true })
		.filter({ hasText: "10 kaufen" });

async function coins(page: Page): Promise<number> {
	const good = page.getByRole("button", { name: /^Münzen: / });
	const label = await good.getAttribute("aria-label");
	return Number(/: ([\d.]+)/.exec(label ?? "")?.[1]?.replace(".", ""));
}

/** Waits until it can be paid, then builds on the first good place in sight. */
async function build(page: Page, name: string) {
	await page.keyboard.press("b");
	const tile = page.getByRole("button", { name: new RegExp(`^${name}, `) });
	await expect(tile).not.toHaveAttribute("aria-disabled", "true", {
		timeout: 60_000,
	});
	// Paused while looking for a place, so slow graphics do not cost game time.
	await page.keyboard.press("p");
	await tile.click();
	const answer = page
		.getByRole("group", { name: `${name} platzieren` })
		.getByRole("status");
	for (const spot of SPOTS) {
		await page.mouse.move(spot.x, spot.y);
		// The answer follows with the next picture.
		await page.waitForTimeout(60);
		await expect(answer).not.toHaveText(/Zeig mit der Maus/);
		if (!(await answer.textContent())?.startsWith("Guter Platz.")) continue;
		await page.mouse.click(spot.x, spot.y);
		// The text can still belong to the spot before; then the site is refused.
		const isBuilt = await answer
			.waitFor({ state: "detached", timeout: 2000 })
			.then(() => true)
			.catch(() => false);
		if (!isBuilt) continue;
		await page.keyboard.press("p");
		await page.keyboard.press("Escape");
		return spot;
	}
	throw new Error(`no place for ${name}`);
}

/** The window is inside the picture and does not cover the header or the buttons below. */
async function expectClear(page: Page, window: Locator): Promise<void> {
	const box = await window.boundingBox();
	const map = await page.getByRole("button", { name: /^Karte/ }).boundingBox();
	const { width } = page.viewportSize() ?? { width: 0 };
	if (!box || !map) throw new Error("window or button missing");
	expect(box.x).toBeGreaterThan(0);
	expect(box.x + box.width).toBeLessThanOrEqual(width);
	expect(box.y).toBeGreaterThanOrEqual(56);
	expect(box.y + box.height).toBeLessThanOrEqual(map.y);
}

test("a lack is named, a chain runs until there is bread, the market trades", async ({
	page,
}) => {
	test.setTimeout(300_000);
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/?seed=7&tempo=12");
	await startMatch(page);

	await test.step("no chain, no warning", async () => {
		// Keys do nothing until the loading picture is gone.
		await expect(async () => {
			await goodsButton(page).focus();
			await page.keyboard.press("Enter");
			await expect(goodsWindow(page)).toBeVisible({ timeout: 2000 });
		}).toPass({ timeout: 60_000 });
		await expect(
			goodsWindow(page).getByRole("heading", { level: 2 }),
		).toBeFocused();
		await expect(goodsWindow(page)).toContainText("Noch arbeitet keine Kette.");
		await page.keyboard.press("Escape");
		await expect(goodsButton(page)).toBeFocused();
	});

	for (const name of ["Holzfäller", "Steinbruch", "Holzfäller", "Fischer"]) {
		await build(page, name);
	}

	await test.step("a bakery without grain names what is missing", async () => {
		await build(page, "Backhaus");
		await expect(
			page.getByRole("button", { name: "Waren, Brot stockt" }),
		).toBeVisible({ timeout: 60_000 });
		await goodsButton(page).click();
		await expect(goodsWindow(page).getByRole("status")).toHaveText(
			/^Brot stockt: .*(Mühle|Kornfeld)/,
		);
		await page.keyboard.press("Escape");
	});

	await test.step("field and mill bring it to life", async () => {
		await build(page, "Wohnhaus");
		await build(page, "Kornfeld");
		await build(page, "Wassermühle");
		await goodsButton(page).click();
		const chain = goodsWindow(page).locator('[data-chain="bread"]');
		const bread = chain.getByRole("listitem").filter({ hasText: "Brot" });
		await expect(bread.locator(".value")).not.toHaveText("0", {
			timeout: 90_000,
		});
		await expect(
			page.getByRole("button", { name: "Waren", exact: true }),
		).toBeVisible();
		await expect(chain).toContainText("läuft");
		await page.keyboard.press("Escape");
	});

	await test.step("at the market a lot changes the price", async () => {
		const spot = await build(page, "Markt");
		await expect(async () => {
			await page.mouse.click(spot.x, spot.y);
			await expect(marketWindow(page)).toBeVisible({ timeout: 1000 });
		}).toPass({ timeout: 60_000 });
		await page.keyboard.press("p");
		for (const size of [
			{ width: 1280, height: 720 },
			{ width: 1440, height: 900 },
		]) {
			await page.setViewportSize(size);
			await expectClear(page, marketWindow(page));
		}
		const sell = marketWindow(page).getByRole("button", {
			name: /^10 Stein verkaufen, bringt \d+ Münzen$/,
		});
		await page.keyboard.press("p");
		await expect(sell).toBeVisible({ timeout: 60_000 });
		await page.keyboard.press("p");
		const price = async () =>
			Number(
				/bringt (\d+)/.exec(
					(await marketWindow(page)
						.getByRole("button", { name: /^10 Stein verkaufen/ })
						.getAttribute("aria-label")) ?? "",
				)?.[1],
			);
		const [before, owned] = [await price(), await coins(page)];
		await sell.press("Enter");
		await expect.poll(price).toBeLessThan(before);
		expect(await coins(page)).toBe(owned + before);
		await expect(marketWindow(page)).toContainText("niedrig, steigt");
		await page.keyboard.press("Escape");
		await expect(marketWindow(page)).toBeHidden();
	});
});
