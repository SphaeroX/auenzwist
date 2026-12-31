/** Saves in the finished build when pages go, several are open, or something else comes first. */
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { loadEngine } from "../../src/sim/engine";
import { putInto, type Stored, storedIn } from "../support/browser-saves";

test.setTimeout(240_000);

const TEMPO = 8;
/** The first save by itself. */
const FIRST = 600;

const button = (page: Page, name: string | RegExp) =>
	page.getByRole("button", { name, exact: typeof name === "string" });
const resume = (page: Page) => button(page, /^Partie fortsetzen/);
const isPlaying = (page: Page) =>
	expect(button(page, /^Holz: /)).toBeVisible({ timeout: 120_000 });
const auto = async (page: Page) =>
	(await storedIn(page)).find(({ id }) => id === "auto");

async function playedFor(ticks: number): Promise<number[]> {
	const engine = await loadEngine(
		readFileSync("src/sim/generated/sim.wasm") as never,
	);
	const houses = { own: "quendelstein", foe: "garbenau" } as const;
	engine.create(7, 0, { size: 128, seats: 2 }, houses);
	for (let i = 0; i < ticks; i++) engine.tick();
	return [...engine.save()];
}

const record = (
	data: number[],
	tick: number,
	part: Partial<Stored> = {},
): Stored => ({
	id: "auto",
	kind: "auto",
	at: Date.now(),
	tick,
	seed: 7,
	difficulty: "easy",
	land: { size: 128, seats: 2 },
	houses: { own: "quendelstein", foe: "garbenau" },
	view: null,
	data,
	...part,
});

/** Plays until the match has a save of its own. */
async function playFirstMinute(page: Page): Promise<void> {
	await page.goto(`/?seed=7&tempo=${TEMPO}`);
	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
	await expect
		.poll(async () => (await auto(page))?.tick ?? 0, { timeout: 120_000 })
		.toBeGreaterThanOrEqual(FIRST);
}

test("a halted match lies there to the last step after the page was loaded anew", async ({
	page,
}) => {
	await playFirstMinute(page);
	await page.waitForTimeout(3000);
	await page.keyboard.press("m");
	const menu = page.getByRole("dialog", { name: "Menü" });
	await menu.getByRole("button", { name: "Speichern" }).click();
	await expect(menu.getByRole("status")).toHaveText(
		"Die Partie ist gespeichert.",
	);
	const own = (await storedIn(page)).find(({ kind }) => kind === "own");
	expect(own?.tick).toBeGreaterThan(FIRST);
	// The words for a page that goes are fetched every two seconds.
	await page.waitForTimeout(2500);
	await page.reload();
	await expect(resume(page)).toBeVisible();
	const kept = await auto(page);
	expect(kept?.tick).toBe(own?.tick);
	expect(kept?.data).toEqual(own?.data);
});

for (const [way, go] of [
	["loaded anew", (page: Page) => page.reload()],
	["left for another address", (page: Page) => page.goto("about:blank")],
	["closed", (page: Page) => page.close({ runBeforeUnload: true })],
] as const) {
	test(`a running match loses only seconds when its page is ${way}`, async ({
		page,
		context,
	}) => {
		await playFirstMinute(page);
		const before = (await auto(page))?.tick ?? 0;
		await page.waitForTimeout(6000);
		await go(page);
		const next = await context.newPage();
		await next.goto("/");
		await expect
			.poll(async () => (await auto(next))?.tick ?? 0)
			// Four of the six seconds at the very least.
			.toBeGreaterThan(before + 2 * 10 * TEMPO);
		await expect(resume(next)).toBeVisible();
	});
}

test("a hidden page that lives on has saved its match to the last step", async ({
	page,
}) => {
	await playFirstMinute(page);
	await page.waitForTimeout(3000);
	const before = (await auto(page))?.tick ?? 0;
	await page.evaluate(() => {
		Object.defineProperty(document, "hidden", { get: () => true });
		document.dispatchEvent(new Event("visibilitychange"));
	});
	await expect
		.poll(async () => (await auto(page))?.tick ?? 0)
		.toBeGreaterThan(before + 10 * TEMPO);
});

