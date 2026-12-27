/** Chains, market and rafts give the native match in every browser as well. */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { firstDivergence } from "../../src/sim/divergence";
import { ALL_BUILDINGS, COMMANDS, WORKS } from "../../src/sim/protocol";
import { playLands } from "../support/native-land";
import type { Recording } from "../support/native-match";
import { recordTradeNatively } from "../support/native-trade";

let recording: Recording;

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	recording = recordTradeNatively();
});

test("a town with chains and trade gives the native checksums", async ({
	page,
}) => {
	test.setTimeout(120_000);
	const given = (kind: keyof typeof COMMANDS) =>
		recording.commands.filter((order) => order[2] === COMMANDS[kind]);
	const built = given("build").map((order) => ALL_BUILDINGS[order[3] ?? -1]);
	expect(built).toEqual(expect.arrayContaining([...WORKS]));
	for (const kind of ["buy", "sell", "loadRafts", "forge"] as const) {
		expect(given(kind).length, kind).toBeGreaterThan(0);
	}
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
