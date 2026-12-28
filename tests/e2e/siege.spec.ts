/** Sieges in the finished game: building and using gear, ladders, throws, stones and water. */
import { expect, type Page, test } from "@playwright/test";
import { decodeSiege } from "../../src/sim/decode";
import type { GearKind, Siege } from "../../src/sim/protocol";
import {
	type SiegeScene,
	siegeScenesNatively,
} from "../support/native-siege-play";
import {
	lookAt,
	middle,
	playOn,
	type Scene,
} from "../support/native-walls-play";

let scenes: Record<SiegeScene, Scene>;
let errors: string[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	scenes = siegeScenesNatively();
});

test.beforeEach(async ({ page }) => {
	test.setTimeout(240_000);
	await page.setViewportSize({ width: 1440, height: 900 });
	errors = [];
	page.on("pageerror", (error) => errors.push(String(error)));
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
	// Keeps the last state of the siege that the simulation told.
	await page.addInitScript(() => {
		const seen = window as unknown as { siege: number[] | null };
		seen.siege = null;
		window.Worker = class extends Worker {
			constructor(...given: ConstructorParameters<typeof Worker>) {
				super(...given);
				this.addEventListener("message", ({ data }) => {
					if (data.siege) seen.siege = Array.from(data.siege as Int32Array);
				});
			}
		};
	});
});

test.afterEach(() => {
	expect(errors).toEqual([]);
});

async function siegeOf(page: Page): Promise<Siege | null> {
	const words = await page.evaluate(
		() => (window as unknown as { siege: number[] | null }).siege,
	);
	return words && decodeSiege(Int32Array.from(words));
}

const gearOf = async (page: Page, kind: GearKind) =>
	(await siegeOf(page))?.gear.find((gear) => gear.kind === kind);

/** Starts a scene and holds it, so that the view is set before anything happens. */
async function hold(page: Page, name: SiegeScene): Promise<Scene> {
	const scene = scenes[name];
	await playOn(page, scene);
	await page.keyboard.press("p");
	await expect(page.getByRole("button", { name: "Weiter" })).toBeVisible();
	return scene;
}

/** Chooses the squads around the middle of the picture with a frame of the mouse. */
async function frame(page: Page): Promise<void> {
	const { x, y } = middle(page);
	await page.keyboard.press("v");
	await page.mouse.move(x - 70, y - 100);
	await page.mouse.down();
	await page.mouse.move(x + 70, y + 60, { steps: 5 });
	await page.mouse.up();
	await expect(page.getByRole("button", { name: /^Halten/ })).toBeVisible();
}

/** Brings a tile into the middle with the keys of the map. Even tiles only. */
async function lookByKeys(page: Page, x: number, y: number): Promise<void> {
	const map = page.getByRole("application", { name: /^Übersichtskarte/ });
	await page.keyboard.press("k");
	await expect(map).toBeVisible();
	for (let i = 0; i < 40; i++) {
		if (await map.evaluate((each) => each === document.activeElement)) break;
		await page.keyboard.press("Tab");
	}
	await expect(map).toBeFocused();
	// From the corner on every step is known.
	for (let i = 0; i < 48; i++) {
		await page.keyboard.press("ArrowLeft");
		await page.keyboard.press("ArrowUp");
	}
	for (let i = 0; i < x / 2; i++) await page.keyboard.press("ArrowRight");
	for (let i = 0; i < y / 2; i++) await page.keyboard.press("ArrowDown");
	await page.keyboard.press("Enter");
	await page.keyboard.press("k");
	await expect(map).toBeHidden();
	await page.waitForTimeout(1500);
}

/** Chooses what stands around the middle: arrows and Shift draw the frame. */
async function frameByKeys(page: Page): Promise<void> {
	await page.keyboard.press("ArrowLeft", { delay: 250 });
	await page.keyboard.press("ArrowUp", { delay: 350 });
	await page.keyboard.down("Shift");
	await page.keyboard.press("ArrowRight", { delay: 500 });
	await page.keyboard.press("ArrowDown", { delay: 450 });
	await page.keyboard.up("Shift");
	await expect(page.getByRole("button", { name: /^Halten/ })).toBeVisible();
}

/** Presses Tab until a control has the focus. */
async function tabTo(page: Page, name: RegExp): Promise<void> {
	const goal = page.getByRole("button", { name });
	await expect(goal).toBeVisible();
	for (let i = 0; i < 60; i++) {
		if (await goal.evaluate((each) => each === document.activeElement)) return;
		await page.keyboard.press("Tab");
	}
	await expect(goal).toBeFocused();
}

const panel = (page: Page, name: string) =>
	page.getByRole("region", { name, exact: true });

