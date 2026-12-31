/** Saves in the finished build: kept, taken up again, as a file, refused, deleted, and left. */
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import type { SavedMatch } from "../../src/saves/store";
import { loadEngine } from "../../src/sim/engine";

// Without a GPU an image takes long, and the whole map is built first.
test.setTimeout(300_000);

type Stored = Omit<SavedMatch, "data"> & { data: number[] };

const button = (page: Page, name: string | RegExp) =>
	page.getByRole("button", { name, exact: typeof name === "string" });
const saves = (page: Page) => page.getByRole("dialog", { name: "Spielstände" });
const resume = (page: Page) => button(page, /^Partie fortsetzen/);
const isPlaying = (page: Page) =>
	expect(button(page, /^Holz: /)).toBeVisible({ timeout: 120_000 });

/** Everything the page complains about, for a test that expects nothing. */
function problemsOf(page: Page): string[] {
	const problems: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));
	return problems;
}

/** What lies in the browser, the newest first. */
const stored = (page: Page): Promise<Stored[]> =>
	page.evaluate(
		() =>
			new Promise((resolve, reject) => {
				const open = indexedDB.open("auenzwist", 1);
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const all = open.result
						.transaction("saves")
						.objectStore("saves")
						.getAll();
					all.onsuccess = () => {
						open.result.close();
						const list = all.result as { at: number; data: Int32Array }[];
						list.sort((a, b) => b.at - a.at);
						resolve(
							list.map((save) => ({ ...save, data: [...save.data] })) as never,
						);
					};
				};
			}),
	);

/** Puts saves into the browser as if they had been made there, and loads the page anew. */
async function fill(page: Page, list: Stored[]): Promise<void> {
	await page.goto("/?seed=7");
	await expect(button(page, /^Partie beginnen/)).toBeVisible();
	await page.evaluate(
		(list) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open("auenzwist", 1);
				open.onupgradeneeded = () =>
					open.result.createObjectStore("saves", { keyPath: "id" });
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const work = open.result.transaction("saves", "readwrite");
					for (const save of list) {
						const data = Int32Array.from(save.data);
						work.objectStore("saves").put({ ...save, data });
					}
					work.oncomplete = () => {
						open.result.close();
						resolve();
					};
				};
			}),
		list,
	);
	await page.reload();
}

/** A minute of a match, saved without a browser. */
async function played(): Promise<Int32Array> {
	const engine = await loadEngine(
		readFileSync("src/sim/generated/sim.wasm") as never,
	);
	const houses = { own: "quendelstein", foe: "garbenau" } as const;
	engine.create(7, 0, { size: 128, seats: 2 }, houses);
	for (let i = 0; i < 600; i++) engine.tick();
	return engine.save();
}

const record = (
	id: string,
	data: Int32Array,
	part: Partial<Stored> = {},
): Stored => ({
	id,
	kind: id === "auto" ? "auto" : "own",
	at: Date.now(),
	tick: 600,
	seed: 7,
	difficulty: "easy",
	land: { size: 128, seats: 2 },
	houses: { own: "quendelstein", foe: "garbenau" },
	view: null,
	data: [...data],
	...part,
});

/** One word is not what was saved. */
function spoiled(save: Int32Array): Int32Array {
	const words = save.slice();
	words[words.length - 1] = (words.at(-1) ?? 0) ^ 1;
	return words;
}

const asFile = (words: Int32Array) => ({
	name: "partie.auenzwist",
	mimeType: "application/octet-stream",
	buffer: Buffer.from(words.slice().buffer),
});

async function chooseFile(page: Page, file: ReturnType<typeof asFile>) {
	const chooser = page.waitForEvent("filechooser");
	await button(page, "Datei laden").click();
	await (await chooser).setFiles(file);
}

/** Without the trend, which the page only knows after watching for a while. */
const goods = (page: Page) =>
	page
		.getByRole("button", { name: /^(Holz|Stein|Eisen|Nahrung|Münzen): / })
		.evaluateAll((all) =>
			all.map((one) => one.getAttribute("aria-label")?.split(",")[0]),
		);