test("the next match goes on although the one before was of another version", async ({
	page,
}) => {
	const words = await playedFor(FIRST);
	const older = [...words];
	older[1] = (older[1] ?? 0) + 1;
	await page.goto("/");
	await putInto(page, record(older, FIRST));
	await page.reload();
	await resume(page).click();
	const saves = page.getByRole("dialog", { name: "Spielstände" });
	await expect(saves).toContainText("Aus einer anderen Fassung");
	await page.keyboard.press("Escape");
	await expect(resume(page)).toHaveCount(0);

	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
	await page.keyboard.press("m");
	await button(page, "Partie verlassen").click();
	await button(page, "Speichern und verlassen").click();
	await expect(resume(page)).toBeVisible();
	await resume(page).click();
	await isPlaying(page);
});

test("a start page left open goes on with what another tab has saved meanwhile", async ({
	page,
}) => {
	await page.goto("/");
	await putInto(page, record(await playedFor(FIRST), FIRST));
	await page.reload();
	await expect(resume(page)).toContainText("1:00");
	await putInto(
		page,
		record(await playedFor(1900), 1900, { at: Date.now() + 1000 }),
	);
	await resume(page).click();
	await isPlaying(page);
	await page.keyboard.press("m");
	await button(page, "Partie verlassen").click();
	await button(page, "Speichern und verlassen").click();
	await expect(resume(page)).toContainText("3:10");
	expect((await auto(page))?.tick).toBe(1900);
});

test("a match that was taken up and is decided leaves nothing to go on with", async ({
	page,
}) => {
	await page.goto("/");
	await putInto(page, record(await playedFor(FIRST), FIRST));
	await page.reload();
	await resume(page).click();
	await isPlaying(page);
	await page.keyboard.press("m");
	await button(page, "Partie aufgeben").click();
	await button(page, "Aufgeben").click();
	await expect(
		page.getByRole("dialog", { name: "Du hast aufgegeben." }),
	).toBeVisible({ timeout: 60_000 });
	await expect.poll(async () => (await storedIn(page)).length).toBe(0);
});

test("giving up while a match is played again ends its worker", async ({
	page,
}) => {
	const data = await playedFor(FIRST);
	await page.addInitScript(() => {
		const { postMessage } = Worker.prototype;
		Worker.prototype.postMessage = function (this: Worker, ...sent: unknown[]) {
			const [message] = sent as [{ type?: string }];
			// The simulation never answers, as if the match were very long.
			if (message?.type !== "prove") Reflect.apply(postMessage, this, sent);
		} as typeof postMessage;
	});
	await page.goto("/");
	await button(page, "Spielstand laden").click();
	const chooser = page.waitForEvent("filechooser");
	await button(page, "Datei laden").click();
	await (await chooser).setFiles({
		name: "partie.auenzwist",
		mimeType: "application/octet-stream",
		buffer: Buffer.from(Int32Array.from(data).buffer),
	});
	await expect(button(page, "Abbrechen")).toBeVisible();
	await expect.poll(() => page.workers().length).toBe(1);
	await button(page, "Abbrechen").click();
	await expect(button(page, /^Partie beginnen/)).toBeFocused();
	await expect.poll(() => page.workers().length).toBe(0);
});

test("a file that is chosen after a match has begun does not disturb it", async ({
	page,
}) => {
	const data = await playedFor(FIRST);
	await page.goto("/?seed=7");
	await button(page, "Spielstand laden").click();
	const chooser = page.waitForEvent("filechooser");
	await button(page, "Datei laden").click();
	const dialog = await chooser;
	await page.keyboard.press("Escape");
	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
	await dialog.setFiles({
		name: "partie.auenzwist",
		mimeType: "application/octet-stream",
		buffer: Buffer.from(Int32Array.from(data).buffer),
	});
	await page.waitForTimeout(3000);
	await expect(button(page, /^Holz: /)).toBeVisible();
	await expect(page.locator("canvas.ui-world")).toHaveCount(1);
	expect(page.workers()).toHaveLength(1);
});
