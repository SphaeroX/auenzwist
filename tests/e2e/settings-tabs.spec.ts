/** Tabs of the settings, volume of the music, level of the graphics, and the map to choose. */
import { expect, type Page, test } from "@playwright/test";
import { renderSize } from "../../src/world/quality";
import { startMatch } from "../support/first-building";

test.setTimeout(240_000);

const TABS = ["Tasten", "Ton", "Grafik"] as const;
const SIZES = [
	{ width: 1280, height: 720 },
	{ width: 1440, height: 900 },
];
/** Room that the start page keeps to the edge of the window. */
const MARGIN = 8;

const settings = (page: Page) =>
	page.getByRole("dialog", { name: "Einstellungen" });
const tab = (page: Page, name: string) =>
	settings(page).getByRole("tab", { name });
const open = (page: Page) =>
	page.getByRole("button", { name: "Einstellungen" }).click();
const shot = (page: Page, name: string) =>
	page.screenshot({ path: test.info().outputPath(`${name}.png`) });

/** Pixels by which something of the element cannot be seen, on the page or inside it. */
const hidden = (page: Page, selector: string) =>
	page.locator(selector).evaluate((panel) => {
		const box = panel.getBoundingClientRect();
		const inner = [panel, ...panel.querySelectorAll("*")].map((part) =>
			getComputedStyle(part).overflowY === "auto"
				? part.scrollHeight - part.clientHeight
				: 0,
		);
		return Math.max(
			-box.left,
			-box.top,
			box.right - window.innerWidth,
			box.bottom - window.innerHeight,
			...inner,
		);
	});

/** The start page only reads the head of a save. */
const putSave = (page: Page) =>
	page.evaluate(
		(head) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open("auenzwist", 1);
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const work = open.result.transaction("saves", "readwrite");
					const data = Int32Array.of(1, 2, 3);
					work.objectStore("saves").put({ ...head, at: Date.now(), data });
					work.oncomplete = () => {
						open.result.close();
						resolve();
					};
				};
			}),
		{
			id: "auto",
			kind: "auto",
			tick: 9800,
			seed: 7,
			difficulty: "easy",
			land: { size: 256, seats: 2 },
			houses: { own: "binsenfurt", foe: "sturmhut" },
			view: null,
		},
	);

for (const size of SIZES) {
	test(`the areas share one height and fit into ${size.width} x ${size.height}`, async ({
		page,
	}) => {
		await page.setViewportSize(size);
		await page.goto("/");
		await open(page);
		const heights = new Set<number>();
		for (const name of TABS) {
			await tab(page, name).click();
			await expect(settings(page).getByRole("tabpanel")).toHaveCount(1);
			await expect(
				settings(page).getByRole("tabpanel", { name }),
			).toBeVisible();
			const box = await settings(page).boundingBox();
			heights.add(Math.round(box?.height ?? 0));
			expect(await hidden(page, ".azs-match-set"), name).toBeLessThanOrEqual(0);
			await shot(page, `${name}-${size.width}`);
		}
		expect(heights.size).toBe(1);
	});

	test(`the start page with the map fits into ${size.width} x ${size.height}`, async ({
		page,
	}) => {
		await page.setViewportSize(size);
		await page.goto("/");
		const map = page.getByRole("group", { name: "Karte", exact: true });
		await expect(map.getByRole("button")).toHaveText([
			"kleine Karte",
			"große Karte",
		]);
		await map.getByRole("button", { name: "große Karte" }).click();
		expect(
			await hidden(page, ".azs-menu-start.azs-house-start"),
		).toBeLessThanOrEqual(0);
		const cut = await map
			.getByRole("button")
			.evaluateAll(
				(all) => all.filter((one) => one.scrollWidth > one.clientWidth).length,
			);
		expect(cut).toBe(0);
		await shot(page, `land-${size.width}`);

		// A match to go on with takes another row.
		await putSave(page);
		await page.reload();
		await expect(
			page.getByRole("button", { name: /^Partie fortsetzen/ }),
		).toBeVisible();
		const box = await page.locator(".azs-menu-start").boundingBox();
		const { y = 0, height = 0 } = box ?? {};
		expect(Math.min(y, size.height - y - height)).toBeGreaterThanOrEqual(
			MARGIN,
		);
		await shot(page, `resume-${size.width}`);
	});
}

test("nothing of the start page is cut off just before it scrolls", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 660 });
	await page.goto("/");
	await putSave(page);
	await page.reload();
	await expect(
		page.getByRole("button", { name: /^Partie fortsetzen/ }),
	).toBeVisible();
	const box = await page.locator(".azs-menu-start").boundingBox();
	const { y = 0, height = 0 } = box ?? {};
	expect(Math.min(y, 660 - y - height)).toBeGreaterThanOrEqual(0);
});

