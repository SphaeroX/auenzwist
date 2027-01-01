/** Outwall, hoardings, keep and outwork in a running match, by real clicks and by keys. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import { putInto } from "../support/browser-saves";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import {
	type BastionScene,
	bastionScenesNatively,
} from "../support/native-research";
import { lookAt, middle } from "../support/native-walls-play";

const SIZES = [
	{ width: 1280, height: 720 },
	{ width: 1440, height: 900 },
];
let town: BastionScene;
let meadow: BastionScene;
let surrounded: BastionScene;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	const [first, second, third] = bastionScenesNatively();
	if (!first || !second || !third) throw new Error("no scenes");
	[town, meadow, surrounded] = [first, second, third];
});

async function begin(page: Page, { save }: BastionScene) {
	await page.setViewportSize({ width: 1280, height: 720 });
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

/** Goes on with Tab until the button has the focus, then presses it. */
async function reach(page: Page, target: Locator) {
	for (let i = 0; i < 80; i++) {
		if (await target.evaluate((one) => one === document.activeElement)) break;
		await page.keyboard.press("Tab");
	}
	await expect(target).toBeFocused();
	await page.keyboard.press("Enter");
}

type Way = "mouse" | "keys";
const use = (page: Page, way: Way, target: Locator) =>
	way === "mouse" ? clickOn(page, target) : reach(page, target);

/** Brings a place into the middle by a click on the map. */
const show = (page: Page, scene: BastionScene, [x, y]: [number, number]) =>
	lookAt(page, { ...scene, x, y }, x, y);

const region = (page: Page, name: string) =>
	page.getByRole("region", { name, exact: true });

/** Nothing sticks out of its frame or lies over the buttons on the right. */
async function expectRoom(page: Page, name: string, panels: Locator[]) {
	for (const size of SIZES) {
		await page.setViewportSize(size);
		const sides = await Promise.all(
			[/^Karte/, /^Burg/].map((name) =>
				page.getByRole("button", { name }).boundingBox(),
			),
		);
		for (const panel of panels) {
			const box = await panel.boundingBox();
			if (!box) throw new Error("not in sight");
			expect(box.x).toBeGreaterThanOrEqual(0);
			expect(box.x + box.width).toBeLessThanOrEqual(size.width);
			for (const side of sides) {
				if (!side) throw new Error("no buttons on the right");
				const isApart =
					box.x + box.width <= side.x || box.y + box.height <= side.y;
				expect(isApart).toBe(true);
			}
			expect(box.y + box.height).toBeLessThanOrEqual(size.height);
			const over = await panel.evaluate((element) => {
				const { right } = element.getBoundingClientRect();
				const parts = element.querySelectorAll("button, span, p, h2, img");
				return [...parts]
					.filter((part) => !part.closest(".az-tooltip"))
					.filter((part) => part.getBoundingClientRect().right > right + 1)
					.map((part) => part.textContent);
			});
			expect(over).toEqual([]);
		}
		await page.screenshot({
			path: test.info().outputPath(`${name}-${size.width}.png`),
		});
	}
	await page.setViewportSize({ width: 1280, height: 720 });
}

/** From close by, for the eye. */
async function picture(page: Page, name: string) {
	await page.mouse.move(640, 330);
	await page.mouse.wheel(0, -900);
	await page.waitForTimeout(1200);
	await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
	await page.mouse.wheel(0, 900);
	await page.waitForTimeout(1200);
}

async function chooseSquad(page: Page, scene: BastionScene) {
	await show(page, scene, scene.squad);
	const at = middle(page);
	await page.mouse.click(at.x, at.y - 6);
	await expect(region(page, "Spießknechte")).toBeVisible();
	// A panel lets a second click through while it opens.
	await page.waitForTimeout(400);
}

async function chooseWall(page: Page, scene: BastionScene) {
	await show(page, scene, scene.place);
	const { x, y } = middle(page);
	await page.mouse.click(x, y - 25);
	await expect(region(page, "Mauer")).toBeVisible();
	await page.waitForTimeout(400);
}

