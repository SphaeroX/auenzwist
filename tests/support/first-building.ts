/** Starts a match on the start page and sets one building with the mouse, as a player does. */
import { expect, type Page } from "@playwright/test";

/** Places on the ground, clear of header, guide, and build bar. */
const SPOTS = Array.from({ length: 160 }, (_, i) => ({
	x: 60 + (i % 16) * 60,
	y: 110 + Math.floor(i / 16) * 40,
}));

async function wood(page: Page): Promise<number> {
	const good = page.getByRole("button", { name: /^Holz: / });
	const label = await good.getAttribute("aria-label");
	return Number(/: ([\d.]+)/.exec(label ?? "")?.[1]?.replace(".", ""));
}

export async function startMatch(page: Page): Promise<void> {
	const play = page.getByRole("button", { name: "Partie beginnen" });
	await expect(play).toBeVisible({ timeout: 30_000 });
	await play.click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 90_000,
	});
}

/** The simulation takes the price as soon as it accepts the site. */
export async function setFirstBuilding(page: Page): Promise<void> {
	// Paused, so nothing but the site changes the amount of wood.
	await page.keyboard.press("p");
	const before = await wood(page);
	await page.keyboard.press("b");
	await page.getByRole("button", { name: /^Holzfäller, / }).click();
	const answer = page
		.getByRole("group", { name: "Holzfäller platzieren" })
		.getByRole("status");
	for (const spot of SPOTS) {
		await page.mouse.move(spot.x, spot.y);
		await expect(answer).not.toHaveText(/Zeig mit der Maus/);
		if ((await answer.textContent()) !== "Guter Platz.") continue;
		await page.mouse.click(spot.x, spot.y);
		// The text can still belong to the spot before; then the site is refused.
		const isSet = await expect
			.poll(() => wood(page), { timeout: 2000 })
			.toBeLessThan(before)
			.then(() => true)
			.catch(() => false);
		if (isSet) return;
	}
	throw new Error("no place for the first building");
}
