/** The window of the mood in the finished build: its reasons add up, and a building changes them. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

/** Places on the ground, clear of header, guide, and build bar. */
const SPOTS = Array.from({ length: 160 }, (_, i) => ({
	x: 60 + (i % 16) * 60,
	y: 110 + Math.floor(i / 16) * 40,
}));

interface Shown {
	header: number;
	total: number;
	reasons: Record<string, number>;
}

const moodButton = (page: Page) =>
	page.getByRole("button", { name: /^Stimmung: \d+ Prozent, Gründe zeigen$/ });
const moodWindow = (page: Page) =>
	page.getByRole("region", { name: /^Stimmung \d+ %$/ });

/** Header and window at one and the same moment. */
const shown = (page: Page): Promise<Shown> =>
	moodWindow(page).evaluate((window) => {
		const numberIn = (text: string | null | undefined) =>
			Number((text ?? "").replace("\u2212", "-").replace("%", ""));
		const rows = [...window.querySelectorAll("tbody tr")].map((row) => [
			row.querySelector("th")?.textContent ?? "",
			numberIn(row.querySelector("td")?.textContent),
		]);
		const header = document.querySelector('[data-opens="mood"] .value');
		return {
			header: numberIn(header?.textContent),
			total: numberIn(window.querySelector("tfoot td")?.textContent),
			reasons: Object.fromEntries(rows),
		};
	});

async function expectSum(page: Page): Promise<Shown> {
	const now = await shown(page);
	const sum = Object.values(now.reasons).reduce((a, b) => a + b, 0);
	expect(sum, JSON.stringify(now)).toBe(now.total);
	expect(now.total).toBe(now.header);
	return now;
}

async function build(page: Page, name: string): Promise<void> {
	await page.keyboard.press("b");
	// Paused while looking for a place, so slow graphics do not cost game time.
	await page.keyboard.press("p");
	await page.getByRole("button", { name: new RegExp(`^${name}, `) }).click();
	const answer = page
		.getByRole("group", { name: `${name} platzieren` })
		.getByRole("status");
	for (const spot of SPOTS) {
		await page.mouse.move(spot.x, spot.y);
		await expect(answer).not.toHaveText(/Zeig mit der Maus/);
		if ((await answer.textContent()) !== "Guter Platz.") continue;
		await page.mouse.click(spot.x, spot.y);
		// The text can still belong to the spot before; then the site is refused.
		const isBuilt = await answer
			.waitFor({ state: "detached", timeout: 2000 })
			.then(() => true)
			.catch(() => false);
		if (!isBuilt) continue;
		await page.keyboard.press("p");
		await page.keyboard.press("Escape");
		return;
	}
	throw new Error(`no place for ${name}`);
}

test("the reasons of the mood add up, and a tavern changes them", async ({
	page,
}) => {
	test.setTimeout(240_000);
	await page.goto("/?seed=7&tempo=12");
	await startMatch(page);

	const before = await test.step("the window names its reasons", async () => {
		// Keys do nothing until the loading picture is gone.
		await expect(async () => {
			await moodButton(page).focus();
			await page.keyboard.press("Enter");
			await expect(moodWindow(page)).toBeVisible({ timeout: 2000 });
		}).toPass({ timeout: 60_000 });
		await expect(moodWindow(page).getByRole("heading")).toBeFocused();
		await expect(moodButton(page)).toHaveAttribute("aria-expanded", "true");
		const now = await expectSum(page);
		expect(now.reasons.Grundwert).toBe(50);
		expect(Object.keys(now.reasons).length).toBeGreaterThan(1);
		expect(now.reasons).not.toHaveProperty("Die Schenke ist offen");
		await expect(moodWindow(page)).toContainText("kein Treffpunkt");
		return now;
	});

	await test.step("Escape gives the focus back to the header", async () => {
		await page.keyboard.press("Escape");
		await expect(moodWindow(page)).toBeHidden();
		await expect(moodButton(page)).toBeFocused();
	});

	await test.step("a tavern becomes a reason", async () => {
		await build(page, "Schenke");
		await moodButton(page).click();
		const row = moodWindow(page).getByRole("row", {
			name: "Die Schenke ist offen",
		});
		await expect(row).toContainText("+8", { timeout: 120_000 });
		await expect(moodWindow(page)).toContainText("nur Schenke");
		const after = await expectSum(page);
		expect(after.reasons).not.toEqual(before.reasons);
	});

	await test.step("the sum holds while the mood moves", async () => {
		for (let look = 0; look < 20; look++) {
			await expectSum(page);
			await page.waitForTimeout(100);
		}
	});
});
