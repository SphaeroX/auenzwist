/**
 * The plan of the computer is there only for whoever asks for it in the address, and what it
 * announces soon stands on the land.
 */
import { expect, type Page, test } from "@playwright/test";

async function begin(page: Page, address: string) {
	await page.addInitScript(() => {
		const counted = window as unknown as { plans: number };
		counted.plans = 0;
		const post = Worker.prototype.postMessage;
		const known = new WeakSet<Worker>();
		Worker.prototype.postMessage = function (this: Worker, ...message) {
			if (!known.has(this)) {
				known.add(this);
				this.addEventListener("message", ({ data }) => {
					if (data.townPlan) counted.plans += 1;
				});
			}
			return post.apply(this, message as Parameters<typeof post>);
		};
	});
	await page.goto(address);
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 90_000,
	});
}

const plans = (page: Page) =>
	page.evaluate(() => (window as unknown as { plans: number }).plans);

test("the computer builds what its plan announces", async ({ page }) => {
	test.setTimeout(180_000);
	const problems: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));
	await begin(page, "/?seed=7&tempo=4&steward=1");

	const panel = page.getByRole("region", { name: "Sturmhut plant" });
	await expect(panel.getByText(/Stufe \d+/)).toBeVisible();
	await expect(panel.getByText(/^Auf Feld \d+, \d+$/)).toBeVisible();
	await page.keyboard.press("p");
	await expect(page.getByText(/^Angehalten\./)).toBeVisible();
	const goal = await panel.locator("p").first().innerText();
	await panel.getByRole("button", { name: "Ansehen" }).click();
	await page.keyboard.press("p");

	// The site lies in the middle of the picture now.
	const size = page.viewportSize() ?? { width: 0, height: 0 };
	await expect(async () => {
		await page.mouse.move(size.width / 2 + 3, size.height / 2);
		await page.mouse.move(size.width / 2, size.height / 2);
		await expect(
			page.getByText(new RegExp(`^${goal} von Sturmhut`)),
		).toBeVisible({ timeout: 5000 });
	}).toPass({ timeout: 90_000 });
	expect(await plans(page)).toBeGreaterThan(5);
	expect(problems).toEqual([]);
});

test("nobody sees or gets the plan without the parameter", async ({ page }) => {
	test.setTimeout(120_000);
	await begin(page, "/?seed=7&tempo=4");
	await page.waitForTimeout(2000);
	await expect(page.getByText("Sturmhut plant")).toHaveCount(0);
	expect(await plans(page)).toBe(0);
});