for (const way of ["mouse", "keys"] as const) {
	test(`hoardings hang on a whole wall with one order, by ${way}`, async ({
		page,
	}) => {
		test.setTimeout(240_000);
		await begin(page, town);
		await chooseWall(page, town);
		const wall = region(page, "Mauer");
		const order = page.locator("[data-hoard]");
		await expect(order).toHaveAccessibleName("Hurden bauen, 50 Holz, 40 s");
		await expectRoom(page, "hoarding-order", [wall]);
		await use(page, way, order);
		await expect(wall).toContainText("Hurden im Bau");
		await expect(order).toHaveAttribute("aria-disabled", "true");
		await page.waitForTimeout(6000);
		await expectRoom(page, "hoarding-site", [wall]);
		await picture(page, "hoarding-rises");
		await expect(wall).toContainText("Hurden stehen", { timeout: 90_000 });
		await expect(wall).toContainText("5 von 5 Stück");
		await expect(page.locator(".azs-war-notes")).toContainText(
			"Am Mauerfuß hilft kein Schirm.",
		);
		await expectRoom(page, "hoarding-stands", [wall]);
		await picture(page, "hoarding-stands");
	});

	test(`an outwall is laid before the wall, by ${way}`, async ({ page }) => {
		test.setTimeout(240_000);
		await begin(page, town);
		const [wx, wy] = town.place;
		await show(page, town, [wx, wy + 2]);
		await page.keyboard.press("b");
		await clickOn(page, page.getByText("Verteidigung", { exact: true }));
		// The row is laid anew with the tiles of the tab.
		await page.waitForTimeout(400);
		const tile = page.getByRole("button", { name: /^Zwinger, / });
		await use(page, way, tile);
		const band = page.getByRole("group", { name: "Zwinger platzieren" });
		await expect(band.getByText(/^20 m, 70 Stein/)).toBeVisible();
		const { x, y } = middle(page);
		if (way === "mouse") {
			await page.mouse.click(x + 72, y);
			await clickOn(page, band.getByRole("button", { name: /^Ende wechseln/ }));
			await page.mouse.click(x - 72, y);
		}
		await expect(band.getByRole("status")).toContainText("Dicht vor");
		await expect(band.getByText(/^20 m, 70 Stein/)).toBeVisible();
		await page.screenshot({ path: test.info().outputPath("plan.png") });
		const build = band.getByRole("button", { name: /^Zwinger bauen/ });
		if (way === "mouse") await clickOn(page, build);
		else await page.keyboard.press("Enter");
		await expect(page.getByText(/^Der Zwinger ist im Bau/)).toBeVisible();
		await page.keyboard.press("Escape");
		await page.keyboard.press("Escape");
		await show(page, town, [wx, wy + 2]);
		const panel = region(page, "Zwinger");
		await page.mouse.click(x, y - 8);
		await expect(panel).toBeVisible();
		await expect(panel).toContainText("Unversehrt", { timeout: 90_000 });
		await expect(panel).toContainText("2,5 m hoch");
		await expect(page.locator("[data-hoard]")).toHaveCount(0);
		await expectRoom(page, "outwall", [panel]);
		await picture(page, "outwall");
		await page.keyboard.press("Delete");
		const asked = page.getByRole("dialog", { name: "Zwinger abreißen?" });
		await expect(asked).toContainText("35 Stein zurück");
		await use(page, way, asked.getByRole("button", { name: /abreißen$/ }));
		await expect(panel).toBeHidden();
	});

	test(`a squad holds the keep and comes out again, by ${way}`, async ({
		page,
	}) => {
		test.setTimeout(180_000);
		await begin(page, town);
		await chooseSquad(page, town);
		const enter = page.locator('[data-keep="enter"]');
		await expect(enter).toHaveAccessibleName(
			"In den Bergfried, nahe am Burgtor",
		);
		await expectRoom(page, "keep-order", [region(page, "Mannstärke")]);
		await use(page, way, enter);
		const castle = region(page, "Marktburg");
		await expect(castle).toContainText("12 Spießknechte");
		await expect(castle).toContainText("Besatzung im Bergfried");
		await expect(page.locator(".azs-war-notes")).toContainText(
			"Die Burg fällt erst mit dem letzten Mann der Besatzung.",
		);
		await page.waitForTimeout(400);
		await expectRoom(page, "keep", [castle]);
		await use(page, way, page.locator('[data-keep="leave"]'));
		await expect(region(page, "Spießknechte")).toBeVisible();
		await expect(enter).toBeVisible();
	});

	test(`the surrounded castle shows its garrison as well, by ${way}`, async ({
		page,
	}) => {
		test.setTimeout(180_000);
		await begin(page, surrounded);
		await chooseSquad(page, surrounded);
		await use(page, way, page.locator('[data-keep="enter"]'));
		const castle = region(page, "Marktburg");
		await expect(castle).toContainText("Besatzung im Bergfried");
		await expect(castle).toContainText("Burg eingeschlossen", {
			timeout: 30_000,
		});
		await page.waitForTimeout(400);
		await expectRoom(page, "surrounded", [castle]);
		for (const size of SIZES) {
			await page.setViewportSize(size);
			const close = castle.getByRole("button", { name: "Auswahl aufheben" });
			await use(page, way, close);
			await expect(castle).toBeHidden();
			const gate = surrounded.castle;
			await show(page, surrounded, gate);
			const at = middle(page);
			await page.mouse.click(at.x, at.y - 40);
			await expect(castle).toContainText("Burg eingeschlossen");
			await page.waitForTimeout(400);
		}
		await use(page, way, page.locator('[data-keep="leave"]'));
		await expect(region(page, "Spießknechte")).toBeVisible();
	});

	test(`a squad builds an outwork, by ${way}`, async ({ page }) => {
		test.setTimeout(240_000);
		await begin(page, meadow);
		await chooseSquad(page, meadow);
		const order = page.locator("[data-outwork]");
		await expect(order).toHaveAccessibleName(
			"Vorwerk bauen, 30 Holz und 120 Stein, 25 s",
		);
		const strength = region(page, "Mannstärke");
		await expectRoom(page, "outwork-order", [strength]);
		await use(page, way, order);
		const aiming = region(page, "Vorwerk, Vorschau");
		await expect(aiming).toContainText("Fertig in 25 s, Platz für 16 Mann");
		await expectRoom(page, "outwork-aim", [aiming]);
		await page.keyboard.press("Escape");
		await expect(aiming).toBeHidden();
		await use(page, way, order);
		await expect(aiming).toBeVisible();
		const at = middle(page);
		if (way === "mouse") {
			await page.mouse.move(at.x + 80, at.y, { steps: 4 });
			await expect(aiming).toContainText("Freier Grund");
			await page.waitForTimeout(500);
			await page.screenshot({ path: test.info().outputPath("aim.png") });
			await page.mouse.click(at.x + 80, at.y);
		} else {
			await page.keyboard.press("ArrowRight");
			await expect(aiming).toContainText("Freier Grund");
			await page.keyboard.press("Enter");
		}
		await expect(aiming).toBeHidden();
		await expect(strength).toContainText("Davon gibt es nur eines.");
		if (way === "keys") return;
		await page.waitForTimeout(8000);
		await page.mouse.click(at.x + 80, at.y - 8);
		const block = region(page, "Vorwerk");
		await expect(block).toBeVisible();
		await expect(page.locator(".azs-war-notes")).toContainText(
			"Der Trupp baut es.",
		);
		await picture(page, "outwork-rises");
		await expect(block).toContainText("Unversehrt", { timeout: 90_000 });
		await expect(block).toContainText("16 Mann");
		await expectRoom(page, "outwork", [block]);
		await picture(page, "outwork");
	});
}

