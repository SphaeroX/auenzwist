/** Whoever leaves the loading page gets back to the start and can begin another match. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

test.setTimeout(240_000);

const play = (page: Page) =>
	page.getByRole("button", { name: "Partie beginnen" });

test("loading can be cancelled at any time", async ({ page }) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	let release = () => {};
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route("**/*.wasm", async (route) => {
		await held;
		await route.continue().catch(() => {});
	});
	await page.goto("/?seed=7");

	// While the simulation is on its way.
	await play(page).click();
	await page.getByRole("button", { name: "Abbrechen" }).click();
	await expect(play(page)).toBeVisible();
	release();

	// While the land is being drawn.
	await page.evaluate(() => {
		const watch = new MutationObserver(() => {
			if (!document.querySelector("canvas.ui-world")) return;
			watch.disconnect();
			const buttons = [...document.querySelectorAll("button")];
			buttons.find((b) => b.textContent === "Abbrechen")?.click();
		});
		watch.observe(document.body, { childList: true, subtree: true });
	});
	await play(page).click();
	await expect(page.locator("canvas.ui-world")).toHaveCount(0, {
		timeout: 90_000,
	});
	await expect(play(page)).toBeVisible();

	await startMatch(page);
	await expect(page.locator("canvas.ui-world")).toHaveCount(1);
	await expect(play(page)).toHaveCount(0);
	expect(errors).toEqual([]);
});
