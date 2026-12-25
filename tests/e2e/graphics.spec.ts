/** A building can be set with WebGPU and with WebGL2; without both the page says why not. */
import { expect, type Page, test } from "@playwright/test";
import { setFirstBuilding, startMatch } from "../support/first-building";

test.setTimeout(240_000);

/** Kind of context the 3D view got, asked from the page. */
const usedPath = (page: Page) =>
	page.evaluate(() => {
		const canvas = document.querySelector<HTMLCanvasElement>("canvas.ui-world");
		if (canvas?.getContext("webgl2")) return "webgl2";
		return canvas?.getContext("webgpu") ? "webgpu" : "none";
	});

test("a building can be set with WebGL2", async ({ page }) => {
	await page.addInitScript(() =>
		Object.defineProperty(navigator, "gpu", { value: undefined }),
	);
	await page.goto("/?seed=7");
	await startMatch(page);
	expect(await usedPath(page)).toBe("webgl2");
	await setFirstBuilding(page);
});

test("a building can be set with WebGPU", async ({ page }) => {
	// On a computer with two GPUs the strong one, because the game takes WebGL2 on Intel.
	await page.addInitScript(() => {
		const { gpu } = navigator;
		if (!gpu) return;
		const request = gpu.requestAdapter.bind(gpu);
		gpu.requestAdapter = (options) =>
			request({ ...options, powerPreference: "high-performance" });
	});
	await page.goto("/?seed=7");
	const adapter = await page.evaluate(async () => {
		const info = (await navigator.gpu?.requestAdapter())?.info;
		return info && { vendor: info.vendor, software: info.isFallbackAdapter };
	});
	test.skip(!adapter, "this browser offers no WebGPU here");
	test.skip(adapter?.software === true, "WebGPU only in software here");
	test.skip(adapter?.vendor === "intel", "the game takes WebGL2 on Intel");
	await startMatch(page);
	expect(await usedPath(page)).toBe("webgpu");
	await setFirstBuilding(page);
});

test("without WebGPU and WebGL2 the page explains what to do", async ({
	page,
}) => {
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.addInitScript(() => {
		const original = HTMLCanvasElement.prototype.getContext;
		const state = window as unknown as { hasGraphics: boolean };
		state.hasGraphics = false;
		Object.defineProperty(navigator, "gpu", { value: undefined });
		HTMLCanvasElement.prototype.getContext = function (
			this: HTMLCanvasElement,
			kind: string,
			...rest: unknown[]
		) {
			if (/webgl/.test(kind) && !state.hasGraphics) return null;
			return Reflect.apply(original, this, [kind, ...rest]);
		} as typeof original;
	});
	await page.goto("/?seed=7");
	await page.getByRole("button", { name: "Partie beginnen" }).click();

	const title = page.getByRole("heading", {
		name: "Dein Browser kann das Flussland nicht zeichnen.",
	});
	await expect(title).toBeVisible({ timeout: 30_000 });
	await expect(page.getByText(/WebGL 2.*Grafikbeschleunigung/)).toBeVisible();
	await expect(page.locator("canvas")).toHaveCount(0);

	const retry = page.getByRole("button", { name: "Erneut prüfen" });
	await retry.click();
	await expect(title).toBeVisible({ timeout: 30_000 });
	expect(errors).toEqual([]);

	// Once the browser can draw, the same button starts the match.
	await page.evaluate(() => {
		(window as unknown as { hasGraphics: boolean }).hasGraphics = true;
	});
	await retry.click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 90_000,
	});
});
