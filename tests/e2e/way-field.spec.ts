/** The field of the chosen squad is there only for whoever asks for it in the address. */
import { expect, type Page, test } from "@playwright/test";
import { type March, marchesNatively } from "../support/native-march";

let march: March | undefined;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	[march] = marchesNatively();
});

/** Begins the match, but with the squads of a native save, and counts the fields sent. */
async function begin(page: Page, address: string) {
	await page.addInitScript((save) => {
		const post = Worker.prototype.postMessage;
		const counted = window as unknown as { fields: number };
		counted.fields = 0;
		Worker.prototype.postMessage = function (
			this: Worker,
			message: { type: string },
		) {
			if (message.type !== "start") return post.call(this, message);
			this.addEventListener("message", ({ data }) => {
				if (data.wayField?.length > 0) counted.fields += 1;
			});
			const data = Int32Array.from(save);
			return post.call(this, { type: "load", data });
		};
	}, march?.save ?? []);
	await page.goto(address);
	await page.getByRole("button", { name: "Partie beginnen" }).click();
	await expect(page.getByRole("button", { name: /^Holz: / })).toBeVisible({
		timeout: 90_000,
	});
	// A frame around everything in sight chooses the squads before the castle.
	await page.keyboard.press("v");
	await page.mouse.move(60, 120);
	await page.mouse.down();
	await page.mouse.move(1200, 600, { steps: 5 });
	await page.mouse.up();
	await expect(page.getByRole("button", { name: /^Halten/ })).toBeVisible();
	await page.mouse.click(700, 420, { button: "right" });
	await page.waitForTimeout(1500);
	return page.evaluate(() => (window as unknown as { fields: number }).fields);
}

test("the field of a squad is sent with the parameter", async ({ page }) => {
	test.setTimeout(150_000);
	expect(await begin(page, "/?seed=7&wayfield=1")).toBeGreaterThan(5);
});

test("nobody gets it without the parameter", async ({ page }) => {
	test.setTimeout(150_000);
	expect(await begin(page, "/?seed=7")).toBe(0);
});
