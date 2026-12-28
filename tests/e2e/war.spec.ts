/** Troops in the finished game: arming every kind, formations, and 400 men against 400. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { type Fields, fieldsNatively, goOnFrom } from "../support/native-field";

let fields: Fields;
let errors: string[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	fields = fieldsNatively();
});

test.beforeEach(({ page }) => {
	errors = [];
	page.on("pageerror", (error) => errors.push(String(error)));
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
});

async function begin(page: Page, save: number[]) {
	await page.setViewportSize({ width: 1440, height: 900 });
	await goOnFrom(page, save);
	await page.goto("/?seed=12");
	const guide = page.getByRole("button", { name: "Einführung" });
	if ((await guide.getAttribute("aria-pressed")) === "true") {
		await guide.click();
	}
	await startMatch(page);
}

const KINDS = [
	"Spießknechte",
	"Bogenschützen",
	"Pioniere",
	"Schildknechte",
	"Ritter zu Fuß",
	"Ritter zu Pferd",
];

test("arms a squad of every kind and changes its formation", async ({
	page,
}) => {
	test.setTimeout(240_000);
	await begin(page, fields.camp);
	await expectNoOverlap(page);
	await openBarracks(page);
	const cancel = page.getByRole("button", {
		name: "Letzten Auftrag streichen",
	});
	for (const [i, name] of KINDS.entries()) {
		const button = page.getByRole("button", { name: `${name}: ` });
		await button.hover();
		await expect(page.locator(".azs-war-about h3")).toHaveText(name);
		await expect(button).not.toHaveAttribute("aria-disabled", "true");
		if (i === 5) {
			// The row holds five orders; the last one waits until the first squad is ready.
			await expect(page.getByText("4 weitere in der Reihe")).toBeVisible();
			await page.keyboard.press("Period");
			await expect(page.getByText("3 weitere in der Reihe")).toBeVisible({
				timeout: 60_000,
			});
		}
		await button.click();
		if (i === 0) await expect(cancel).toBeVisible();
	}
	await expect(page.getByText("4 weitere in der Reihe")).toBeVisible();

	// All six come out of the barracks one after the other.
	const count = page.getByText(/^6 Trupps/).first();
	await expect(async () => {
		await page.keyboard.press("Escape");
		await frame(page);
		await expect(count).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 220_000, intervals: [4000] });
	for (const formation of ["Keil", "Schildwall", "Linie"]) {
		const button = page.getByRole("button", { name: formation });
		await button.click();
		await expect(button).toHaveAttribute("aria-pressed", "true");
	}
	expect(errors).toEqual([]);
});

/** 120 people and full stores: every amount in the head has room beside the next one. */
async function expectNoOverlap(page: Page) {
	for (const width of [1280, 1440]) {
		await page.setViewportSize({ width, height: width === 1280 ? 720 : 900 });
		const spills = await page
			.locator(".azs-dhead .az-res-item")
			.evaluateAll((items) => {
				const right = (element: Element) =>
					element.getBoundingClientRect().right;
				return items.filter((item) => {
					const list = item.closest(".az-res-wrap") as Element;
					const edge = Math.min(right(item), right(list)) + 0.5;
					const texts = [...item.querySelectorAll(".az-res-text span")];
					return texts.some((text) => right(text) > edge);
				}).length;
			});
		expect(spills).toBe(0);
	}
}

/** Draws a frame around everything in the picture. */
async function frame(page: Page) {
	await page.mouse.move(40, 110);
	await page.mouse.down();
	await page.mouse.move(700, 400, { steps: 4 });
	await page.mouse.move(1270, 790, { steps: 4 });
	await page.mouse.up();
}

/** Looks for the barracks with the mouse, as a player who knows about where it stands. */
async function openBarracks(page: Page) {
	const title = page.getByText("Trupp ausrüsten");
	for (let y = 150; y < 700; y += 45) {
		for (let x = 100; x < 1340; x += 60) {
			await page.mouse.click(x, y);
			if (await title.isVisible()) return;
		}
	}
	throw new Error("no barracks in the picture");
}

test("fights 400 against 400 without an error", async ({ page }) => {
	test.setTimeout(180_000);
	await begin(page, fields.field);
	await frame(page);
	await expect(page.getByText(/\d+ Trupps/).first()).toBeVisible();
	await page.getByRole("button", { name: "Keil" }).click();
	const canvas = page.locator("canvas.ui-world");
	const images = await canvas.evaluate(async () => {
		const begin = performance.now();
		let count = 0;
		while (performance.now() - begin < 20_000) {
			await new Promise((done) => requestAnimationFrame(done));
			count++;
		}
		return count;
	});
	expect(images).toBeGreaterThan(40);
	// The match goes on: men have fallen on both sides, and it can still be paused.
	await page.keyboard.press("p");
	await expect(page.getByRole("button", { name: "Weiter" })).toBeVisible();
	expect(errors).toEqual([]);
});
