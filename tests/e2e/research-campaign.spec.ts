/** Camp and encirclement in a running match, by real clicks and by keys. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import { putInto } from "../support/browser-saves";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import {
	type CampaignScene,
	campaignScenesNatively,
} from "../support/native-research";
import { lookAt, middle } from "../support/native-walls-play";

const SIZES = [
	{ width: 1280, height: 720 },
	{ width: 1440, height: 900 },
];
let meadow: CampaignScene;
let ring: CampaignScene;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	const [first, second] = campaignScenesNatively();
	if (!first || !second) throw new Error("no scenes");
	[meadow, ring] = [first, second];
});

async function begin(page: Page, { save }: CampaignScene) {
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
const show = (page: Page, scene: CampaignScene, x: number, y: number) =>
	lookAt(page, { ...scene, x, y }, x, y);

const squadPanel = (page: Page) =>
	page.getByRole("region", { name: "Spießknechte" });

async function chooseSquad(page: Page, scene: CampaignScene) {
	const [x, y] = scene.squad;
	await show(page, scene, x, y);
	const at = middle(page);
	await page.mouse.click(at.x, at.y - 6);
	await expect(squadPanel(page)).toBeVisible();
	// A panel lets a second click through while it opens.
	await page.waitForTimeout(400);
}

async function expectApart(page: Page, parts: Locator[]) {
	const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
	const boxes = await Promise.all(
		parts.map(async (part) => {
			const box = await part.boundingBox();
			if (!box) throw new Error("not in sight");
			return box;
		}),
	);
	for (const [i, a] of boxes.entries()) {
		expect(a.x).toBeGreaterThanOrEqual(0);
		expect(a.x + a.width).toBeLessThanOrEqual(width);
		expect(a.y + a.height).toBeLessThanOrEqual(height);
		for (const b of boxes.slice(i + 1)) {
			const isApart =
				a.x + a.width <= b.x ||
				b.x + b.width <= a.x ||
				a.y + a.height <= b.y ||
				b.y + b.height <= a.y;
			expect(isApart).toBe(true);
		}
	}
}

/** Nothing sticks out of its frame. */
async function expectWhole(target: Locator) {
	const over = await target.evaluate((element) => {
		const { right } = element.getBoundingClientRect();
		const parts = [...element.querySelectorAll("button, span, p, h2, img")];
		return parts
			.filter((part) => !part.closest(".az-tooltip"))
			.filter((part) => part.getBoundingClientRect().right > right + 1)
			.map((part) => part.textContent);
	});
	expect(over).toEqual([]);
}

/** In both sizes of the window everything has its place. */
async function expectRoom(page: Page, name: string, panels: Locator[]) {
	for (const size of SIZES) {
		await page.setViewportSize(size);
		await expectApart(page, [
			...panels,
			page.getByRole("button", { name: /^Karte/ }),
			page.getByRole("button", { name: /^Burg/ }),
		]);
		for (const panel of panels) await expectWhole(panel);
		await page.screenshot({
			path: test.info().outputPath(`${name}-${size.width}.png`),
		});
	}
	await page.setViewportSize({ width: 1280, height: 720 });
}

const aiming = (page: Page) =>
	page.getByRole("region", { name: "Feldlager, Vorschau" });
const tents = (page: Page) =>
	page.getByRole("region", { name: "Feldlager", exact: true });
const news = (page: Page) => page.locator(".azs-dnews");

for (const way of ["mouse", "keys"] as const) {
	test(`a squad pitches a camp and recovers there, by ${way}`, async ({
		page,
	}) => {
		test.setTimeout(180_000);
		await begin(page, meadow);
		await chooseSquad(page, meadow);
		const order = page.locator("[data-camp]");
		await expect(order).toHaveAccessibleName(
			/^Lager aufschlagen, 40 Holz, 20 s$/,
		);
		const strength = page.getByRole("region", { name: "Mannstärke" });
		await expectRoom(page, `order-${way}`, [strength, squadPanel(page)]);

		await use(page, way, order);
		await expect(aiming(page)).toContainText("Freier Grund, genug Abstand.");
		await expectRoom(page, `aim-${way}`, [aiming(page), squadPanel(page)]);
		await page.keyboard.press("Escape");
		await expect(aiming(page)).toBeHidden();
		await expect(squadPanel(page)).toBeVisible();

		await use(page, way, order);
		await expect(aiming(page)).toBeVisible();
		const at = middle(page);
		if (way === "mouse") {
			await page.mouse.move(at.x + 110, at.y - 30, { steps: 4 });
			await expect(aiming(page)).toContainText("Freier Grund");
			await page.mouse.click(at.x + 110, at.y - 30);
		} else {
			await page.keyboard.press("ArrowRight");
			await expect(aiming(page)).toContainText("Freier Grund");
			await page.keyboard.press("Enter");
		}
		await expect(aiming(page)).toBeHidden();
		await expect(order).toHaveAttribute("aria-disabled", "true");
		await expect(strength).toContainText("Davon gibt es nur eines.");
		await page.waitForTimeout(6000);
		await page.screenshot({ path: test.info().outputPath("rising.png") });
		await expect(news(page)).toContainText("Feldlager ist fertig.", {
			timeout: 60_000,
		});
		if (way === "keys") return;
		await page.mouse.click(at.x + 110, at.y - 50);
		await expect(tents(page)).toContainText("Unversehrt");
		await expect(tents(page)).toContainText("Verwundete");
		await expect(page.locator(".azs-war-notes")).toContainText(
			"Rückzug (X) führt hierher",
		);
		await expectRoom(page, "camp", [tents(page)]);
	});
}

test("the ring around a castle closes with the last squad", async ({
	page,
}) => {
	test.setTimeout(180_000);
	await begin(page, ring);
	await chooseSquad(page, ring);
	const notes = page.locator(".azs-war-notes");
	await expect(notes).toContainText("Zur Einschließung fehlt noch der Westen.");
	await expectRoom(page, "missing", [notes, squadPanel(page)]);
	const [[ownX, ownY], [x, y]] = ring.castles;
	await show(page, ring, x - 14, y);
	const at = middle(page);
	await page.mouse.click(at.x, at.y, { button: "right" });
	await expect(notes).toContainText("Die Burg ist eingeschlossen.", {
		timeout: 90_000,
	});
	await expect(news(page)).toContainText(
		/Du hast die Burg von \S+ eingeschlossen\./,
	);
	await page.screenshot({ path: test.info().outputPath("closed.png") });

	await test.step("the own castle tells what it suffers", async () => {
		await show(page, ring, ownX, ownY);
		const home = middle(page);
		await page.mouse.click(home.x, home.y - 40);
		const castle = page.getByRole("region", { name: "Marktburg" });
		await expect(castle).toContainText("Burg eingeschlossen");
		await expectRoom(page, "suffers", [castle]);
	});
});

test("a camp that is being pitched goes on after the page is loaded anew", async ({
	page,
}) => {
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
		data: meadow.save,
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
	await chooseSquad(page, meadow);
	await clickOn(page, page.locator("[data-camp]"));
	await expect(aiming(page)).toContainText("Freier Grund");
	await page.keyboard.press("Enter");
	await expect(aiming(page)).toBeHidden();
	// The words for a page that goes are fetched every two seconds.
	await page.waitForTimeout(5000);
	await goOn();
	await chooseSquad(page, meadow);
	await expect(page.getByRole("region", { name: "Mannstärke" })).toContainText(
		"Davon gibt es nur eines.",
	);
	await expect(news(page)).toContainText("Feldlager ist fertig.", {
		timeout: 60_000,
	});
});