test("sappers build a ram, and it strikes the gate", async ({ page }) => {
	const scene = await hold(page, "camp");
	const { x, y } = middle(page);
	await lookAt(page, scene, scene.x, scene.y + 7);
	await frame(page);

	await test.step("the plan tells price, time and why not", async () => {
		await page.getByRole("button", { name: /^Belagerung/ }).click();
		await page.getByRole("button", { name: /^Ramme, / }).click();
		const plan = panel(page, "Ramme, Vorschau");
		await expect(plan).toContainText("90 Holz");
		await page.mouse.move(x + 140, y - 20);
		await expect(plan.getByRole("status")).toHaveText("Freier Platz.");
		await page.mouse.click(x + 140, y - 20);
		await expect(plan).toBeHidden();
	});

	await page.keyboard.press("p");
	const ram = panel(page, "Ramme");
	await expect(ram).toContainText("Im Bau");
	await page.keyboard.press("Period");
	await expect(page.getByText("Deine Ramme ist fertig.")).toBeVisible({
		timeout: 120_000,
	});
	await expect(ram).toContainText("Mann bedienen");

	await lookAt(page, scene, scene.x, scene.y);
	await page.mouse.click(x, y - 14, { button: "right" });
	await expect(ram).toContainText("Rammt das Tor", { timeout: 90_000 });
	expect(await gearOf(page, "ram")).toMatchObject({ owner: 0 });
});

test("the keyboard alone builds a ladder and leans it on the wall", async ({
	page,
}) => {
	const scene = await hold(page, "camp");
	await lookByKeys(page, scene.x, scene.y + 8);
	await frameByKeys(page);

	await page.keyboard.press("r");
	await tabTo(page, /^Leiter, /);
	await page.keyboard.press("Enter");
	const plan = panel(page, "Leiter, Vorschau");
	await expect(plan.getByRole("status")).toHaveText("Freier Platz.");
	// One press is one tile.
	await page.keyboard.press("ArrowRight");
	await page.waitForTimeout(300);
	await page.keyboard.press("ArrowRight");
	await page.waitForTimeout(300);
	await expect(plan.getByRole("status")).toHaveText("Freier Platz.");
	await page.keyboard.press("Enter");
	await expect(plan).toBeHidden();
	await page.keyboard.press("p");
	await expect
		.poll(async () => (await gearOf(page, "ladder"))?.x)
		.toBe(scene.x + 2.5);
	await expect(page.getByText("Deine Leiter ist fertig.")).toBeVisible({
		timeout: 120_000,
	});

	// The wall stands on an even row: one step brings the crosshair onto it.
	await lookByKeys(page, scene.x - 2, scene.y);
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("Enter");
	await expect
		.poll(async () => (await gearOf(page, "ladder"))?.isStanding, {
			timeout: 90_000,
		})
		.toBe(true);
	await expect(page.getByText("Deine Leute sind auf der Mauer.")).toBeVisible({
		timeout: 60_000,
	});
});

test("men on the wall push a ladder over", async ({ page }) => {
	const scene = await hold(page, "defence");
	await lookAt(page, scene, scene.x - 4, scene.y);
	await frame(page);
	await page.keyboard.press("p");
	await expect(page.getByText("Leitern an deiner Mauer.")).toBeVisible({
		timeout: 60_000,
	});
	await expect(page.getByText(/^Stößt die Leiter um, noch 0:/)).toBeVisible({
		timeout: 30_000,
	});
	expect((await gearOf(page, "ladder"))?.isStanding).toBe(true);
	await expect
		.poll(() => gearOf(page, "ladder"), { timeout: 60_000 })
		.toBeUndefined();
});

test("pitch and bees are thrown from the wall", async ({ page }) => {
	const scene = await hold(page, "defence");
	await lookAt(page, scene, scene.x + 2, scene.y);
	await frame(page);
	await lookAt(page, scene, scene.x, scene.y + 4);
	const { x, y } = middle(page);
	await page.getByRole("button", { name: /^Belagerung/ }).click();

	await page.getByRole("button", { name: /^Pech, / }).click();
	const pitch = panel(page, "Pechkrug, Vorschau");
	await page.mouse.move(x, y);
	await expect(pitch.getByRole("status")).toHaveText("Ziel in Reichweite.");
	await expect(page.getByText(/^Von der Mauer 26 m/)).toBeVisible();
	await page.mouse.click(x, y);
	await expect(pitch).toBeHidden();
	await page.keyboard.press("p");
	await expect
		.poll(async () => (await siegeOf(page))?.fires.length)
		.toBeGreaterThan(0);

	await page.getByRole("button", { name: /^Bienen, / }).click();
	const bees = panel(page, "Bienenkorb, Vorschau");
	await page.mouse.move(x + 5, y);
	await expect(bees.getByRole("status")).toHaveText("Ziel in Reichweite.");
	await page.mouse.click(x + 5, y);
	await expect
		.poll(async () => (await siegeOf(page))?.swarms.length)
		.toBeGreaterThan(0);
});

