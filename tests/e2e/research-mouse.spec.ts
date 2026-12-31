/** The window of the research with the mouse alone, a held key, the letter over it, and the row of buttons below. */
import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { ADVANCES } from "../../src/sim/protocol";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import {
	type ResearchSaves,
	researchSavesNatively,
} from "../support/native-research";

const texts: Record<string, string> = JSON.parse(
	readFileSync("src/i18n/de.json", "utf8"),
);
/** All that can stand below the title while something is studied. */
const LINES = ADVANCES.flatMap((id) =>
	["rests", "works"].map((state) =>
		(texts[`research.desk.${state}`] ?? "")
			.replace("{at}", texts[`research.${id}.at`] ?? "")
			.replace("{time}", "3:00"),
	),
);

let saves: ResearchSaves;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	saves = researchSavesNatively();
});

const windowOf = (page: Page) =>
	page.getByRole("dialog", { name: "Forschung" });
const stepOf = (page: Page, name: string) =>
	windowOf(page).locator("[data-advance]", { hasText: name });
const openOf = (page: Page) => page.getByRole("button", { name: "Forschung" });

async function begin(page: Page, save: number[], size = [1280, 720]) {
	const [width = 0, height = 0] = size;
	await page.setViewportSize({ width, height });
	await goOnFrom(page, save);
	await page.goto("/");
	await startMatch(page);
}

/** Like a hand: whatever lies on top there gets the click, also what is `aria-disabled`. */
async function clickOn(page: Page, target: Locator) {
	const box = await target.boundingBox();
	if (!box) throw new Error("nothing to click");
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function boxOf(target: Locator) {
	const box = await target.boundingBox();
	if (!box) throw new Error("not in sight");
	const { x, y, width, height } = box;
	return { left: x, right: x + width, top: y, bottom: y + height };
}
type Box = Awaited<ReturnType<typeof boxOf>>;
const isApart = (a: Box, b: Box) =>
	a.right <= b.left ||
	b.right <= a.left ||
	a.bottom <= b.top ||
	b.bottom <= a.top;

test("the mouse alone chooses, begins and closes", async ({ page }) => {
	test.setTimeout(180_000);
	await begin(page, saves.town);
	await clickOn(page, openOf(page));
	const panel = windowOf(page);
	await expect(stepOf(page, "Schmiedekunst")).toBeFocused();
	await clickOn(page, stepOf(page, "Fallgatter"));
	await expect(panel).toContainText("Festungsbau, Stufe 2");
	await clickOn(page, stepOf(page, "Schmiedekunst"));
	const go = panel.getByRole("button", { name: "Schmiedekunst erforschen" });
	await clickOn(page, go);
	await expect(panel).toContainText(/Läuft, noch 0:5\d/);
	await expect(go).toBeHidden();
	await clickOn(
		page,
		panel.getByRole("button", { name: "Forschung schließen" }),
	);
	await expect(panel).toBeHidden();
});

test("a held key opens the window but spends nothing", async ({ page }) => {
	test.setTimeout(180_000);
	await begin(page, saves.town);
	await openOf(page).focus();
	// Pressed again without being let go, the browser reports it as repeated.
	await page.keyboard.down("Enter");
	const step = stepOf(page, "Schmiedekunst");
	await expect(step).toBeFocused();
	for (let i = 0; i < 6; i++) {
		await page.keyboard.down("Enter");
		await page.waitForTimeout(60);
	}
	await expect(step).toBeFocused();
	await page.keyboard.up("Enter");

	await page.keyboard.press("Enter");
	const go = windowOf(page).getByRole("button", {
		name: "Schmiedekunst erforschen",
	});
	await expect(go).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(windowOf(page)).toContainText(/Läuft, noch 0:5\d/);
	await expect(page.getByText("Geht nicht")).toBeHidden();
});

for (const size of [
	[1280, 720],
	[1440, 900],
]) {
	const name = size.join(" x ");
	test(`the letter is told beside the title at ${name}`, async ({ page }) => {
		test.setTimeout(180_000);
		await begin(page, saves.muster, size);
		await page.keyboard.press("n");
		const panel = windowOf(page);
		const tab = page.getByRole("button", { name: /^Fehdebrief: noch/ });
		await expect(tab).toBeVisible({ timeout: 60_000 });
		const message = page.getByText("Ein Fehdebrief von");
		await expect(message).toBeVisible();
		await page.screenshot({ path: test.info().outputPath("letter.png") });
		const news = [
			await boxOf(tab),
			await boxOf(page.locator(".azs-dnews .az-message")),
		];
		const parts = [
			panel.getByRole("heading", { name: "Forschung" }),
			panel.locator("header p"),
			panel.getByRole("button", { name: "Forschung schließen" }),
			panel.locator(".azs-game-stufen"),
		];
		for (const part of parts) {
			const box = await boxOf(part);
			for (const seen of news) expect(isApart(seen, box)).toBe(true);
		}
		// The longest line below the title ends before them as well.
		const longest = await panel.locator("header p").evaluate((line, texts) => {
			const widths = texts.map((text) => {
				line.textContent = text;
				return line.getBoundingClientRect().right;
			});
			return Math.max(...widths);
		}, LINES);
		expect(longest).toBeLessThanOrEqual(news[0]?.left ?? 0);
		await clickOn(page, tab);
		await expect(panel).toBeHidden();
		await expect(
			page.getByRole("button", { name: "Fehde annehmen" }),
		).toBeVisible();
	});

	test(`three groups fit into the row below at ${name}`, async ({ page }) => {
		test.setTimeout(180_000);
		await begin(page, saves.muster, size);
		await page.keyboard.press("p");
		const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
		await page.mouse.move(40, 110);
		await page.mouse.down();
		await page.mouse.move(width / 2, height / 2, { steps: 4 });
		await page.mouse.move(width - 10, height - 90, { steps: 4 });
		await page.mouse.up();
		for (const digit of [1, 2, 3]) await page.keyboard.press(`Shift+${digit}`);
		await page.keyboard.press("Escape");
		await expect(openOf(page)).toBeVisible();
		await page.screenshot({ path: test.info().outputPath("groups.png") });
		const buttons = page.locator(".azs-drest .az-btn");
		await expect(buttons).toHaveCount(8);
		const boxes: Box[] = [];
		for (const button of await buttons.all()) boxes.push(await boxOf(button));
		for (const [i, box] of boxes.entries()) {
			expect(box.left).toBeGreaterThanOrEqual(0);
			expect(box.right).toBeLessThanOrEqual(width);
			expect(box.bottom).toBeLessThanOrEqual(height);
			for (const other of boxes.slice(i + 1)) {
				const gap = { ...other, left: other.left - 4, right: other.right + 4 };
				expect(isApart(box, gap)).toBe(true);
			}
		}
	});
}
