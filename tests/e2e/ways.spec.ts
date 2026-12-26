/**
 * Builds a settlement in the finished build with everything that brings goods home: store,
 * woodcutter, quarry, iron mine and a way. Then tears the way down again.
 */
import { expect, type Locator, type Page, test } from "@playwright/test";

const TEMPO = 16;
/** Places on the ground, clear of header, guide and build bar. */
const SPOTS = Array.from({ length: 72 }, (_, i) => ({
	x: 70 + (i % 12) * 76,
	y: 120 + Math.floor(i / 12) * 64,
}));

const good = (page: Page, name: string): Locator =>
	page.getByRole("button", { name: new RegExp(`^${name}: `) });

async function amount(page: Page, name: string): Promise<number> {
	const label = await good(page, name).getAttribute("aria-label");
	return Number(/: ([\d.]+)/.exec(label ?? "")?.[1]?.replace(".", ""));
}

const tileOf = (page: Page, name: string) =>
	page.getByRole("button", { name: new RegExp(`^${name}, `) });

async function openBar(page: Page, name: string) {
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await page.keyboard.press("b");
	const tile = tileOf(page, name);
	await expect(tile).not.toHaveAttribute("aria-disabled", "true", {
		timeout: 90_000,
	});
	// Paused while looking for a place, so slow graphics do not cost game time.
	await page.keyboard.press("p");
	await tile.click();
}

async function build(page: Page, name: string) {
	await openBar(page, name);
	const band = page.getByRole("group", { name: `${name} platzieren` });
	const answer = band.getByRole("status");
	// From the castle southwards, view by view: how far the camera goes depends on the machine.
	await page.keyboard.press("c");
	for (let view = 0; view < 6; view++) {
		await page.waitForTimeout(800);
		for (const { x, y } of SPOTS) {
			await page.mouse.move(x, y);
			await expect(answer).not.toHaveText(/Zeig mit der Maus/);
			if ((await answer.textContent()) !== "Guter Platz.") continue;
			await page.mouse.click(x, y);
			const isBuilt = await band
				.waitFor({ state: "detached", timeout: 1000 })
				.then(() => true)
				.catch(() => false);
			if (!isBuilt) continue;
			await page.keyboard.press("p");
			return;
		}
		await page.keyboard.press("s", { delay: 300 });
	}
	throw new Error(`no place for ${name}`);
}

test("a settlement with a way brings goods home", async ({ page }) => {
	test.setTimeout(480_000);
	const problems: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));
	await page.goto(`/?seed=7&tempo=${TEMPO}`);
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(good(page, "Holz")).toBeVisible({ timeout: 60_000 });

	const band = page.getByRole("group", { name: "Weg platzieren" });
	const confirm = band.getByRole("button", { name: /^Weg bauen/ });
	await test.step("a way is laid with keys, piece by piece", async () => {
		await openBar(page, "Weg");
		// The first piece looks for free ground; by then the last numbers are in.
		await expect(band.getByText("20 m, 5 Holz")).toBeVisible();
		const before = await amount(page, "Holz");
		await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
		await page.keyboard.press("ArrowLeft");
		await expect(band.getByText("16 m, 4 Holz")).toBeVisible();
		await page.keyboard.press("Enter");
		await expect(page.getByText(/^Der Weg ist im Bau\./)).toBeVisible();
		expect(await amount(page, "Holz")).toBe(before - 4);
		await page.keyboard.press("Escape");
		await expect(tileOf(page, "Weg")).toBeFocused();
		await page.keyboard.press("p");
	});

	// Farther away there is stone and ore in the picture.
	await page.keyboard.press("Escape");
	await page.keyboard.press("c");
	await page.mouse.move(640, 300);
	await page.mouse.wheel(0, 600);

	await test.step("all buildings find their place", async () => {
		await build(page, "Holzfäller");
		await build(page, "Steinbruch");
		await build(page, "Eisengrube");
		await build(page, "Lagerhaus");
	});

	await test.step("wood, stone and iron come in", async () => {
		await page.keyboard.press("Escape");
		for (const name of ["Holz", "Stein", "Eisen"]) {
			const before = await amount(page, name);
			await expect
				.poll(() => amount(page, name), { timeout: 90_000 })
				.toBeGreaterThan(before);
		}
	});

	expect(problems).toEqual([]);
});

test("a way is chosen in the world and torn down", async ({ page }) => {
	test.setTimeout(180_000);
	await page.goto(`/?seed=7&tempo=${TEMPO}`);
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(good(page, "Holz")).toBeVisible({ timeout: 60_000 });
	await openBar(page, "Weg");
	const band = page.getByRole("group", { name: "Weg platzieren" });
	const confirm = band.getByRole("button", { name: /^Weg bauen/ });
	await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
	// Both ends with the mouse: first the right one, then the left one.
	await expect(async () => {
		await page.mouse.click(420, 330);
		await band.getByRole("button", { name: /^Ende wechseln/ }).click();
		await page.mouse.click(250, 330);
		await band.getByRole("button", { name: /^Ende wechseln/ }).click();
		await expect(confirm).not.toHaveAttribute("aria-disabled", "true");
	}).toPass({ timeout: 30_000 });
	const text = await band.getByText(/^\d+ m, \d+ Holz$/).textContent();
	const meters = Number(/^\d+/.exec(text ?? "")?.[0]);
	expect(meters).toBeGreaterThan(16);
	await confirm.click();
	await expect(page.getByText(/^Der Weg ist im Bau\./)).toBeVisible();
	await band.getByRole("button", { name: /^Fertig/ }).click();
	await page.keyboard.press("Escape");
	await page.keyboard.press("p");

	const panel = page.getByRole("region", { name: "Weg", exact: true });
	// The camera may still have been on its way, so the way lies a little higher or lower.
	let y = 0;
	await expect(async () => {
		for (y = 150; y < 450; y += 12) {
			await page.keyboard.press("Escape");
			await expect(panel).toBeHidden();
			await page.mouse.click(335, y);
			await page.waitForTimeout(150);
			if (await panel.isVisible()) return;
		}
		throw new Error("no way found");
	}).toPass({ timeout: 90_000 });
	await expect(panel).toContainText(`${meters} m lang`);
	await page.keyboard.press("Delete");
	const question = page.getByRole("dialog", { name: "Weg abreißen?" });
	await expect(
		question.getByRole("button", { name: /^Weg behalten/ }),
	).toBeFocused();
	await question.getByRole("button", { name: "Weg abreißen" }).click();
	await expect(panel).toBeHidden();
	await page.mouse.click(335, y);
	await expect(panel).toBeHidden();
});
