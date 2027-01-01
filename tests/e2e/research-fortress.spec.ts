/** Masons, portcullis and moat in a running match, by real clicks and by keys. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import {
	type FortressScene,
	fortressScenesNatively,
} from "../support/native-research";
import { lookAt, middle } from "../support/native-walls-play";

let scene: FortressScene;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	const [first] = fortressScenesNatively();
	if (!first) throw new Error("no scene");
	scene = first;
});

async function begin(page: Page) {
	await page.setViewportSize({ width: 1280, height: 720 });
	await goOnFrom(page, scene.save);
	await page.goto("/");
	await startMatch(page);
}

/** Like a hand: whatever lies on top there gets the click. */
async function clickOn(page: Page, target: Locator) {
	const box = await target.boundingBox();
	if (!box) throw new Error("nothing to click");
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Goes on with Tab until the button has the focus, then presses it. */
async function reach(page: Page, target: Locator) {
	for (let i = 0; i < 60; i++) {
		if (await target.evaluate((one) => one === document.activeElement)) break;
		await page.keyboard.press("Tab");
	}
	await expect(target).toBeFocused();
	await page.keyboard.press("Enter");
}

const look = (page: Page, down = 0) => {
	const [x, y] = scene.gate;
	return lookAt(page, { ...scene, x, y }, x, y + down);
};

/** From close by, for the eye. */
async function picture(page: Page, name: string) {
	await page.mouse.move(640, 330);
	await page.mouse.wheel(0, -900);
	await page.waitForTimeout(1200);
	await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}

const gatePanel = (page: Page) =>
	page.getByRole("region", { name: "Tor", exact: true });

async function chooseGate(page: Page) {
	await look(page);
	const { x, y } = middle(page);
	await page.mouse.click(x, y - 30);
	await expect(gatePanel(page)).toBeVisible();
	// A panel lets a second click through while it opens.
	await page.waitForTimeout(400);
}

for (const way of ["mouse", "keys"] as const) {
	test(`the portcullis falls at once, by ${way}`, async ({ page }) => {
		test.setTimeout(180_000);
		await begin(page);
		await chooseGate(page);
		const panel = gatePanel(page);
		const drop = panel.getByRole("button", { name: /^Fallgatter/ });
		await expect(drop).toHaveAccessibleName("Fallgatter, Schließt sofort");
		const shut = panel.getByRole("button", { name: "Zu", exact: true });
		await expect(shut).toHaveAttribute("aria-pressed", "false");
		if (way === "mouse") await clickOn(page, drop);
		else await reach(page, drop);
		await expect(shut).toHaveAttribute("aria-pressed", "true");
		await expect(drop).toHaveAttribute("aria-disabled", "true");
		await expect(panel).toContainText(/Noch \d+ Sekunden/);
		await picture(page, "portcullis");
		// The gate itself can be opened at any time.
		await clickOn(page, panel.getByRole("button", { name: "Offen" }));
		await expect(shut).toHaveAttribute("aria-pressed", "false");
		await expect(panel).toContainText(/Noch \d+ Sekunden/);
		await expect(panel).toContainText("Schließt sofort", { timeout: 60_000 });
	});

	test(`a moat is dug before the wall and filled up, by ${way}`, async ({
		page,
	}) => {
		test.setTimeout(240_000);
		await begin(page);
		await look(page, 1);
		await page.keyboard.press("b");
		await clickOn(page, page.getByText("Verteidigung", { exact: true }));
		// The row is laid anew with the tiles of the tab.
		await page.waitForTimeout(400);
		const tile = page.getByRole("button", { name: /^Wassergraben, / });
		if (way === "mouse") await clickOn(page, tile);
		else await reach(page, tile);
		const band = page.getByRole("group", { name: "Wassergraben platzieren" });
		const { x, y } = middle(page);
		if (way === "mouse") {
			await page.mouse.click(x + 143, y);
			await clickOn(page, band.getByRole("button", { name: /^Ende wechseln/ }));
			await page.mouse.click(x - 143, y);
		} else {
			// The first piece looks for free ground beside the driveway.
			await expect(band.getByText("20 m, 20 Holz")).toBeVisible();
			for (const text of ["24 m", "28 m", "32 m", "36 m", "40 m"]) {
				await page.keyboard.press("ArrowRight");
				await expect(band.getByText(text)).toBeVisible();
				// The next step counts only after a moment, as for every line.
				await page.waitForTimeout(250);
			}
			await expect(band.getByText(/^40 m, 36 Holz/)).toBeVisible();
		}
		await expect(band.getByRole("status")).toContainText(/^Dicht vor|bleiben/);
		await expect(
			page.getByText("Die Zufahrt zum Tor bleibt trocken."),
		).toBeVisible();
		await page.screenshot({ path: test.info().outputPath("plan.png") });
		const build = band.getByRole("button", { name: /^Wassergraben bauen/ });
		if (way === "mouse") await clickOn(page, build);
		else await page.keyboard.press("Enter");
		await expect(page.getByText(/^Der Graben wird ausgehoben/)).toBeVisible();
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await look(page, 1);
		// The tile before the gate is dry; beside it there is water.
		const panel = page.getByRole("region", { name: "Wassergraben" });
		await page.mouse.click(x + 85, y);
		await expect(panel).toBeVisible();
		await expect(panel).toContainText("Leitern und Rammen kommen nicht", {
			timeout: 90_000,
		});
		await picture(page, "moat");
		const demolish = panel.getByRole("button", { name: /^Abreißen/ });
		if (way === "mouse") await clickOn(page, demolish);
		else await page.keyboard.press("Delete");
		const asked = page.getByRole("dialog", { name: "Wassergraben abreißen?" });
		await expect(asked).toContainText("Holz zurück");
		const sure = asked.getByRole("button", { name: /abreißen$/ });
		if (way === "mouse") await clickOn(page, sure);
		else await reach(page, sure);
		await expect(panel).toBeHidden();
	});
}

test("the masons mend a damaged wall without an order", async ({ page }) => {
	test.setTimeout(180_000);
	await begin(page);
	await look(page);
	const { x, y } = middle(page);
	// The first piece of the wall is the damaged one.
	await page.mouse.click(x - 143, y - 20);
	const panel = page.getByRole("region", { name: "Mauer", exact: true });
	await expect(panel).toBeVisible();
	const note = page.locator(".azs-war-notes");
	await expect(note).toContainText("Die Bauhütte bessert hier aus.");
	await picture(page, "masons");
	await expect(note).toBeHidden({ timeout: 120_000 });
	await expect(panel).toContainText("Unversehrt");
});
