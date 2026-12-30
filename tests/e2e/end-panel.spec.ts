/** The evaluation after a defeat in the finished build: what went badly is in sight at once. */
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { decodeSnapshot } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";
import type { Houses } from "../../src/sim/protocol";
import { goOnFrom } from "../support/native-field";

/** The longest word of victory. */
const houses: Houses = { own: "sturmhut", foe: "garbenau" };
/** Steps between the loaded match and the fall of the castle. */
const BEFORE = 30;

let save: number[];
test.beforeAll(async () => {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const begin = () => engine.create(48213, 0, { size: 128, seats: 2 }, houses);
	begin();
	let steps = 0;
	while (decodeSnapshot(engine.snapshot()).winner === null) {
		if (++steps > 40_000) throw new Error("no end");
		engine.tick();
	}
	begin();
	for (let i = 0; i < steps - BEFORE; i++) engine.tick();
	save = [...engine.save()];
});

test("the evaluation shows everything at 1280 x 720", async ({ page }) => {
	test.setTimeout(300_000);
	await page.setViewportSize({ width: 1280, height: 720 });
	await goOnFrom(page, save);
	await page.goto("/");
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	const end = page.getByRole("dialog", {
		name: "Deine Marktburg ist gefallen.",
	});
	await expect(end).toBeVisible({ timeout: 240_000 });
	await expect(end).toContainText("„Deine Burg ist gefallen.");

	await page.screenshot({ path: test.info().outputPath("end.png") });

	// The loaded match has seen only its last seconds. A whole one has more to tell: every
	// turning point but the decay, and three things that went badly. All in one go, because
	// the next picture of the game takes the added lines away again.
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
		const bad = () => text.querySelectorAll(":scope > p");
		const [line] = bad();
		if (!line) throw new Error("nothing went badly");
		while (bad().length < 3) text.append(line.cloneNode(true));
		const lowest = [...bad()].at(-1)?.getBoundingClientRect().bottom ?? 0;
		return {
			hidden: inside.scrollHeight - inside.clientHeight,
			below: lowest - inside.getBoundingClientRect().bottom,
			panel: panel.getBoundingClientRect().bottom - window.innerHeight,
		};
	});
	expect(seen.hidden).toBeLessThanOrEqual(0);
	expect(seen.below).toBeLessThanOrEqual(1);
	expect(seen.panel).toBeLessThan(0);
	for (const name of ["Noch eine Partie", "Zur Startseite"]) {
		await expect(end.getByRole("button", { name })).toBeInViewport({
			ratio: 1,
		});
	}
});
