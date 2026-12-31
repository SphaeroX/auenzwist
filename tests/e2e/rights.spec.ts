/**
 * The market rights in the finished build at 1280 x 720: tab, map, advice and all three ways a
 * match can end, from saves shortly before.
 */
import { expect, type Page, test } from "@playwright/test";
import { goOnFrom } from "../support/native-field";
import {
	type RightsSaves,
	rightsSavesNatively,
} from "../support/native-rights";

/** Length of the wave of a deep stroke, which only the tense piece has: `sound-music.spec.ts`. */
const DEEP_DRUM = Math.floor(0.9 * 22_050);

let saves: RightsSaves;
test.beforeAll(() => {
	test.setTimeout(300_000);
	saves = rightsSavesNatively();
});

test.beforeEach(async ({ page }) => {
	test.setTimeout(240_000);
	await page.setViewportSize({ width: 1280, height: 720 });
});

/** The houses of the page are drawn anew, those of the save count. */
async function begin(page: Page, save: number[], guide = false) {
	await goOnFrom(page, save);
	await page.goto("/");
	if (!guide) await page.getByRole("button", { name: "Einführung" }).click();
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 90_000,
	});
}

const shot = (page: Page, name: string) =>
	page.screenshot({ path: test.info().outputPath(`${name}.png`) });

/** Pixels of the open window that lie outside the page or are hidden inside it. */
const hidden = (page: Page, selector: string) =>
	page.locator(selector).evaluate((panel) => {
		const box = panel.getBoundingClientRect();
		const inner = [panel, ...panel.querySelectorAll("*")].map((part) =>
			getComputedStyle(part).overflowY === "auto"
				? part.scrollHeight - part.clientHeight
				: 0,
		);
		return Math.max(0, -box.top, box.bottom - window.innerHeight, ...inner);
	});

test("the tab leads to the map and gets the focus back", async ({ page }) => {
	await begin(page, saves.lost);
	const tab = page.locator(".azs-match-tab");
	await expect(tab).toHaveText(
		/^Sturmhut|^Binsenfurt hält alle Märkte: noch 0:/,
	);
	await page.keyboard.press("p");
	await shot(page, "tab");
	await tab.focus();
	await page.keyboard.press("Enter");
	const map = page.locator(".azs-game-mapp");
	await expect(map).toContainText("Binsenfurt hält alle drei. Noch 0:");
	await expect(tab).toHaveCount(0);
	await expect(map.getByRole("heading", { name: "Karte" })).toBeFocused();
	expect(await hidden(page, ".azs-game-mapp")).toBeLessThanOrEqual(0);
	const above = await page.evaluate(() => {
		const [panel, bar] = [".azs-game-mapp", ".azs-drest"].map((name) =>
			document.querySelector(name)?.getBoundingClientRect(),
		);
		return (bar?.top ?? 0) - (panel?.bottom ?? 0);
	});
	expect(above).toBeGreaterThan(0);
	await shot(page, "map");
	await page.keyboard.press("k");
	await expect(tab).toBeFocused();

	// Called from below, the map gives the focus back there.
	const below = page.locator('.azs-drest [data-opens="map"]');
	await below.focus();
	await page.keyboard.press("Enter");
	await expect(map).toBeVisible();
	await page.keyboard.press("k");
	await expect(below).toBeFocused();
});

test("the end of the peace opens the markets, with advice", async ({
	page,
}) => {
	await begin(page, saves.open, true);
	const tab = page.locator(".azs-match-tab");
	await expect(tab).toHaveCount(0);
	await expect(tab).toHaveText(/Märkte: du 0, Binsenfurt 0/, {
		timeout: 60_000,
	});
	const guide = page.locator(".ui-guide");
	await expect(guide).toContainText("Halte die drei Märkte");
	await expect(guide).toContainText("zeigt die Karte (K).");
	const message = page.locator(".az-message");
	await expect(message).toContainText("Der Friede ist vorbei.");
	await expect(message).toContainText("Die Märkte sind frei.", {
		timeout: 60_000,
	});
	await shot(page, "advice");
	const [left, right] = [
		await message.boundingBox(),
		await guide.boundingBox(),
	];
	expect((left?.x ?? 0) + (left?.width ?? 0)).toBeLessThan(right?.x ?? 0);
});

test("the music is tense while the opponent holds all markets", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const played: number[] = [];
		Object.assign(window, { played });
		const { start } = AudioBufferSourceNode.prototype;
		AudioBufferSourceNode.prototype.start = function (...when) {
			played.push(this.buffer?.length ?? 0);
			return Reflect.apply(start, this, when);
		};
	});
	await begin(page, saves.lost);
	// Halted, the match goes on sounding but does not end.
	await page.keyboard.press("p");
	await expect
		.poll(
			() =>
				page.evaluate(() => (window as unknown as { played: number[] }).played),
			{ timeout: 60_000 },
		)
		.toContain(DEEP_DRUM);
});

const ENDS = [
	{
		save: "won",
		title: "Sturmhut hat gesiegt.",
		reason: "Du hast alle drei Marktrechte insgesamt zehn Minuten gehalten.",
		rights: /Marktrechte am Ende\s*3\s*0/,
		speaks: false,
	},
	{
		save: "lost",
		title: "Binsenfurt hat gesiegt.",
		reason:
			"Binsenfurt hat alle drei Marktrechte insgesamt zehn Minuten gehalten.",
		rights: /Marktrechte am Ende\s*0\s*3/,
		speaks: false,
	},
	{
		save: "stormed",
		title: "Sturmhut hat gesiegt.",
		reason: "Du hast die Marktburg von Binsenfurt erobert.",
		rights: /Marktrechte am Ende\s*1\s*2/,
		speaks: true,
	},
] as const;

for (const { save, title, reason, rights, speaks } of ENDS) {
	test(`the evaluation shows everything: ${save}`, async ({ page }) => {
		await begin(page, saves[save]);
		const end = page.getByRole("dialog", { name: title });
		await expect(end).toBeVisible({ timeout: 120_000 });
		await expect(end).toContainText(reason);
		await expect(end.locator("tbody tr").last()).toHaveText(rights);
		await expect(end.locator(".ui-end-saying")).toHaveCount(speaks ? 1 : 0);
		// The camera rides to the place that decided the match.
		await page.waitForTimeout(3000);
		await shot(page, save);

		// A whole match has five lines to tell and three things that went badly. All in one go,
		// because the next picture of the game takes the added lines away again.
		const seen = await end.evaluate((panel) => {
			const inside = panel.querySelector(".azs-game-end__in");
			const course = panel.querySelector("ol");
			const text = course?.parentElement;
			if (!inside || !course?.firstElementChild || !text) {
				throw new Error("no course");
			}
			while (course.children.length < 5) {
				course.append(course.firstElementChild.cloneNode(true));
			}
			const heading = text.querySelector("h2")?.cloneNode(true);
			for (const old of text.querySelectorAll(":scope > p")) old.remove();
			if (text.querySelectorAll("h2").length < 2 && heading) {
				text.append(heading);
			}
			for (let i = 0; i < 3; i++) {
				const line = document.createElement("p");
				line.className = "body";
				line.textContent = "Es fehlte an Nahrung. Die Stimmung sank auf 41 %.";
				text.append(line);
			}
			return {
				hidden: inside.scrollHeight - inside.clientHeight,
				panel: panel.getBoundingClientRect().bottom - window.innerHeight,
			};
		});
		expect(seen.hidden).toBeLessThanOrEqual(0);
		expect(seen.panel).toBeLessThan(0);
	});
}
