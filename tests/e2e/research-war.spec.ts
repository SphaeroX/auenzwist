/** Common march, charge and set spears in a running match, by real clicks and by keys. */
import { expect, type Locator, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import { type WarScene, warScenesNatively } from "../support/native-research";
import { lookAt, middle } from "../support/native-walls-play";

let scenes: WarScene[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	scenes = warScenesNatively();
});

async function begin(page: Page, at: number): Promise<WarScene> {
	const scene = scenes[at];
	if (!scene) throw new Error("no scene");
	await page.setViewportSize({ width: 1280, height: 720 });
	await goOnFrom(page, scene.save);
	await page.goto("/");
	await startMatch(page);
	return scene;
}

/** Like a hand: whatever lies on top there gets the click. */
async function clickOn(page: Page, target: Locator) {
	const box = await target.boundingBox();
	if (!box) throw new Error("nothing to click");
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

const look = (page: Page, { save, size }: WarScene, [x, y]: [number, number]) =>
	lookAt(page, { save, size, x, y }, x, y);

/** Draws a frame with the mouse around the middle of the picture. */
async function frame(page: Page, width: number, height: number) {
	const { x, y } = middle(page);
	await page.mouse.move(x - width, y - height);
	await page.mouse.down();
	await page.mouse.move(x, y, { steps: 4 });
	await page.mouse.move(x + width, y + height, { steps: 4 });
	await page.mouse.up();
}

const notes = (page: Page) => page.locator(".azs-war-notes");
const panel = (page: Page) => page.locator(".azs-game-tafel--trupp");

async function chooseOwn(page: Page, scene: WarScene) {
	await look(page, scene, scene.own);
	await frame(page, 90, 70);
	await expect(panel(page)).toBeVisible();
	// A panel lets a second click through while it opens.
	await page.waitForTimeout(400);
}

for (const way of ["mouse", "keys"] as const) {
	test(`riders in a wedge charge past the front, by ${way}`, async ({
		page,
	}) => {
		test.setTimeout(180_000);
		const scene = await begin(page, 0);
		await chooseOwn(page, scene);
		await expect(panel(page)).toHaveAttribute("aria-label", "Ritter zu Pferd");
		const wedge = page.getByRole("button", { name: "Keil", exact: true });
		if (way === "mouse") await clickOn(page, wedge);
		else await page.keyboard.press("f");
		await expect(wedge).toHaveAttribute("aria-pressed", "true");
		await expect(
			page.getByText("Mit 16 m Anlauf und einem Angriffsbefehl"),
		).toBeAttached();
		await look(page, scene, scene.foe);
		const { x, y } = middle(page);
		await page.mouse.click(x, y, { button: "right" });
		await expect(notes(page)).toContainText("Anlauf: noch");
		await expect(notes(page)).toContainText(/Lanzenangriff: noch [123] s/, {
			timeout: 60_000,
		});
		await page.screenshot({ path: test.info().outputPath("charge.png") });
		await expect(notes(page)).not.toContainText("Lanzenangriff: noch", {
			timeout: 30_000,
		});
	});

	test(`spearmen on hold set their spears, by ${way}`, async ({ page }) => {
		test.setTimeout(180_000);
		const scene = await begin(page, 1);
		await chooseOwn(page, scene);
		const hold = page.getByRole("button", { name: "Halten", exact: true });
		await expect(
			page.getByText("Spießknechte setzen dabei die Spieße gegen Reiter."),
		).toBeAttached();
		const toggle = async () => {
			if (way === "mouse") await clickOn(page, hold);
			else await page.keyboard.press("h");
		};
		await expect(notes(page)).not.toContainText("Spieße gesetzt");
		await toggle();
		await expect(notes(page)).toContainText(
			"Spieße gesetzt: Von vorn kommen Reiter kaum voran.",
		);
		await page.waitForTimeout(1000);
		// From close by, for the eye.
		await page.mouse.move(640, 300);
		await page.mouse.wheel(0, -2400);
		await page.waitForTimeout(1200);
		await page.screenshot({ path: test.info().outputPath("spears.png") });
		await toggle();
		await expect(notes(page)).not.toContainText("Spieße gesetzt");
	});
}

test("one click sends several squads on a common march", async ({ page }) => {
	test.setTimeout(180_000);
	await page.addInitScript(() => {
		const sent: { kind: string; a: number }[] = [];
		Object.assign(window, { sentOrders: sent });
		const { postMessage } = Worker.prototype;
		Worker.prototype.postMessage = function (
			this: Worker,
			message: { command?: { kind: string; a: number } },
			...rest: unknown[]
		) {
			if (message?.command) sent.push(message.command);
			return Reflect.apply(postMessage, this, [message, ...rest]);
		} as typeof postMessage;
	});
	const scene = await begin(page, 0);
	const [x, y] = scene.own;
	await look(page, scene, [x, y]);
	await frame(page, 200, 120);
	await expect(panel(page)).toHaveAttribute("aria-label", /^2 Trupps/);
	await page.waitForTimeout(400);
	const at = middle(page);
	await page.mouse.click(at.x + 200, at.y - 60, { button: "right" });
	const moved = () =>
		page.evaluate(() => {
			const { sentOrders } = window as unknown as {
				sentOrders: { kind: string; a: number }[];
			};
			return sentOrders.filter(({ kind }) => kind === "move").length;
		});
	await expect.poll(moved).toBe(2);
});
