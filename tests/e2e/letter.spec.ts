/** The letter of the feud in the finished build: it comes, is answered or put off, and the peace ends. */
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { decodeFeudLetter } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import type { Houses } from "../../src/sim/protocol";
import { goOnFrom } from "../support/native-field";

const houses: Houses = { own: "garbenau", foe: "sturmhut" };
/** Steps between the loaded match and the letter. */
const BEFORE = 20;

/** Steps of peace that are left in the other one: on its last day. */
const LEFT = 200;

/** Matches shortly before the first letter, and shortly before the end of its peace. */
async function prepare(): Promise<{ early: number[]; late: number[] }> {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const begin = () => engine.create(48213, 0, { size: 128, seats: 2 }, houses);
	begin();
	let steps = 0;
	while (!decodeFeudLetter(engine.letter())) {
		if (++steps > 20_000) throw new Error("no letter");
		engine.tick();
	}
	const { arrivedTick = 0, endTick } = decodeFeudLetter(engine.letter()) ?? {};
	if (!endTick) throw new Error("no grace");
	for (let i = arrivedTick; i < endTick - LEFT; i++) engine.tick();
	const late = [...engine.save()];
	begin();
	for (let i = 0; i < steps - BEFORE; i++) engine.tick();
	return { early: [...engine.save()], late };
}

let saves: { early: number[]; late: number[] };
test.beforeAll(async () => {
	saves = await prepare();
});

const letter = (page: Page) =>
	page.getByRole("region", { name: "Fehdebrief vom Haus Sturmhut" });
const answer = (page: Page, name: string) =>
	letter(page).getByRole("button", { name, exact: true });
const tab = (page: Page, name: RegExp) => page.getByRole("button", { name });
const focused = (page: Page) =>
	page.evaluate(() => {
		const element = document.activeElement;
		return element?.getAttribute("aria-label") ?? element?.textContent ?? "";
	});

async function goOn(page: Page, save: number[]): Promise<string[]> {
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	await goOnFrom(page, save);
	await page.goto("/");
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	return problems;
}

/** Goes on until the letter is there. */
async function receive(page: Page): Promise<string[]> {
	const problems = await goOn(page, saves.early);
	await expect(letter(page)).toBeVisible({ timeout: 120_000 });
	return problems;
}

test("the letter is ceded to with the mouse", async ({ page }) => {
	test.setTimeout(300_000);
	const problems = await receive(page);
	await page.getByRole("button", { name: "Pause", exact: true }).click();
	await expect(letter(page)).toContainText("fordert die Weiden am Fluss");
	await expect(letter(page)).toContainText(/In (drei|zwei) Tagen endet/);
	await expect(answer(page, "Weiden abtreten")).toHaveAccessibleDescription(
		/40 Münzen.*keine Nahrung mehr/,
	);

	await answer(page, "Später antworten").click();
	await expect(letter(page)).toBeHidden();
	await tab(page, /^Fehdebrief: noch/).click();
	await answer(page, "Weiden abtreten").click();
	await expect(letter(page)).toBeHidden();
	// Halted or not, the answer counts at once.
	await tab(page, /^Friede noch/).click();
	await expect(letter(page)).toContainText("Du hast die Weiden abgetreten.");
	await expect(answer(page, "Fehde annehmen")).toHaveCount(0);
	await answer(page, "Brief schließen").click();
	await expect(letter(page)).toBeHidden();
	expect(problems).toEqual([]);
});

test("the letter is accepted with the keyboard", async ({ page }) => {
	test.setTimeout(300_000);
	const problems = await receive(page);
	// It has come by itself and has not taken the keys away from the world.
	expect(await focused(page)).not.toContain("Fehdebrief");
	await page.keyboard.press("p");
	await page.keyboard.press("Escape");
	await expect(letter(page)).toBeHidden();

	await page.keyboard.press("l");
	await expect(letter(page)).toBeVisible();
	await expect(letter(page).getByRole("heading")).toBeFocused();
	for (const name of [
		"Später antworten",
		"Fehde annehmen",
		"Weiden abtreten",
	]) {
		await page.keyboard.press("Tab");
		await expect(answer(page, name)).toBeFocused();
	}
	await page.keyboard.press("l");
	await expect(letter(page)).toBeHidden();

	// Opened from the tab, the focus goes back there.
	const open = tab(page, /^Fehdebrief: noch/);
	await open.focus();
	await page.keyboard.press("Enter");
	await expect(letter(page).getByRole("heading")).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(open).toBeFocused();

	await page.keyboard.press("Enter");
	await expect(letter(page).getByRole("heading")).toBeFocused();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	await page.keyboard.press("Enter");
	await expect(letter(page)).toBeHidden();
	await expect(tab(page, /^Friede noch/)).toBeVisible();
	expect(problems).toEqual([]);
});

test("a loaded letter waits as a tab, and the peace ends without an answer", async ({
	page,
}) => {
	test.setTimeout(420_000);
	const problems = await goOn(page, saves.late);
	const waiting = tab(page, /^Fehdebrief: noch \d:\d\d/);
	await expect(waiting).toBeVisible({ timeout: 120_000 });
	await expect(letter(page)).toBeHidden();
	await page.keyboard.press("p");
	await waiting.click();
	await expect(letter(page)).toContainText(/In \d:\d\d endet der Friede\./);
	await page.keyboard.press("p");
	await expect(letter(page)).toBeHidden({ timeout: 240_000 });
	await expect(waiting).toHaveCount(0);
	await expect(
		page.getByText("Der Friede ist vorbei. Nun gilt die Fehde mit Sturmhut."),
	).toBeVisible();
	expect(problems).toEqual([]);
});

for (const [width, height] of [
	[1280, 720],
	[1920, 1080],
	[700, 900],
] as const) {
	test(`the letter fits at ${width} x ${height}`, async ({ page }) => {
		test.setTimeout(300_000);
		await page.setViewportSize({ width, height });
		await receive(page);
		await page.keyboard.press("p");
		for (const name of [
			"Später antworten",
			"Fehde annehmen",
			"Weiden abtreten",
		]) {
			await expect(answer(page, name)).toBeInViewport({ ratio: 1 });
		}
		await expect(letter(page).getByText("40 Münzen")).toBeInViewport({
			ratio: 1,
		});
		await page.screenshot({
			path: test.info().outputPath(`letter-${width}x${height}.png`),
		});
	});
}
