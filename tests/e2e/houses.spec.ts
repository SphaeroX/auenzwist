/** The houses in the finished build: chosen, remembered, and carried through a match and a save. */
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { loadEngine } from "../../src/sim/engine";
import type { Houses } from "../../src/sim/protocol";
import { goOnFrom } from "../support/native-field";

const group = (page: Page, name: string) =>
	page.getByRole("group", { name, exact: true });
const answer = (page: Page, field: string, name: string) =>
	group(page, field).getByRole("button", { name, exact: true });
const start = (page: Page) =>
	page.getByRole("button", { name: "Partie beginnen" });

async function begin(page: Page): Promise<void> {
	await start(page).click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 120_000,
	});
}

/** The names on the map, and those on the evaluation after giving up. */
async function expectHouses(page: Page, own: string, foe: string) {
	await page.keyboard.press("k");
	const map = page.getByRole("region", { name: "Karte" });
	await expect(map).toContainText(`Marktburg von ${foe}`);
	await page.keyboard.press("k");
	await expect(map).toBeHidden();

	await page.getByRole("button", { name: "Menü", exact: true }).click();
	await page.getByRole("button", { name: "Aufgeben" }).click();
	const question = page.getByRole("dialog");
	await expect(question).toContainText(`${foe} gewinnt`);
	await question.getByRole("button", { name: "Aufgeben" }).click();
	const end = page.getByRole("dialog", { name: /./ });
	await expect(end).toContainText(`${foe} gewinnt die Fehde.`, {
		timeout: 60_000,
	});
	await expect(end.getByRole("columnheader")).toHaveText([own, foe]);
	const crests = end.getByRole("columnheader").locator("img");
	for (const [i, name] of [own, foe].entries()) {
		await expect(crests.nth(i)).toHaveAttribute(
			"src",
			new RegExp(`crest-${name.toLowerCase()}\\.svg$`),
		);
		await expect(crests.nth(i)).toHaveJSProperty("complete", true);
		await expect(crests.nth(i)).not.toHaveJSProperty("naturalWidth", 0);
	}
}

test("the chosen houses are remembered and carry the match", async ({
	page,
}) => {
	test.setTimeout(300_000);
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	await page.goto("/?seed=48213");
	await answer(page, "Dein Haus", "Sturmhut").click();
	await expect(answer(page, "Gegner", "Zugelost")).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(answer(page, "Gegner", "Sturmhut")).toHaveCount(0);
	await expect(start(page)).toContainText("Gegner zugelost");
	await answer(page, "Gegner", "Quendelstein").click();

	await page.reload();
	await expect(answer(page, "Dein Haus", "Sturmhut")).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(start(page)).toContainText("Gegen Quendelstein");
	await begin(page);
	await expectHouses(page, "Sturmhut", "Quendelstein");
	expect(problems).toEqual([]);
});

test("the houses of the address do not take the place of the remembered ones", async ({
	page,
}) => {
	const pressed = (field: string, name: string) =>
		expect(answer(page, field, name)).toHaveAttribute("aria-pressed", "true");
	await page.goto("/");
	await answer(page, "Dein Haus", "Quendelstein").click();
	await page.goto("/?house=garbenau&foe=drawn");
	await pressed("Dein Haus", "Garbenau");
	await page.getByRole("button", { name: "schwer", exact: true }).click();
	await pressed("Dein Haus", "Garbenau");
	await page.goto("/");
	await pressed("Dein Haus", "Quendelstein");
	await pressed("Gegner", "Sturmhut");
	await expect(start(page)).toContainText("schwer");
});

test("a loaded match keeps its own houses", async ({ page }) => {
	test.setTimeout(300_000);
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const houses: Houses = { own: "quendelstein", foe: "garbenau" };
	engine.create(48213, 0, { size: 128, seats: 2 }, houses);
	await goOnFrom(page, [...engine.save()]);
	await page.goto("/?house=binsenfurt&foe=sturmhut");
	await expect(start(page)).toContainText("Gegen Sturmhut");
	await begin(page);
	await expectHouses(page, "Quendelstein", "Garbenau");
});

for (const [width, height] of [
	[1280, 720],
	[1920, 1080],
	[700, 900],
] as const) {
	test(`the start page can be used at ${width} x ${height}`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height });
		await page.goto("/");
		await expect(start(page)).toBeInViewport({ ratio: 1 });
		const last = page.getByText("Kostenlos. Ohne Konto");
		if (width >= 1280) await expect(last).toBeInViewport({ ratio: 1 });
		await last.scrollIntoViewIfNeeded();
		await expect(last).toBeInViewport({ ratio: 1 });
		await answer(page, "Gegner", "Zugelost").click();
		const wide = await page.evaluate(() => [
			document.documentElement.scrollWidth,
			document.documentElement.clientWidth,
		]);
		expect(wide[0]).toBe(wide[1]);
	});
}
