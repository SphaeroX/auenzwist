/** The window of the research in the finished build: keys, focus, running match, evaluation. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import {
	type ResearchSaves,
	researchSavesNatively,
} from "../support/native-research";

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

async function begin(page: Page, save: number[], size = [1280, 720]) {
	const [width = 0, height = 0] = size;
	await page.setViewportSize({ width, height });
	await goOnFrom(page, save);
	await page.goto("/");
	await startMatch(page);
}

/** Nothing of the window lies outside or over something else. */
async function checkFit(page: Page) {
	const seen = await windowOf(page).evaluate((panel) => {
		const box = panel.getBoundingClientRect();
		const isInside = (element: Element) => {
			const { left, right, top, bottom } = element.getBoundingClientRect();
			return (
				left >= box.left - 1 &&
				right <= box.right + 1 &&
				top >= box.top - 1 &&
				bottom <= box.bottom + 1
			);
		};
		const cut = [...panel.querySelectorAll("button, p, li, .name, .caption")]
			.filter(
				(element) =>
					!isInside(element) || element.scrollWidth > element.clientWidth + 1,
			)
			.map((element) => element.textContent);
		const parts = [...panel.querySelectorAll(".azs-game-vor__in > *")].map(
			(element) => element.getBoundingClientRect(),
		);
		const overlaps = parts.filter(
			({ bottom }, i) => bottom > (parts[i + 1]?.top ?? box.bottom) + 1,
		).length;
		return { cut, overlaps, below: box.bottom - window.innerHeight };
	});
	expect(seen.cut).toEqual([]);
	expect(seen.overlaps).toBe(0);
	expect(seen.below).toBeLessThan(0);
}

test("a new match begins with research, and N opens it without a scriptorium", async ({
	page,
}) => {
	test.setTimeout(180_000);
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto("/?seed=7");
	await startMatch(page);
	await page.keyboard.press("n");
	const panel = windowOf(page);
	await expect(panel).toContainText("Du hast noch keine Schreibstube.");
	await expect(stepOf(page, "Schmiedekunst")).toBeFocused();
	await expect(panel).toContainText("Du brauchst eine Schreibstube.");
	await expect(panel).toContainText("Sie kostet 40 Holz und 30 Stein.");
	await checkFit(page);
	await page.keyboard.press("n");
	await expect(panel).toBeHidden();

	await page.keyboard.press("b");
	await page.getByRole("button", { name: "Handwerk" }).click();
	const smithy = page.getByRole("button", { name: /^Schmiede, / });
	await expect(smithy).toHaveAttribute("aria-disabled", "true");
	await expect(smithy).toContainText("Noch nicht erforscht");
	await page.getByRole("button", { name: /^Schreibstube, / }).click();
	await expect(
		page.getByRole("group", { name: "Schreibstube platzieren" }),
	).toBeVisible();
	await page.screenshot({ path: test.info().outputPath("build.png") });
});

test("a research begins with the keyboard alone while the match runs on", async ({
	page,
}) => {
	test.setTimeout(240_000);
	await begin(page, saves.town);
	const open = page.getByRole("button", { name: "Forschung" });
	await open.focus();
	await page.keyboard.press("Enter");
	const panel = windowOf(page);
	await expect(stepOf(page, "Schmiedekunst")).toBeFocused();

	// The arrows lead through the ways and show what they reach.
	await page.keyboard.press("ArrowUp");
	await expect(stepOf(page, "Bauhütte")).toBeFocused();
	await page.keyboard.press("ArrowRight");
	await expect(stepOf(page, "Fallgatter")).toBeFocused();
	await expect(panel).toContainText("Diese Kunst ist noch nicht im Spiel.");
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("ArrowDown");
	await expect(stepOf(page, "Schmiedekunst")).toBeFocused();
	await checkFit(page);

	// Menu and back.
	await page.keyboard.press("m");
	await expect(page.getByRole("dialog", { name: "Menü" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(stepOf(page, "Schmiedekunst")).toBeFocused();

	// Enter on the step only leads to the button.
	await page.keyboard.press("Enter");
	const go = panel.getByRole("button", { name: "Schmiedekunst erforschen" });
	await expect(go).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(
		panel.getByRole("button", { name: "Forschung schließen" }),
	).toBeFocused();
	await page.keyboard.press("Shift+Tab");
	await page.keyboard.press("Enter");
	await expect(panel).toContainText(/Läuft, noch 0:5\d/);
	await expect(go).toBeHidden();
	await expect(stepOf(page, "Schmiedekunst")).toBeFocused();
	// The time goes on under the open window.
	await expect(panel).toContainText(/Läuft, noch 0:4\d/, { timeout: 60_000 });
	await checkFit(page);

	await page.keyboard.press("Escape");
	await expect(panel).toBeHidden();
	await expect(open).toBeFocused();
});

for (const size of [
	[1280, 720],
	[1440, 900],
]) {
	test(`every step fits into the window at ${size.join(" x ")}`, async ({
		page,
	}) => {
		test.setTimeout(240_000);
		await begin(page, saves.busy, size);
		await page.keyboard.press("p");
		await page.keyboard.press("n");
		await expect(stepOf(page, "Zollrecht")).toBeFocused();
		await expect(windowOf(page)).toContainText(
			/Die Schreibstube arbeitet am Zollrecht, noch 1:\d\d\./,
		);
		await page.screenshot({ path: test.info().outputPath("run.png") });
		await checkFit(page);
		const steps = windowOf(page).locator("[data-advance]");
		await expect(steps).toHaveCount(21);
		for (const step of await steps.all()) {
			// Playwright does not click what is `aria-disabled`; the focus shows it as well.
			await step.focus();
			await checkFit(page);
		}
	});
}

test("the evaluation counts the steps and fits at 1280 x 720", async ({
	page,
}) => {
	test.setTimeout(300_000);
	await begin(page, saves.storm);
	await page.keyboard.press("n");
	await expect(windowOf(page)).toBeVisible();
	const row = page.getByRole("row", { name: /^Erforschte Stufen/ });
	await expect(row).toBeVisible({ timeout: 240_000 });
	await expect(row).toHaveText(/Erforschte Stufen31/);
	await expect(windowOf(page)).toBeHidden();
	await expect(page.getByRole("row")).toHaveCount(7);
	await page.screenshot({ path: test.info().outputPath("end.png") });
	const hidden = await page
		.locator(".azs-game-end__in")
		.evaluate((inside) => inside.scrollHeight - inside.clientHeight);
	expect(hidden).toBeLessThanOrEqual(0);
	for (const name of ["Noch eine Partie", "Zur Startseite"]) {
		await expect(page.getByRole("button", { name })).toBeInViewport({
			ratio: 1,
		});
	}
});
