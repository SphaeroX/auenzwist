/** Market order, staple and exchange in a running match, by real clicks on the picture and by keys. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import {
	researchSavesNatively,
	type TradeMatch,
	tradeMatchesNatively,
} from "../support/native-research";
import { lookAt, middle } from "../support/native-walls-play";

const SIZES = [
	{ width: 1280, height: 720 },
	{ width: 1440, height: 900 },
];
let trade: TradeMatch;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	const [match] = tradeMatchesNatively();
	if (!match) throw new Error("no match");
	trade = match;
});

async function begin(page: Page, save = trade.half) {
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

/** Brings a building into the middle by a click on the map and chooses it with another one. */
async function choose(page: Page, [x, y]: [number, number], shown: Locator) {
	const { half: save, size } = trade;
	await lookAt(page, { save, x, y, size }, x, y);
	const at = middle(page);
	// The roof of a neighbour can reach into the middle.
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

async function boxOf(target: Locator) {
	const box = await target.boundingBox();
	if (!box) throw new Error("not in sight");
	return box;
}

/** Inside the picture and beside each other. */
async function expectApart(page: Page, parts: Locator[]) {
	const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
	const boxes = await Promise.all(parts.map(boxOf));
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
		return parts.filter(
			(part) => part.getBoundingClientRect().right > right + 1,
		).length;
	});
	expect(over).toBe(0);
}

test("the market trades by itself what was noted", async ({ page }) => {
	test.setTimeout(180_000);
	await begin(page);
	const market = page.locator("section.ui-market");
	await choose(page, trade.market, market);
	const order = (name: string) =>
		market.getByRole("button", { name: new RegExp(`^${name} vormerken`) });
	const board = (name: string) =>
		page.getByRole("group", { name: `${name} vormerken` });
	for (const size of SIZES) {
		await page.setViewportSize(size);
		await clickOn(page, order("Eisen"));
		await expect(board("Eisen")).toBeVisible();
		await expect(
			board("Eisen").getByRole("button", { name: "Aus" }),
		).toBeFocused();
		await expectApart(page, [
			market,
			board("Eisen"),
			page.getByRole("button", { name: /^Karte/ }),
			page.locator(".azs-dhead"),
		]);
		await expectWhole(market);
		await expectWhole(board("Eisen"));
		await page.keyboard.press("Escape");
		await expect(board("Eisen")).toBeHidden();
		await expect(order("Eisen")).toBeFocused();
	}

	await clickOn(page, order("Holz"));
	const wood = board("Holz");
	await clickOn(page, wood.getByRole("button", { name: "Aus" }));
	await expect(order("Holz")).toHaveText("Aus");
	await clickOn(page, wood.getByRole("button", { name: "Verkaufen" }));
	await expect(order("Holz")).toHaveText(/^Verkaufenab \d+, über \d+$/);
	const before = await amountOf(page, "Holz");
	// The match has sold much wood already: the price is far below the one at rest.
	const lower = wood.getByRole("button", { name: "Niedrigerer Preis" });
	for (let i = 0; i < 3; i++) await clickOn(page, lower);
	await expect(order("Holz")).toHaveText(/^Verkaufenab 3, /);
	const less = wood.getByRole("button", { name: "10 weniger behalten" });
	for (let i = 0; i < 4; i++) {
		const now = await order("Holz").textContent();
		await clickOn(page, less);
		await expect(order("Holz")).not.toHaveText(now ?? "");
	}
	await page.screenshot({ path: test.info().outputPath("preset.png") });
	// The window stays open while the match goes on.
	await expect
		.poll(() => amountOf(page, "Holz"), { timeout: 30_000 })
		.toBeLessThan(before - 5);

	await page.keyboard.press("Escape");
	await expect(order("Holz")).toBeFocused();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	await expect(order("Stein")).toBeFocused();
	await page.keyboard.press("Enter");
	const stone = board("Stein");
	await expect(stone).toBeVisible();
	await stone.getByRole("button", { name: "Kaufen", exact: true }).focus();
	await page.keyboard.press("Enter");
	await expect(order("Stein")).toHaveText(/^Kaufenbis \d+, unter \d+$/);
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await expect(market).toBeHidden();
});