test("tabs, volume and level can be used with the keyboard and are kept", async ({
	page,
}) => {
	await page.goto("/");
	await open(page);
	await page.keyboard.press("Tab");
	await expect(tab(page, "Tasten")).toBeFocused();
	await page.keyboard.press("ArrowLeft");
	await expect(tab(page, "Grafik")).toBeFocused();
	await expect(tab(page, "Grafik")).toHaveAttribute("aria-selected", "true");
	await page.keyboard.press("ArrowLeft");
	await expect(tab(page, "Ton")).toBeFocused();

	const music = settings(page).getByRole("slider", {
		name: "Lautstärke der Musik",
	});
	await expect(music).toHaveValue("40");
	for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
	await expect(music).toBeFocused();
	await page.keyboard.press("ArrowRight");
	await expect(music).toHaveValue("45");
	await expect(music).toHaveAttribute("aria-valuetext", "45 Prozent");
	await expect(settings(page).getByText("45\u00a0%")).toBeVisible();

	await tab(page, "Grafik").click();
	await page.keyboard.press("Tab");
	const level = (name: RegExp) => settings(page).getByRole("radio", { name });
	await expect(level(/^Selbsttätig/)).toBeFocused();
	await page.keyboard.press("ArrowDown");
	await expect(level(/^Einfach/)).toBeFocused();
	await expect(level(/^Einfach/)).toBeChecked();
	await page.keyboard.press("Tab");
	await expect(
		settings(page).getByRole("button", { name: "Fertig" }),
	).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(settings(page)).toBeHidden();

	await page.reload();
	await open(page);
	await expect(tab(page, "Tasten")).toHaveAttribute("aria-selected", "true");
	await tab(page, "Ton").click();
	await expect(music).toHaveValue("45");
	await tab(page, "Grafik").click();
	await expect(level(/^Einfach/)).toBeChecked();
});

test("the level of the graphics counts from the next match on", async ({
	browser,
}) => {
	// Only a fine screen shows the difference.
	const context = await browser.newContext({
		viewport: { width: 1280, height: 720 },
		deviceScaleFactor: 2,
	});
	const page = await context.newPage();
	const drawn = () =>
		page
			.locator("canvas.ui-world")
			.evaluate(({ width, height }: HTMLCanvasElement) => ({ width, height }));
	const choose = async (name: RegExp) => {
		await open(page);
		await tab(page, "Grafik").click();
		await settings(page).getByRole("radio", { name }).click();
		await page.keyboard.press("Escape");
	};
	await page.goto("/?seed=7");
	await choose(/^Einfach/);
	await startMatch(page);
	const low = renderSize("low", 1280, 720, 2);
	const high = renderSize("high", 1280, 720, 2);
	expect(high.width).toBeGreaterThan(low.width);
	expect(await drawn()).toEqual(low);

	await page.keyboard.press("m");
	await choose(/^Hoch/);
	expect(await drawn()).toEqual(low);
	await page.getByRole("button", { name: "Partie aufgeben" }).click();
	await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
	await page
		.getByRole("dialog", { name: "Du hast aufgegeben." })
		.getByRole("button", { name: "Zur Startseite" })
		.click();
	await startMatch(page);
	expect(await drawn()).toEqual(high);
	await context.close();
});

test("the chosen map is remembered, played, and gives way to the address", async ({
	page,
}) => {
	const started: unknown[] = [];
	await page.exposeFunction("noteStart", (land: unknown) => started.push(land));
	await page.addInitScript(() => {
		const { postMessage } = Worker.prototype;
		Worker.prototype.postMessage = function (
			this: Worker,
			message: { type?: string; land?: unknown },
			...rest: unknown[]
		) {
			if (message?.type === "start") {
				(window as unknown as { noteStart(land: unknown): void }).noteStart(
					message.land,
				);
			}
			return Reflect.apply(postMessage, this, [message, ...rest]);
		} as typeof postMessage;
	});
	const map = (name: string) =>
		page
			.getByRole("group", { name: "Karte", exact: true })
			.getByRole("button", {
				name,
			});
	const isChosen = (name: string) =>
		expect(map(name)).toHaveAttribute("aria-pressed", "true");
	await page.goto("/");
	await isChosen("kleine Karte");
	await map("große Karte").click();
	await page.reload();
	await isChosen("große Karte");

	await page.goto("/?size=128");
	await isChosen("kleine Karte");
	await page.goto("/?seed=7");
	await isChosen("große Karte");
	await startMatch(page);
	expect(started).toEqual([{ size: 256, seats: 2 }]);
});
