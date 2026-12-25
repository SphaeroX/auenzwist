/** A match that is over gives its memory back: the world and the pictures of the ground. */
import { type CDPSession, expect, type Page, test } from "@playwright/test";

const MEGABYTE = 1_000_000;

/** Bytes in use after the garbage is gone: objects, and arrays with what they hold. */
async function inUse(page: Page, session: CDPSession): Promise<number> {
	let least = Number.POSITIVE_INFINITY;
	// What the browser still tidies up on the side is gone after a moment.
	for (let i = 0; i < 4; i++) {
		await page.waitForTimeout(500);
		await session.send("HeapProfiler.collectGarbage");
		const usage = await session.send("Runtime.getHeapUsage");
		const { backingStorageSize = 0 } = usage as { backingStorageSize?: number };
		least = Math.min(least, usage.usedSize + backingStorageSize);
	}
	return least / MEGABYTE;
}

async function playAndGiveUp(page: Page): Promise<void> {
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 120_000,
	});
	await page.keyboard.press("k");
	await expect(page.getByRole("region", { name: "Karte" })).toBeVisible();
	await page.keyboard.press("k");
	await page.keyboard.press("m");
	await page.getByRole("button", { name: "Partie aufgeben" }).click();
	await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
	await page
		.getByRole("dialog", { name: "Du hast aufgegeben." })
		.getByRole("button", { name: "Zur Startseite" })
		.click();
	await expect(
		page.getByRole("button", { name: "Partie beginnen" }),
	).toBeVisible();
}

test("matches that are over leave no world behind", async ({ page }) => {
	test.setTimeout(400_000);
	const session = await page.context().newCDPSession(page);
	await page.goto("/?seed=3");
	const before = await inUse(page, session);
	await playAndGiveUp(page);
	const afterFirst = await inUse(page, session);
	await playAndGiveUp(page);
	await playAndGiveUp(page);
	const afterThird = await inUse(page, session);
	test.info().annotations.push({
		type: "megabytes",
		description: [before, afterFirst, afterThird].map(Math.round).join(", "),
	});
	// Models and textures that every match uses again may stay; one world alone takes 32.
	expect(afterFirst - before).toBeLessThan(20);
	expect(afterThird - afterFirst).toBeLessThan(6);
});
