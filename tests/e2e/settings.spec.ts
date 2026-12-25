/** Settings in the desktop profile: a changed key works, stays after a reload, never doubles. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";

// Without a GPU an image takes long, and the whole map is built twice.
test.setTimeout(240_000);

const settings = (page: Page) =>
	page.getByRole("dialog", { name: "Einstellungen" });
const row = (page: Page, name: RegExp) =>
	settings(page).getByRole("button", { name });

test("a changed key works after a reload, a taken one is refused", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(String(error)));
	await page.goto("/");
	const open = page.getByRole("button", { name: "Einstellungen" });
	await open.click();
	await expect(
		page.getByRole("heading", { name: "Einstellungen" }),
	).toBeFocused();

	await row(page, /^Übersichtskarte, /).click();
	await page.keyboard.press("m");
	await expect(settings(page).getByRole("alert")).toContainText(
		"M ist schon mit „Menü“ belegt.",
	);
	await page.keyboard.press("Home");
	await expect(row(page, /^Übersichtskarte, Taste Pos1/)).toBeFocused();
	await expect(settings(page)).toContainText("1 Taste geändert.");
	await page.keyboard.press("Escape");
	await expect(settings(page)).toBeHidden();
	await expect(open).toBeFocused();

	await page.reload();
	await startMatch(page);
	const map = page.getByRole("region", { name: "Karte" });
	await page.keyboard.press("k");
	await page.keyboard.press("Home");
	await expect(
		page.getByRole("heading", { name: "Karte", exact: true }),
	).toBeFocused();
	await page.keyboard.press("Home");
	await expect(map).toBeHidden();
	await expect(page.locator("canvas.ui-world")).toBeFocused();

	// The same window in the match, and the way back through the menu.
	await page.keyboard.press("m");
	await page.getByRole("button", { name: "Einstellungen" }).press("Enter");
	const off = settings(page).getByRole("switch", { name: "Tastenkürzel aus" });
	await off.click();
	await expect(off).toBeChecked();
	await page.keyboard.press("Escape");
	await expect(
		page.getByRole("button", { name: "Einstellungen" }),
	).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await page.keyboard.press("Home");
	const button = page.getByRole("button", { name: "Karte", exact: true });
	await expect(button).not.toHaveAttribute("aria-keyshortcuts");
	await expect(map).toBeHidden();
	expect(errors).toEqual([]);
});

test("a broken storage does not keep the page from starting", async ({
	page,
}) => {
	await page.addInitScript(() => {
		localStorage.setItem("auenzwist.keys", '{"codes":{"toggleMap":[1]');
	});
	await page.goto("/");
	await page.getByRole("button", { name: "Einstellungen" }).click();
	await expect(settings(page)).toContainText(
		"Alle Tasten stehen auf Standard.",
	);
});