test("a match goes on after the page was loaded anew, and as a file elsewhere", async ({
	page,
}) => {
	const problems = problemsOf(page);
	await page.goto("/?seed=7&tempo=8");
	await expect(button(page, /^Partie beginnen/)).toBeVisible();
	await expect(resume(page)).toHaveCount(0);
	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
	// The save that the game makes by itself after a minute.
	await expect
		.poll(async () => (await stored(page)).map(({ id }) => id), {
			timeout: 120_000,
		})
		.toEqual(["auto"]);

	await page.keyboard.press("m");
	const menu = page.getByRole("dialog", { name: "Menü" });
	const before = await goods(page);
	await menu.getByRole("button", { name: "Partie verlassen" }).click();
	await expect(
		page.getByRole("alertdialog", { name: "Partie verlassen?" }),
	).toContainText("Du kannst sie später auf der Startseite fortsetzen.");
	await button(page, "Speichern und verlassen").click();
	await expect(resume(page)).toBeVisible();
	const [left] = await stored(page);
	expect(left).toMatchObject({ id: "auto", seed: 7 });
	expect(left?.tick).toBeGreaterThan(600);

	await page.reload();
	await resume(page).click();
	await isPlaying(page);
	// Halted, and nothing has gone on in the meantime.
	await page.waitForTimeout(1500);
	expect(await goods(page)).toEqual(before);
	await page.keyboard.press("m");
	await menu.getByRole("button", { name: "Speichern" }).click();
	await expect(menu.getByRole("status")).toHaveText(
		"Die Partie ist gespeichert.",
	);
	const [again] = await stored(page);
	expect(again).toMatchObject({
		kind: "own",
		tick: left?.tick,
		houses: left?.houses,
	});
	expect(again?.data).toEqual(left?.data);

	// As a file, into a browser that knows nothing.
	await menu.getByRole("button", { name: "Partie verlassen" }).click();
	await button(page, "Speichern und verlassen").click();
	await button(page, "Spielstand laden").click();
	const downloading = page.waitForEvent("download");
	await button(page, /^Als Datei sichern: /)
		.first()
		.click();
	const download = await downloading;
	expect(download.suggestedFilename()).toMatch(
		/^auenzwist-[a-z]+-\d+-\d\d\.auenzwist$/,
	);
	const bytes = readFileSync(await download.path());
	expect(new Int32Array(new Uint8Array(bytes).buffer)).toEqual(
		Int32Array.from(left?.data ?? []),
	);
	await page.evaluate(
		() =>
			new Promise<void>((resolve, reject) => {
				const gone = indexedDB.deleteDatabase("auenzwist");
				gone.onsuccess = () => resolve();
				gone.onerror = () => reject(gone.error);
			}),
	);
	await page.reload();
	await button(page, "Spielstand laden").click();
	await expect(saves(page)).toContainText("Noch keine Spielstände.");
	await chooseFile(page, {
		name: download.suggestedFilename(),
		mimeType: "application/octet-stream",
		buffer: bytes,
	});
	await isPlaying(page);
	expect(await goods(page)).toEqual(before);

	// It can be played on.
	await page.keyboard.press("p");
	await expect.poll(() => goods(page), { timeout: 60_000 }).not.toEqual(before);
	await page.keyboard.press("m");
	await button(page, "Partie aufgeben").click();
	await button(page, "Aufgeben").click();
	const end = page.getByRole("dialog", { name: "Du hast aufgegeben." });
	await expect(end).toContainText(
		"Aus einer Datei geladen. Der Verlauf davor fehlt.",
		{ timeout: 60_000 },
	);
	// What is decided cannot be continued.
	await end.getByRole("button", { name: "Zur Startseite" }).click();
	await expect(button(page, /^Partie beginnen/)).toBeVisible();
	await page.waitForTimeout(500);
	await expect(resume(page)).toHaveCount(0);
	expect(problems).toEqual([]);
});

test("what cannot be played is refused in words, and the page stays usable", async ({
	page,
}) => {
	const problems = problemsOf(page);
	const save = await played();
	const older = save.slice();
	older[1] = (older[1] ?? 0) + 1;
	await fill(page, [
		record("auto", older),
		record("own", spoiled(save), { at: Date.now() - 1000 }),
	]);

	await resume(page).click();
	const alert = saves(page).getByRole("alert");
	await expect(alert).toHaveText(/^Dieser Spielstand stammt aus einer anderen/);
	const rows = saves(page).getByRole("listitem");
	await expect(rows.nth(0)).toContainText("Aus einer anderen Fassung");
	await expect(
		rows.nth(0).getByRole("button", { name: /^Laden/ }),
	).toHaveAttribute("aria-disabled", "true");
	await rows
		.nth(1)
		.getByRole("button", { name: /^Laden/ })
		.click();
	await expect(alert).toHaveText(/^Dieser Spielstand ist beschädigt/);
	await expect(rows.nth(1)).toContainText("Beschädigt");

	await chooseFile(page, asFile(Int32Array.of(1, 2, 3, 4)));
	await expect(alert).toHaveText(
		"Diese Datei ist kein Spielstand von Auenzwist.",
	);
	await chooseFile(page, { ...asFile(save), buffer: Buffer.from("Hallo") });
	await expect(alert).toHaveText(
		"Diese Datei ist kein Spielstand von Auenzwist.",
	);
	await chooseFile(page, asFile(older));
	await expect(alert).toHaveText(/^Dieser Spielstand stammt aus einer anderen/);

	await page.keyboard.press("Escape");
	await expect(button(page, "Spielstand laden")).toBeFocused();
	await expect(resume(page)).toHaveCount(0);
	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
	expect(problems).toEqual([]);
});

