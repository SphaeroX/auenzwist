/** Matches with walls from `tests/sim/walls_play.rs`, played on in the finished game. */
import { expect, type Page } from "@playwright/test";
import { goOnFrom } from "./native-field";
import { printedBy } from "./native-match";

export interface Scene {
	save: number[];
	/** Middle of the open place or of the wall, in tiles. */
	x: number;
	y: number;
	/** Tiles per side of the land. */
	size: number;
}
/** Goods for building; a wall with a gate; sappers at a brittle piece; 500 pieces. */
export type SceneName = "yard" | "gate" | "breach" | "many";

export function scenesNatively(): Record<SceneName, Scene> {
	return JSON.parse(printedBy("walls_play", "print_saves", "saves"));
}

export async function playOn(page: Page, { save }: Scene, address = "/") {
	await goOnFrom(page, save);
	await page.goto(address);
	const guide = page.getByRole("button", { name: "Einführung" });
	if ((await guide.getAttribute("aria-pressed")) === "true") {
		await guide.click();
	}
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 90_000,
	});
}

/** Brings a tile into the middle of the picture, by a click on the map. */
export async function lookAt(
	page: Page,
	{ size }: Scene,
	x: number,
	y: number,
) {
	const map = page.getByRole("application", { name: /^Übersichtskarte/ });
	if (!(await map.isVisible())) await page.keyboard.press("k");
	const box = await map.boundingBox();
	if (!box) throw new Error("no map");
	const at = (tile: number) => ((tile + 0.5) / size) * box.width;
	await map.click({ position: { x: at(x), y: at(y) } });
	await page.keyboard.press("k");
	await expect(map).toBeHidden();
	// The camera glides there.
	await page.waitForTimeout(1500);
}

export function middle(page: Page): { x: number; y: number } {
	const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
	return { x: width / 2, y: height / 2 };
}
