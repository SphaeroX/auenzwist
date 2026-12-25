/** New lands in the finished build: size from the address, and the drawn map of the real land. */
import { expect, type Page, test } from "@playwright/test";

/** Different colours on a coarse grid of the drawn map; an empty picture has one. */
const coloursOf = (page: Page): Promise<number> =>
	page
		.getByRole("region", { name: "Karte" })
		.locator("canvas")
		.evaluate((canvas: HTMLCanvasElement) => {
			const { width, height } = canvas;
			const pixels = canvas.getContext("2d")?.getImageData(0, 0, width, height);
			const seen = new Set<string>();
			for (let y = 0; pixels && y < height; y += 4) {
				for (let x = 0; x < width; x += 4) {
					const at = (y * width + x) * 4;
					seen.add(pixels.data.slice(at, at + 3).join());
				}
			}
			return seen.size;
		});

test("the start page names the small land and the seed", async ({ page }) => {
	await page.goto("/?seed=48213");
	await expect(
		page.getByRole("button", { name: "Partie beginnen" }),
	).toContainText("kleine Karte");
	await expect(page.getByLabel("Startwert der Karte")).toHaveValue("48213");
});

test("a large land from the address loads and shows its map", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));

	await page.goto("/?seed=3&size=256");
	const start = page.getByRole("button", { name: "Partie beginnen" });
	await expect(start).toContainText("große Karte");
	await start.click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 150_000,
	});
	await page.keyboard.press("k");
	await expect
		.poll(() => coloursOf(page), { timeout: 30_000 })
		.toBeGreaterThan(50);
	expect(problems).toEqual([]);
});