test("a landing takes two wares, and coins stand for missing stone", async ({
	page,
}) => {
	test.setTimeout(180_000);
	await begin(page);
	const landing = page.getByRole("region", { name: "Anlegestelle" });
	await choose(page, trade.landing, landing);
	const ware = (name: string) =>
		landing.getByRole("button", { name, exact: true });

	await test.step("two wares", async () => {
		await expect(landing).toContainText("Im Stapel: ");
		// The recorded match has stone loaded already. Without it there is room for iron.
		await expect(ware("Stein")).toHaveAttribute("aria-pressed", "true");
		await clickOn(page, ware("Stein"));
		await expect(ware("Stein")).toHaveAttribute("aria-pressed", "false");
		await clickOn(page, ware("Eisen"));
		await expect(ware("Eisen")).toHaveAttribute("aria-pressed", "true");
		await expect(landing).toContainText("Eisen bleibt");
		await clickOn(page, ware("Eisen"));
		await expect(ware("Eisen")).toHaveAttribute("aria-pressed", "false");
		await ware("Stein").focus();
		await page.keyboard.press("Enter");
		await expect(ware("Stein")).toHaveAttribute("aria-pressed", "true");
		const more = landing.getByRole("button", { name: "10 mehr behalten" });
		await expect(more).toHaveCount(2);
		const rests = landing.locator(".ui-pick-stock .value");
		const before = Number(await rests.last().textContent());
		await clickOn(page, more.last());
		await expect(rests.last()).toHaveText(String(before + 10));
		for (const size of SIZES) {
			await page.setViewportSize(size);
			await expectApart(page, [
				landing,
				page.getByRole("button", { name: /^Karte/ }),
				page.getByRole("button", { name: /^Burg/ }),
			]);
			await expectWhole(landing);
			await page.screenshot({
				path: test.info().outputPath(`staple-${size.width}.png`),
			});
		}
		// Its carriers would empty the store before the wall is paid.
		await clickOn(page, ware("Stein"));
		await expect(ware("Stein")).toHaveAttribute("aria-pressed", "false");
	});

	await test.step("the exchange", async () => {
		await page.keyboard.press("Escape");
		await page.keyboard.press("b");
		const swap = page.getByRole("button", {
			name: "Fehlendes mit Münzen bezahlen",
		});
		for (const size of SIZES) {
			await page.setViewportSize(size);
			await expectApart(page, [
				swap,
				page.getByRole("button", { name: "Bauen schließen" }),
				page.getByRole("button", { name: "Verteidigung" }),
			]);
		}
		const isOn = await swap.getAttribute("aria-pressed");
		const other = isOn === "true" ? "false" : "true";
		await clickOn(page, swap);
		await expect(swap).toHaveAttribute("aria-pressed", other);
		await swap.focus();
		await page.keyboard.press("Enter");
		await expect(swap).toHaveAttribute("aria-pressed", isOn ?? "");
		if (isOn === "false") await clickOn(page, swap);
		await expect(swap).toHaveAttribute("aria-pressed", "true");
		await clickOn(page, page.getByRole("button", { name: "Verteidigung" }));
		// The tiles of the other categories are gone, so the wall is where it stays.
		await expect(page.getByRole("button", { name: /^Weg, / })).toBeHidden();
		await clickOn(page, page.getByRole("button", { name: /^Mauer, / }));
		const place = page.getByRole("group", { name: "Mauer platzieren" });
		// A longer wall than the store can pay.
		await page.mouse.click(250, 520);
		await place.getByRole("button", { name: /^Ende wechseln/ }).click();
		await page.mouse.click(720, 520);
		await expect(place).toContainText(/dazu \d+ Münzen für \d+ Stein/);
		await page.screenshot({ path: test.info().outputPath("exchange.png") });
		await expectWhole(place);
	});
});

test("the start page lets the player study all four", async ({ page }) => {
	test.setTimeout(180_000);
	await begin(page, researchSavesNatively().town);
	await page.keyboard.press("n");
	for (const name of [
		"Marktordnung",
		"Stapelplatz",
		"Zollrecht",
		"Wechselstube",
	]) {
		const step = page.getByRole("button", {
			name: new RegExp(`^${name} ?Möglich|^${name} ?Kommt|^${name} ?Gesperrt`),
		});
		await expect(step).toBeVisible();
		await expect(step).not.toContainText("Kommt noch");
	}
});
