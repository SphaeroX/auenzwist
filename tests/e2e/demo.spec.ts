/**
 * Plays the start of a real match in the finished build: real simulation, real 3D view.
 * Only what a player sees and does; seed and tempo come from the address.
 */
import { expect, type Locator, type Page, test } from "@playwright/test";

const TEMPO = 12;
/** Where the squad is sent: beside the castle, clear of all panels. Stays unbuilt. */
const GOAL = { x: 880, y: 430 };
/** Places on the ground, clear of header, guide, and build bar. */
const SPOTS = Array.from({ length: 160 }, (_, i) => ({
	x: 60 + (i % 16) * 60,
	y: 110 + Math.floor(i / 16) * 40,
})).filter(({ x, y }) => Math.hypot(x - GOAL.x, y - GOAL.y) > 130);

const good = (page: Page, name: string): Locator =>
	page.getByRole("button", { name: new RegExp(`^${name}: `) });

async function amount(page: Page, name: string): Promise<number> {
	const label = await good(page, name).getAttribute("aria-label");
	return Number(/: ([\d.]+)/.exec(label ?? "")?.[1]?.replace(".", ""));
}

/** Opens the build bar, waits for the goods and builds on the first free spot. */
async function build(page: Page, name: string, spots = SPOTS) {
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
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
	for (const spot of spots) {
		await page.mouse.move(spot.x, spot.y);
		await expect(answer).not.toHaveText(/Zeig mit der Maus/);
		if ((await answer.textContent()) !== "Guter Platz.") continue;
		await page.mouse.click(spot.x, spot.y);
		// The text can still belong to the spot before; then the site is refused.
		const isBuilt = await answer
			.waitFor({ state: "detached", timeout: 1000 })
			.then(() => true)
			.catch(() => false);
		if (!isBuilt) continue;
		await page.keyboard.press("p");
		await page.keyboard.press("Escape");
		return spot;
	}
	throw new Error(`no place for ${name}`);
}

test("a match runs from the start page to its end", async ({ page }) => {
	test.setTimeout(240_000);
	const problems: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));

	await page.goto(`/?seed=7&tempo=${TEMPO}`);
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(good(page, "Holz")).toBeVisible({ timeout: 60_000 });

	// A little farther away there is more ground to build on.
	await page.mouse.move(640, 300);
	await page.mouse.wheel(0, 300);

	await test.step("a woodcutter brings wood", async () => {
		const start = await amount(page, "Holz");
		await build(page, "Holzfäller");
		expect(await amount(page, "Holz")).toBeLessThan(start);
		await expect
			.poll(() => amount(page, "Holz"), { timeout: 60_000 })
			.toBeGreaterThan(start);
	});

	const barracks = await test.step("a village grows", async () => {
		await build(page, "Garten");
		await build(page, "Steinbruch");
		await build(page, "Wohnhaus");
		await build(page, "Garten");
		// In front of the castle, where nothing hides it from the click below.
		return build(page, "Waffenhaus", SPOTS.toReversed());
	});

	await test.step("a squad is trained", async () => {
		await page.mouse.click(barracks.x, barracks.y);
		const spearmen = page.getByRole("button", { name: /^Spießknechte: / });
		await expect(spearmen).not.toHaveAttribute("aria-disabled", "true", {
			timeout: 120_000,
		});
		await spearmen.click();
		await expect(page.getByText(/^Spießknechte, \d+ % bereit$/)).toBeVisible();
		await expect(page.getByText("Kein Auftrag")).toBeVisible({
			timeout: 60_000,
		});
		await page.keyboard.press("Escape");
	});

	await test.step("the squad walks where it is sent", async () => {
		const squad = page.getByRole("region", { name: "Spießknechte" });
		await page.mouse.move(20, 80);
		await page.mouse.down();
		await page.mouse.move(1000, 700, { steps: 4 });
		await page.mouse.up();
		await expect(squad).toBeVisible();
		await page.mouse.click(GOAL.x, GOAL.y, { button: "right" });
		await expect(async () => {
			await page.keyboard.press("Escape");
			await expect(squad).toBeHidden();
			await page.mouse.click(GOAL.x, GOAL.y);
			await expect(squad).toBeVisible({ timeout: 500 });
		}).toPass({ timeout: 60_000 });
	});

	await test.step("giving up ends the match", async () => {
		await page.keyboard.press("m");
		await page.getByRole("button", { name: "Partie aufgeben" }).click();
		await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
		const end = page.getByRole("dialog", { name: "Du hast aufgegeben." });
		await expect(end).toBeVisible();
		await expect(end.getByText("Bewohner am Ende")).toBeVisible();
		await end.getByRole("button", { name: "Zur Startseite" }).click();
		await expect(
			page.getByRole("button", { name: "Partie beginnen" }),
		).toBeVisible();
	});

	expect(problems).toEqual([]);
});

test("the names in the build bar stay apart in a narrow window", async ({
	page,
}) => {
	test.setTimeout(120_000);
	await page.setViewportSize({ width: 1024, height: 768 });
	await page.goto("/?seed=7");
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(good(page, "Holz")).toBeVisible({ timeout: 60_000 });
	await page.keyboard.press("b");
	await page.getByRole("button", { name: /^Holzfäller, / }).click();
	await expect(
		page.getByRole("group", { name: "Holzfäller platzieren" }),
	).toBeVisible();

	const tooWide = await page
		.locator(".az-build-name")
		.evaluateAll((names) =>
			names
				.filter((name) => name.scrollWidth > name.clientWidth)
				.map((name) => name.textContent),
		);
	expect(tooWide).toEqual([]);

	// Those outside the bar can be reached.
	const last = page.getByRole("button", { name: /^Wachturm, / });
	await last.scrollIntoViewIfNeeded();
	await expect(last).toBeInViewport({ ratio: 0.9 });
});
