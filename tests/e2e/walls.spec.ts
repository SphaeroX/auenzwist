/** Walls in the finished game: drawing, gate and tower, a way through, a breach, 500 pieces. */
import { expect, type Page, test } from "@playwright/test";
import {
	BUILDING,
	FIGURE,
	PLAYER,
	SNAPSHOT_HEADER,
	SQUAD,
} from "../../src/sim/protocol";
import {
	lookAt,
	middle,
	playOn,
	type Scene,
	type SceneName,
	scenesNatively,
} from "../support/native-walls-play";

/** What stands in a snapshot before the figures. */
const BEFORE = [
	["players", PLAYER.stride],
	["buildings", BUILDING.stride],
	["squads", SQUAD.stride],
] as const;

let scenes: Record<SceneName, Scene>;
let errors: string[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	scenes = scenesNatively();
});

test.beforeEach(async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	errors = [];
	page.on("pageerror", (error) => errors.push(String(error)));
	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
});

async function stone(page: Page): Promise<number> {
	const good = page.getByRole("button", { name: /^Stein: / });
	const label = await good.getAttribute("aria-label");
	return Number(/: ([\d.]+)/.exec(label ?? "")?.[1]?.replace(".", ""));
}

async function choose(page: Page, name: string) {
	await page.keyboard.press("b");
	await page.getByRole("button", { name: new RegExp(`^${name}, `) }).click();
}

/** Waits for a band that knows of the last move: it is drawn at most every 50 ms. */
const redrawn = (page: Page) =>
	page.evaluate(
		() =>
			new Promise<void>((done) => {
				const start = performance.now();
				const wait = () =>
					requestAnimationFrame(
						performance.now() - start > 50 ? () => done() : wait,
					);
				wait();
			}),
	);

test("a wall is drawn, a gate and a tower are set into it", async ({
	page,
}) => {
	test.setTimeout(180_000);
	const yard = scenes.yard;
	await playOn(page, yard);
	await lookAt(page, yard, yard.x, yard.y);
	const { x, y } = middle(page);

	await test.step("both ends are set with the mouse", async () => {
		await choose(page, "Mauer");
		const band = page.getByRole("group", { name: "Mauer platzieren" });
		const confirm = band.getByRole("button", { name: /^Mauer bauen/ });
		await page.mouse.click(x + 180, y);
		await band.getByRole("button", { name: /^Ende wechseln/ }).click();
		await page.mouse.click(x - 180, y);
		await expect(band.getByRole("status")).toHaveText("Freie Strecke.");
		const text = await band.getByText(/^\d+ m, /).textContent();
		expect(Number(/^\d+/.exec(text ?? "")?.[0])).toBeGreaterThanOrEqual(16);
		const before = await stone(page);
		await confirm.click();
		await expect(page.getByText(/^Die Mauer ist im Bau\./)).toBeVisible();
		await expect.poll(() => stone(page)).toBeLessThan(before);
		await band.getByRole("button", { name: /^Fertig/ }).click();
	});

	for (const [tile, praise, right] of [
		["Tor", "Gerades Stück, das Tor passt.", 0],
		["Mauerturm", /^Auf der (Mauer|Ecke)/, 150],
	] as const) {
		await test.step(`${tile} finds its place`, async () => {
			await page.keyboard.press("Escape");
			await page.keyboard.press("Escape");
			await choose(page, tile);
			const band = page.getByRole("group", { name: `${tile} platzieren` });
			const answer = band.getByRole("status");
			// Nothing can be set into a site: the wall has to stand first.
			await expect(async () => {
				await page.mouse.move(x + right + 5, y);
				await page.mouse.move(x + right, y);
				await redrawn(page);
				await expect(answer).toHaveText(praise, { timeout: 1000 });
			}).toPass({ timeout: 90_000 });
			const before = await stone(page);
			await page.mouse.click(x + right, y);
			await expect.poll(() => stone(page)).toBeLessThan(before);
		});
	}
	expect(errors).toEqual([]);
});

/** Notes in the page whether one of the own fighters has stood on a tile. */
async function watch(page: Page, tile: { x: number; y: number }) {
	const layout = { header: SNAPSHOT_HEADER, figure: FIGURE, before: BEFORE };
	await page.addInitScript(
		({ x, y, header, figure, before }) => {
			const seen = window as unknown as { hasPassed: boolean };
			seen.hasPassed = false;
			const look = ({ data }: MessageEvent) => {
				if (data.type !== "snapshot") return;
				const words = data.data as Int32Array;
				let at: number = header.length;
				for (const [name, stride] of before) {
					at += (words[header[name]] as number) * stride;
				}
				for (let i = 0; i < (words[header.figures] as number); i++) {
					const man = words.subarray(at + i * figure.stride);
					const tile = (axis: "x" | "y") =>
						Math.floor((man[figure[axis]] as number) / 1024);
					const isOwn = man[figure.owner] === 0;
					const isFighter = (man[figure.troop] as number) >= 0;
					if (isOwn && isFighter && tile("x") === x && tile("y") === y) {
						seen.hasPassed = true;
					}
				}
			};
			window.Worker = class extends Worker {
				constructor(...given: ConstructorParameters<typeof Worker>) {
					super(...given);
					this.addEventListener("message", look);
				}
			};
		},
		{ ...tile, ...layout },
	);
}
const hasPassed = (page: Page) =>
	page.evaluate(() => (window as unknown as { hasPassed: boolean }).hasPassed);

