/** Toll, hired men, carts and the day of the market in a running match, by real clicks and by keys. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import { putInto } from "../support/browser-saves";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import {
	type CommerceScene,
	commerceScenesNatively,
} from "../support/native-research";
import { lookAt, middle } from "../support/native-walls-play";

const SIZES = [
	{ width: 1280, height: 720 },
	{ width: 1440, height: 900 },
];
let tolls: CommerceScene;
let carts: CommerceScene;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	const [first, second] = commerceScenesNatively();
	if (!first || !second) throw new Error("no scenes");
	[tolls, carts] = [first, second];
});

async function begin(page: Page, { save }: CommerceScene) {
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

/** Brings a building into the middle by a click on the map and chooses it with another one. */
async function choose(
	page: Page,
	scene: CommerceScene,
	[x, y]: [number, number],
	shown: Locator,
) {
	await lookAt(page, { ...scene, x, y }, x, y);
	const at = middle(page);
	await page.mouse.click(at.x, at.y - 25);
	await expect(shown).toBeVisible();
	// A panel lets a second click through while it opens.
	await page.waitForTimeout(400);
}

async function amountOf(page: Page, name: string): Promise<number> {
	const good = page.getByRole("button", { name: new RegExp(`^${name}: `) });
	const label = await good.getAttribute("aria-label");
	return Number(/: ([\d.]+)/.exec(label ?? "")?.[1]?.replace(".", ""));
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

for (const way of ["mouse", "keys"] as const) {
	test(`the market sends carts and calls its day, by ${way}`, async ({
		page,
	}) => {
		test.setTimeout(180_000);
		await begin(page, carts);
		const window = page.locator("section.ui-market");
		await choose(page, carts, carts.market, window);
		const panel = page.getByRole("region", { name: "Markt", exact: true });
		await expect(panel.last()).not.toContainText("Karren");
		await page.keyboard.press("Escape");
		await expect(window).toBeHidden();
		const tafel = page.locator("section.azs-game-tafel.ui-work");
		await expect(tafel).toContainText("Karren: keine");
		await expectRoom(page, `market-${way}`, [tafel]);

		const wood = tafel.getByRole("button", { name: "Holz", exact: true });
		await use(page, way, wood);
		await expect(wood).toHaveAttribute("aria-pressed", "true");
		await expect(tafel).toContainText(/20 Holz ?fährt in 0:1\d/);
		await expect(tafel).toContainText("+16 Münzen");
		const more = tafel.getByRole("button", { name: "10 mehr behalten" });
		await use(page, way, more);
		await expect(tafel.locator(".ui-pick-stock .value")).toHaveText("10");
		await expectRoom(page, `cart-${way}`, [tafel]);

		const coins = await amountOf(page, "Münzen");
		const day = tafel.locator("[data-market-day]");
		await expect(day).toHaveAccessibleName(
			"Markttag ausrufen, 40 Münzen, 20 Nahrung, 60 s",
		);
		await use(page, way, day);
		await expect(day).toHaveText("Markttag läuft");
		await expect(day).toHaveAttribute("aria-disabled", "true");
		await expect
			.poll(() => amountOf(page, "Münzen"))
			.toBeLessThanOrEqual(coins - 30);
		await expect(tafel).toContainText(/Noch \d\d Sekunden/);

		await test.step("the cart leaves, the market wears its cloths", async () => {
			await expect(tafel).toContainText("Karren unterwegs", {
				timeout: 40_000,
			});
			await page.screenshot({ path: test.info().outputPath("festive.png") });
		});
		await test.step("the window shows the better price", async () => {
			await use(
				page,
				way,
				tafel.getByRole("button", { name: "Handeln", exact: true }),
			);
			await expect(window).toContainText("Markttag: Verkaufen bringt mehr");
			for (const size of SIZES) {
				await page.setViewportSize(size);
				await expectApart(page, [
					window,
					page.getByRole("region", { name: "Markt", exact: true }).last(),
				]);
				await expectWhole(window);
			}
			await page.screenshot({ path: test.info().outputPath("window.png") });
		});
	});

	test(`the barracks hire men, by ${way}`, async ({ page }) => {
		test.setTimeout(180_000);
		await begin(page, tolls);
		const train = page.locator("section.azs-war-train");
		await choose(page, tolls, tolls.barracks, train);
		await expect(train).toContainText("Trupp aufstellen");
		const people = train.getByRole("button", { name: "Aus deinem Volk" });
		await expect(people).toHaveAttribute("aria-pressed", "true");
		const below = page.getByRole("region", { name: "Waffenhaus" });
		await expectRoom(page, `people-${way}`, [train, below]);
		const sold = train.getByRole("button", { name: "Für Sold anwerben" });
		await use(page, way, sold);
		await expect(sold).toHaveAttribute("aria-pressed", "true");
		await expect(train).toContainText("Söldner");
		await expect(train).not.toContainText("Ritter zu Fuß");
		await expectRoom(page, `hire-${way}`, [train, below]);

		const coins = await amountOf(page, "Münzen");
		const spears = train.locator('[data-hire="spearman"]');
		const bows = train.locator('[data-hire="archer"]');
		await use(page, way, spears);
		await expect(spears).toHaveAttribute("aria-disabled", "true");
		await expect(bows).toHaveAccessibleName(/Noch \d+ Sekunden/);
		await expect
			.poll(() => amountOf(page, "Münzen"))
			.toBeLessThanOrEqual(coins - 110);
		// A blocked button answers as well.
		await use(page, way, bows);
		await expect(page.locator(".azs-dnews")).toContainText(/Noch \d+ Sekunden/);
		await page.screenshot({ path: test.info().outputPath("hired.png") });
		await expect(bows).not.toHaveAttribute("aria-disabled", "true", {
			timeout: 60_000,
		});
	});
}

test("the landing takes toll from merchants who pass", async ({ page }) => {
	test.setTimeout(240_000);
	await begin(page, tolls);
	const landing = page.getByRole("region", { name: "Anlegestelle" });
	await choose(page, tolls, tolls.landing, landing);
	await expect(landing).toContainText("Zoll: 8 Münzen");
	await expect(landing).toContainText("je Kaufmann");
	await expectRoom(page, "toll", [landing]);
	// The toll of a merchant comes at once, taxes only coin by coin.
	let before = await amountOf(page, "Münzen");
	await expect
		.poll(
			async () => {
				const now = await amountOf(page, "Münzen");
				const jump = now - before;
				before = now;
				return jump;
			},
			{ timeout: 150_000, intervals: [200] },
		)
		.toBeGreaterThanOrEqual(8);
	await page.screenshot({ path: test.info().outputPath("merchant.png") });
});

test("a day of the market and a laden cart go on after the page is loaded anew", async ({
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
		houses: { own: "garbenau", foe: "binsenfurt" },
		research: true,
		view: null,
		data: carts.save,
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
	const window = page.locator("section.ui-market");
	await choose(page, carts, carts.market, window);
	await page.keyboard.press("Escape");
	const tafel = page.locator("section.azs-game-tafel.ui-work");
	await clickOn(
		page,
		tafel.getByRole("button", { name: "Stein", exact: true }),
	);
	await expect(tafel).toContainText("Karren unterwegs", { timeout: 40_000 });
	await clickOn(page, tafel.locator("[data-market-day]"));
	await expect(tafel).toContainText("Markttag läuft");
	// The words for a page that goes are fetched every two seconds.
	await page.waitForTimeout(2500);
	await goOn();
	await choose(page, carts, carts.market, window);
	await page.keyboard.press("Escape");
	await expect(tafel).toContainText("Karren: Stein");
	await expect(tafel).toContainText("Karren unterwegs");
	await expect(tafel).toContainText(/Noch \d+ Sekunden/);
	await expect(page.locator(".azs-dnews")).toContainText(
		"Der Markttag ist vorbei.",
		{ timeout: 90_000 },
	);
	await expect(tafel).toContainText(/Noch 7:\d\d Minuten/);
});
