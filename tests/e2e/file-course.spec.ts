/** A match out of a file near its end, and the map above chosen squads in a low window. */
import { expect, type Page, test } from "@playwright/test";
import { putInto } from "../support/browser-saves";
import { goOnFrom } from "../support/native-field";
import {
	type RightsSaves,
	rightsSavesNatively,
} from "../support/native-rights";

let saves: RightsSaves;
test.beforeAll(() => {
	test.setTimeout(300_000);
	saves = rightsSavesNatively();
});
test.beforeEach(async ({ page }) => {
	test.setTimeout(240_000);
	await page.setViewportSize({ width: 1280, height: 720 });
});

const button = (page: Page, name: string | RegExp) =>
	page.getByRole("button", { name, exact: typeof name === "string" });
const isPlaying = (page: Page) =>
	expect(button(page, /^Holz: /)).toBeVisible({ timeout: 120_000 });

test("the course of a match out of a file tells no wrong times", async ({
	page,
}) => {
	// Without a view it is taken up like a file; the made up match itself could not be proved.
	await page.goto("/");
	await putInto(page, {
		id: "auto",
		kind: "auto",
		at: Date.now(),
		tick: 18_000,
		seed: 21,
		difficulty: "medium",
		land: { size: 128, seats: 2 },
		houses: { own: "sturmhut", foe: "binsenfurt" },
		view: null,
		data: saves.won,
	});
	await page.reload();
	await button(page, /^Partie fortsetzen/).click();
	await isPlaying(page);
	await page.keyboard.press("p");
	const end = page.getByRole("dialog", { name: /hat gesiegt\.$/ });
	await expect(end).toBeVisible({ timeout: 120_000 });
	await expect(end).toContainText(
		"Aus einer Datei geladen. Der Verlauf davor fehlt.",
	);
	await expect(end).toContainText("Die Fehde ist entschieden.");
	await expect(end.locator("ol")).not.toContainText(
		/alle drei Marktrechte|zum ersten Mal|erster Trupp|Nahrung/,
	);
});

test("the map above the bar has no heading without anything below it", async ({
	page,
}) => {
	await goOnFrom(page, saves.open);
	await page.goto("/");
	await button(page, "Einführung").click();
	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
	const heading = page.locator("#rights-title");
	const map = page.locator(".azs-game-mapp");
	await expect(page.locator(".azs-match-tab")).toHaveText(/Märkte: du 0/, {
		timeout: 60_000,
	});
	await page.keyboard.press("k");
	await expect(map).toBeVisible();
	await expect(heading).toBeVisible();
	await button(page, "Bauen").click();
	await expect(page.locator(".ui-map--above")).toBeVisible();
	await expect(heading).toBeHidden();
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect(heading).toBeVisible();
});