test("the keyboard alone throws pitch, then bees", async ({ page }) => {
	const scene = await hold(page, "defence");
	await lookByKeys(page, scene.x + 2, scene.y);
	await frameByKeys(page);
	await page.keyboard.press("r");
	await tabTo(page, /^Pech, /);
	await page.keyboard.press("Enter");
	const pitch = panel(page, "Pechkrug, Vorschau");
	await expect(pitch.getByRole("status")).toHaveText("Ziel in Reichweite.");
	await page.keyboard.press("ArrowUp");
	await expect(pitch.getByRole("status")).toHaveText("Ziel in Reichweite.");
	await page.keyboard.press("Enter");
	await expect(pitch).toBeHidden();
	await page.keyboard.press("p");
	await expect
		.poll(async () => (await siegeOf(page))?.fires.length)
		.toBeGreaterThan(0);

	await tabTo(page, /^Pech, /);
	await page.keyboard.press("Enter");
	await page.keyboard.press("r");
	const bees = panel(page, "Bienenkorb, Vorschau");
	await expect(bees.getByRole("status")).toHaveText("Ziel in Reichweite.");
	await page.keyboard.press("Enter");
	await expect
		.poll(async () => (await siegeOf(page))?.swarms.length)
		.toBeGreaterThan(0);
});

test("stones from the wall wreck the ram, switched on by keys", async ({
	page,
}) => {
	const scene = await hold(page, "defence");
	await lookByKeys(page, scene.x + 2, scene.y);
	await frameByKeys(page);
	// Only men above the ram can hit it.
	await lookByKeys(page, scene.x, scene.y);
	await page.keyboard.press("ArrowRight");
	await page.keyboard.press("Enter");
	await page.keyboard.press("r");
	await tabTo(page, /^Steine, /);
	const stones = page.getByRole("button", { name: /^Steine, / });
	await expect(stones).toHaveAttribute("aria-pressed", "false");
	await page.keyboard.press("Enter");
	await page.keyboard.press("p");
	await expect(stones).toHaveAttribute("aria-pressed", "true");
	const whole = (await gearOf(page, "ram"))?.hp ?? 0;
	expect(whole).toBeGreaterThan(0);
	await expect
		.poll(async () => (await gearOf(page, "ram"))?.hp ?? 0, {
			timeout: 90_000,
		})
		.toBeLessThan(whole);
});

test("the first Tab after R leads to the panel of the siege", async ({
	page,
}) => {
	for (const [name, x, y, first] of [
		["camp", 0, 8, /^Leiter, /],
		["defence", 2, 0, /^Steine, /],
	] as const) {
		const scene = await hold(page, name);
		await lookByKeys(page, scene.x + x, scene.y + y);
		await frameByKeys(page);
		await page.keyboard.press("r");
		const tile = page.getByRole("button", { name: first });
		await expect(tile).toBeVisible();
		await page.keyboard.press("Tab");
		await expect(tile).toBeFocused();
	}
});

test("every explanation of the panel lies within the page", async ({
	page,
}) => {
	for (const [name, y] of [
		["camp", 7],
		["defence", 0],
	] as const) {
		const scene = await hold(page, name);
		await lookAt(page, scene, scene.x + (y === 0 ? 2 : 0), scene.y + y);
		await frame(page);
		await page.getByRole("button", { name: /^Belagerung/ }).click();
		for (const [width, height] of [
			[1440, 900],
			[1280, 720],
		] as const) {
			await page.setViewportSize({ width, height });
			const hosts = panel(page, "Belagerung").locator(".az-tooltip-host");
			await expect(hosts.first()).toBeVisible();
			const count = await hosts.count();
			expect(count).toBeGreaterThanOrEqual(4);
			for (let i = 0; i < count; i++) {
				await hosts.nth(i).hover();
				const tip = hosts.nth(i).getByRole("tooltip");
				await expect(tip).toBeVisible();
				const box = await tip.boundingBox();
				const where = `${name}, tile ${i + 1} at ${width}`;
				expect(box?.x, where).toBeGreaterThanOrEqual(0);
				const right = (box?.x ?? 0) + (box?.width ?? 0);
				expect(right, where).toBeLessThanOrEqual(width);
				expect(box?.y, where).toBeGreaterThanOrEqual(0);
			}
		}
		await page.setViewportSize({ width: 1440, height: 900 });
	}
});