test("the saves can be used with the keyboard alone", async ({ page }) => {
	const save = await played();
	await fill(page, [
		record("auto", save),
		record("own", save, { at: Date.now() - 1000, tick: 1200 }),
	]);
	await expect(resume(page)).toBeVisible();
	const opener = button(page, "Spielstand laden");
	for (let i = 0; i < 40; i++) {
		if (await opener.evaluate((one) => one === document.activeElement)) break;
		await page.keyboard.press("Tab");
	}
	await expect(opener).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(
		page.getByRole("heading", { name: "Spielstände" }),
	).toBeFocused();
	const who = ["1:00", "2:00"].map(
		(time) => `Quendelstein gegen Garbenau, ${time}`,
	);
	const way = who.flatMap((one) => [
		`Laden: ${one}`,
		`Als Datei sichern: ${one}`,
		`Löschen: ${one}`,
	]);
	for (const name of [...way, "Datei laden", "Fertig"]) {
		await page.keyboard.press("Tab");
		await expect(button(page, name)).toBeFocused();
	}

	await button(page, `Löschen: ${who[1]}`).focus();
	await page.keyboard.press("Enter");
	const question = page.getByRole("alertdialog", {
		name: "Spielstand löschen?",
	});
	await expect(
		question.getByRole("button", { name: "Behalten" }),
	).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(button(page, `Löschen: ${who[1]}`)).toBeFocused();
	await page.keyboard.press("Enter");
	await page.keyboard.press("Shift+Tab");
	await page.keyboard.press("Enter");
	await expect(question).toHaveCount(0);
	expect((await stored(page)).map(({ id }) => id)).toEqual(["auto"]);
	await expect(
		page.getByRole("heading", { name: "Spielstände" }),
	).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(opener).toBeFocused();
});

test("playing a match again can be given up", async ({ page }) => {
	const save = await played();
	// The simulation never answers, as if the match were very long.
	await page.addInitScript(() => {
		const { postMessage } = Worker.prototype;
		Worker.prototype.postMessage = function (this: Worker, ...sent: unknown[]) {
			const [message] = sent as [{ type?: string }];
			if (message?.type !== "prove") Reflect.apply(postMessage, this, sent);
		} as typeof postMessage;
	});
	await page.goto("/?seed=7");
	const wait = page.getByRole("dialog", {
		name: "Die Partie wird nachgerechnet.",
	});
	for (const giveUp of [
		() => page.keyboard.press("Escape"),
		() => button(page, "Abbrechen").click(),
	]) {
		await button(page, "Spielstand laden").click();
		await chooseFile(page, asFile(save));
		await expect(wait).toBeVisible();
		await expect(wait.getByRole("heading")).toBeFocused();
		await giveUp();
		await expect(button(page, /^Partie beginnen/)).toBeFocused();
	}
	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
});

test("without a storage the match can still be taken along as a file", async ({
	page,
}) => {
	await page.addInitScript(() => {
		IDBFactory.prototype.open = () => {
			throw new DOMException("forbidden", "SecurityError");
		};
	});
	const problems = problemsOf(page);
	await page.goto("/?seed=7");
	await button(page, /^Partie beginnen/).click();
	await isPlaying(page);
	await page.keyboard.press("m");
	await button(page, "Speichern").click();
	await expect(page.getByRole("dialog").getByRole("status")).toHaveText(
		"Dein Browser speichert hier nichts. Sichere die Partie als Datei.",
	);
	await button(page, "Partie verlassen").press("Enter");
	await expect(button(page, "Speichern und verlassen")).toBeFocused();
	await page.keyboard.press("Enter");
	const question = page.getByRole("alertdialog");
	await expect(question).toContainText("Ohne Datei ist sie verloren.");
	await expect(button(page, "Als Datei sichern")).toBeFocused();
	const downloading = page.waitForEvent("download");
	await page.keyboard.press("Enter");
	await downloading;
	await button(page, "Trotzdem verlassen").click();
	await expect(button(page, /^Partie beginnen/)).toBeFocused();
	expect(problems).toEqual([]);
});

for (const [width, height] of [
	[1280, 720],
	[1440, 900],
] as const) {
	test(`everything has its place at ${width} x ${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		const save = await played();
		const many = Array.from({ length: 12 }, (_, i) =>
			record(i === 0 ? "auto" : `own-${i}`, save, { at: Date.now() - i }),
		);
		await fill(page, many);
		await expect(resume(page)).toBeVisible();
		const sheet = page.getByRole("main");
		const inside = async (box: { y: number; height: number } | null) => {
			expect(box?.y).toBeGreaterThanOrEqual(0);
			expect((box?.y ?? 0) + (box?.height ?? height)).toBeLessThanOrEqual(
				height,
			);
		};
		await inside(await sheet.boundingBox());
		await button(page, "Spielstand laden").click();
		await inside(await saves(page).boundingBox());
		// The list scrolls, and the buttons below it stay in sight.
		await expect(button(page, "Datei laden")).toBeInViewport({ ratio: 1 });
		await button(page, /^Löschen: /)
			.last()
			.focus();
		await expect(button(page, /^Löschen: /).last()).toBeInViewport();
	});
}