test("an own squad goes through the gate", async ({ page }) => {
	test.setTimeout(180_000);
	const scene = scenes.gate;
	await watch(page, scene);
	await playOn(page, scene);
	const { x, y } = middle(page);

	await test.step("the gate tells how it stands", async () => {
		await lookAt(page, scene, scene.x, scene.y);
		await page.mouse.click(x, y - 30);
		const panel = page.getByRole("region", { name: "Tor", exact: true });
		await expect(panel).toBeVisible();
		await expect(
			panel.getByRole("button", { name: "Selbsttätig" }),
		).toHaveAttribute("aria-pressed", "true");
		await panel.getByRole("button", { name: "Zu", exact: true }).click();
		await expect(page.getByText("Niemand kann hindurch")).toBeVisible();
		await panel.getByRole("button", { name: "Selbsttätig" }).click();
		await expect(page.getByText("Deine Leute gehen durch")).toBeVisible();
		await page.keyboard.press("Escape");
	});

	expect(await hasPassed(page)).toBe(false);
	await lookAt(page, scene, scene.x, scene.y - 3);
	await page.keyboard.press("v");
	await page.mouse.move(x - 90, y - 90);
	await page.mouse.down();
	await page.mouse.move(x + 90, y + 60, { steps: 5 });
	await page.mouse.up();
	await expect(page.getByRole("button", { name: /^Halten/ })).toBeVisible();
	await lookAt(page, scene, scene.x, scene.y + 4);
	await page.mouse.click(x, y, { button: "right" });
	await expect.poll(() => hasPassed(page), { timeout: 60_000 }).toBe(true);
	expect(errors).toEqual([]);
});

test("the keyboard alone sends a squad onto the wall", async ({ page }) => {
	test.setTimeout(180_000);
	const scene = scenes.gate;
	await playOn(page, scene);
	const { x, y } = middle(page);
	await lookAt(page, scene, scene.x, scene.y - 3);
	await page.keyboard.press("v");
	await page.mouse.move(x - 90, y - 90);
	await page.mouse.down();
	await page.mouse.move(x + 90, y + 60, { steps: 5 });
	await page.mouse.up();
	await expect(page.getByRole("button", { name: /^Halten/ })).toBeVisible();
	await expect(
		page.getByText("Rechtsklick auf deine Mauer: hinaufsteigen."),
	).toBeVisible();

	await lookAt(page, scene, scene.x - 3, scene.y - 1);
	await page.keyboard.press("ArrowLeft");
	await page.keyboard.press("Enter");
	await expect(page.getByRole("button", { name: /^Halten/ })).toBeVisible();
	await expect(page.getByText(/^Zinnen: halber Schaden/)).toBeVisible({
		timeout: 60_000,
	});

	await test.step("without a chosen squad Enter chooses the wall", async () => {
		await page.keyboard.press("Escape");
		await page.keyboard.press("ArrowLeft");
		await page.keyboard.press("Enter");
		const panel = page.getByRole("region", { name: "Mauer", exact: true });
		await expect(panel).toBeVisible();
	});
	expect(errors).toEqual([]);
});

test("a wall falls in, and the player learns it", async ({ page }) => {
	test.setTimeout(180_000);
	const scene = scenes.breach;
	await playOn(page, scene);
	await lookAt(page, scene, scene.x + 1, scene.y);
	const fallen = page.getByText("Deine Mauer ist eingestürzt.").first();
	await expect(fallen).toBeVisible({ timeout: 90_000 });
	expect(errors).toEqual([]);
});

test("500 pieces of wall run without an error", async ({ page }) => {
	test.setTimeout(180_000);
	const scene = scenes.many;
	await playOn(page, scene);
	await page.mouse.move(700, 400);
	await page.mouse.wheel(0, 900);
	const images = await page.evaluate(async () => {
		const begin = performance.now();
		let count = 0;
		while (performance.now() - begin < 10_000) {
			await new Promise((done) => requestAnimationFrame(done));
			count++;
		}
		return count;
	});
	expect(images).toBeGreaterThan(20);
	await page.keyboard.press("p");
	await expect(page.getByRole("button", { name: "Weiter" })).toBeVisible();
	expect(errors).toEqual([]);
});
