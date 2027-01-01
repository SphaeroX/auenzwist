/** The portcullis of the computer: down while it rests, gone once its gate opens again. */
import { expect, type Page, test } from "@playwright/test";
import { startMatch } from "../support/first-building";
import { goOnFrom } from "../support/native-field";
import { foeGateScenesNatively } from "../support/native-research";
import { lookAt } from "../support/native-walls-play";

/** The gate of wood with what hangs in it, from close by. */
const GATE = { x: 480, y: 260, width: 160, height: 170 };

const picture = (page: Page, name: string) =>
	page.screenshot({
		clip: GATE,
		path: test.info().outputPath(`${name}.png`),
	});

test("the fallen portcullis of the computer stands before its gate", async ({
	page,
}) => {
	test.setTimeout(300_000);
	const [scene] = foeGateScenesNatively();
	if (!scene) throw new Error("no scene");
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	await page.setViewportSize({ width: 1280, height: 720 });
	await goOnFrom(page, scene.save);
	await page.goto("/");
	await startMatch(page);
	const [x, y] = scene.gate;
	await lookAt(page, { ...scene, x, y }, x, y);
	await page.mouse.move(640, 330);
	await page.mouse.wheel(0, -900);
	await page.waitForTimeout(1200);
	const resting = await picture(page, "resting");
	await page.screenshot({ path: test.info().outputPath("whole.png") });
	// As soon as the spearmen are far enough away the computer opens its gate again.
	await page.waitForTimeout(25_000);
	const open = await picture(page, "open");
	expect(open.equals(resting)).toBe(false);
	expect(problems).toEqual([]);
});
