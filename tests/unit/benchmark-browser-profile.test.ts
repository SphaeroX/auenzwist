import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { withProfile } from "../../benchmarks/run/browser-profile";

/** Browser that ends its pending work when it is closed, like the real one. */
function fakeBrowser() {
	let end: (error: Error) => void = () => {};
	const browser = {
		closed: 0,
		work: new Promise<never>((_, reject) => {
			end = reject;
		}),
		async close() {
			browser.closed++;
			end(new Error("Browser closed"));
		},
	};
	browser.work.catch(() => {});
	return browser;
}

describe("throwaway browser profile", () => {
	it("exists during the work and is gone afterwards", async () => {
		const browser = fakeBrowser();
		let folder = "";
		await withProfile({
			signal: new AbortController().signal,
			launch: async (profile) => {
				folder = profile;
				await writeFile(join(profile, "lock"), "");
				return browser;
			},
			use: async (given, profile) => {
				expect(given).toBe(browser);
				expect(profile).toBe(folder);
				expect(existsSync(folder)).toBe(true);
			},
		});
		expect(browser.closed).toBeGreaterThan(0);
		expect(existsSync(folder)).toBe(false);
	});

	it("is deleted after a failure", async () => {
		let folder = "";
		const run = withProfile({
			signal: new AbortController().signal,
			launch: async (profile) => {
				folder = profile;
				throw new Error("no browser");
			},
			use: async () => {},
		});
		await expect(run).rejects.toThrow("no browser");
		expect(existsSync(folder)).toBe(false);
	});

	it.each(["launch", "use"])(
		"is deleted after an interruption during: %s",
		async (moment) => {
			const controller = new AbortController();
			const interrupt = () => controller.abort(new Error("Interrupted"));
			const browser = fakeBrowser();
			let folder = "";
			const run = withProfile({
				signal: controller.signal,
				launch: async (profile) => {
					folder = profile;
					if (moment === "launch") interrupt();
					return browser;
				},
				use: async ({ work }) => {
					interrupt();
					await work;
				},
			});
			await expect(run).rejects.toThrow("Interrupted");
			expect(browser.closed).toBeGreaterThan(0);
			expect(existsSync(folder)).toBe(false);
		},
	);
});
