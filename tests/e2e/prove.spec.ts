/**
 * Saves of long matches that were played natively are accepted when the browser plays them again,
 * and soon enough. The times stand in the report.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { printedBy } from "../support/native-match";

interface LongMatch {
	tick: number;
	save: number[];
}

/** Milliseconds, several times the usual one: machines differ, only a slip shall be noticed. */
const LIMIT = 30_000;
const folder = join(process.env.E2E_DIST ?? "dist", "assets");
let matches: LongMatch[];

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	matches = JSON.parse(printedBy("save_prove", "print_long", "long"));
});

function builtSim(): string {
	const names = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	expect(names).toHaveLength(1);
	return names[0] ?? "";
}

function proveIn(page: Page, save: number[]) {
	const url = `/assets/${builtSim()}`;
	return page.evaluate(
		async ({ url, save }) => {
			const { instance } = await WebAssembly.instantiateStreaming(fetch(url));
			const sim = instance.exports as unknown as {
				memory: WebAssembly.Memory;
				sim_load_buffer(length: number): number;
				sim_prove(): number;
				sim_save(): number;
				sim_save_len(): number;
			};
			const pointer = sim.sim_load_buffer(save.length) >>> 0;
			new Int32Array(sim.memory.buffer, pointer, save.length).set(save);
			const start = performance.now();
			const result = sim.sim_prove();
			const time = performance.now() - start;
			const again = sim.sim_save() >>> 0;
			const length = sim.sim_save_len();
			const words = [...new Int32Array(sim.memory.buffer, again, length)];
			return { result, time, words };
		},
		{ url, save },
	);
}

test("long native matches are proved in the browser soon enough", async ({
	page,
}) => {
	test.setTimeout(240_000);
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	expect(matches).toHaveLength(2);
	for (const { tick, save } of matches) {
		const { result, time, words } = await proveIn(page, save);
		expect(result).toBe(0);
		expect(words).toEqual(save);
		const description = `${tick} steps, ${save.length} words: ${Math.round(time)} ms`;
		test.info().annotations.push({ type: "proof", description });
		expect(time).toBeLessThan(LIMIT);
	}
});
