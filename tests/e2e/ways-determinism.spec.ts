/**
 * Ways that players lay and tear down give the native match in the browser as well. In Chromium
 * only: `determinism.spec.ts` is the one file that runs in all browsers.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { firstDivergence } from "../../src/sim/divergence";
import { COMMANDS } from "../../src/sim/protocol";
import { playLands } from "../support/native-land";
import type { Recording } from "../support/native-match";
import { recordWaysNatively } from "../support/native-ways";

let recording: Recording;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	recording = recordWaysNatively();
});

test("laying ways and tearing them down gives the native checksums", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const count = (kind: keyof typeof COMMANDS) =>
		recording.commands.filter((order) => order[2] === COMMANDS[kind]).length;
	expect(count("buildLine")).toBeGreaterThan(6);
	expect(count("demolish")).toBeGreaterThan(2);
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const [name] = readdirSync(folder).filter((file) =>
		/^sim-.*\.wasm$/.test(file),
	);
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
	const url = `/assets/${name}`;
	// The same player as for new lands, without drawing any besides.
	const played = await page.evaluate(playLands, { url, lands: [], recording });
	expect(played.loaded).toBe(0);
	expect(played.given).toBe(recording.commands.length);
	expect(firstDivergence(recording.sums, played.sums)).toBeNull();
	expect(played.sums).toEqual(recording.sums);
	expect(played.half).toEqual(recording.half);
});
