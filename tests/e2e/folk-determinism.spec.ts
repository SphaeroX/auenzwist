/**
 * A town with dairy, well and green gives the native match in the browser as well. In Chromium
 * only: `determinism.spec.ts` is the one file that runs in all browsers.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { firstDivergence } from "../../src/sim/divergence";
import { BUILDINGS, COMMANDS } from "../../src/sim/protocol";
import { recordFolkNatively } from "../support/native-folk";
import { playLands } from "../support/native-land";
import type { Recording } from "../support/native-match";

let recording: Recording;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	recording = recordFolkNatively();
});

test("a town that cares for its people gives the native checksums", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const built = recording.commands
		.filter((order) => order[2] === COMMANDS.build)
		.map((order) => BUILDINGS[order[3] ?? -1]);
	expect(built).toEqual(expect.arrayContaining(["dairy", "well", "green"]));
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