test("everything goes on after the page is loaded anew", async ({ page }) => {
	test.setTimeout(240_000);
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto("/");
	await putInto(page, {
		id: "auto",
		kind: "auto",
		at: Date.now(),
		tick: 0,
		seed: 3,
		difficulty: "easy",
		land: { size: 128, seats: 2 },
		houses: { own: "garbenau", foe: "quendelstein" },
		research: true,
		view: null,
		data: town.save,
	});
	const goOn = async () => {
		await page.reload();
		await page.getByRole("button", { name: /^Partie fortsetzen/ }).click();
		await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
			timeout: 90_000,
		});
		// A match that is taken up waits for the player.
		await page.getByRole("button", { name: /^Weiter/ }).click();
	};
	await goOn();
	await chooseSquad(page, town);
	await clickOn(page, page.locator('[data-keep="enter"]'));
	await expect(region(page, "Marktburg")).toContainText("12 Spießknechte");
	await chooseWall(page, town);
	await clickOn(page, page.locator("[data-hoard]"));
	await expect(region(page, "Mauer")).toContainText("Hurden im Bau");
	// The words for a page that goes are fetched every two seconds.
	await page.waitForTimeout(5000);
	await goOn();
	await chooseWall(page, town);
	await expect(region(page, "Mauer")).toContainText("Hurden im Bau");
	await expect(region(page, "Mauer")).toContainText("Hurden stehen", {
		timeout: 90_000,
	});
	await show(page, town, town.castle);
	const home = middle(page);
	await page.mouse.click(home.x, home.y - 40);
	await expect(region(page, "Marktburg")).toContainText("12 Spießknechte");
	await page.waitForTimeout(400);
	await clickOn(page, page.locator('[data-keep="leave"]'));
	await expect(region(page, "Spießknechte")).toBeVisible();
});
