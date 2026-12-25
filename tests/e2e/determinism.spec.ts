/**
 * The delivered simulation gives the same match in every browser as natively. Without the game
 * page and without a GPU.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { firstDivergence } from "../../src/sim/divergence";
import {
	type LandSum,
	landsNatively,
	playLands,
	recordLandNatively,
} from "../support/native-land";
import {
	FINGERPRINT,
	playAgain,
	type Recording,
	recordNatively,
} from "../support/native-match";

let recording: Recording;
let lands: LandSum[];
let onNewLand: Recording;

/** Address of the one file in the finished build that matches. */
function asset(pattern: RegExp): string {
	const folder = join(process.env.E2E_DIST ?? "dist", "assets");
	const names = readdirSync(folder).filter((name) => pattern.test(name));
	expect(names, String(pattern)).toHaveLength(1);
	return `/assets/${names[0]}`;
}

/** An empty page on the address of the game. */
async function open(page: Page) {
	await page.route("**/empty.html", (route) =>
		route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
	);
	await page.goto("/empty.html");
}

test.beforeAll(() => {
	// Without earlier Rust tests cargo builds the simulation first.
	test.setTimeout(300_000);
	recording = recordNatively();
	lands = landsNatively();
	onNewLand = recordLandNatively();
});

test("10,000 steps with commands and loading give the native checksums", async ({
	page,
}) => {
	test.setTimeout(120_000);
	expect(recording.commands.length).toBeGreaterThan(20);
	expect(recording.sums).toHaveLength(100);
	await open(page);
	const url = asset(/^sim-.*\.wasm$/);
	const played = await page.evaluate(playAgain, { url, recording });

	expect(
		played.half[FINGERPRINT],
		"the build is older than crates/sim: npm run build",
	).toBe(recording.half[FINGERPRINT]);
	expect(played.imports).toBe(0);
	expect(played.refused).toBe(0);
	expect(played.given).toBe(recording.commands.length);
	expect(played.loaded).toBe(0);
	expect(firstDivergence(recording.sums, played.sums)).toBeNull();
	expect(played.sums).toEqual(recording.sums);
	// A save made here is the native one word by word, so it goes on the same everywhere.
	expect(played.half).toEqual(recording.half);
});

test("the worker loads a native save and gives it back unchanged", async ({
	page,
}) => {
	await open(page);
	const answers = await page.evaluate(
		async ({ url, half }) => {
			const worker = new Worker(url, { type: "module" });
			const types: string[] = [];
			const saved = await new Promise<number[]>((resolve, reject) => {
				worker.onerror = (event) => reject(new Error(event.message));
				worker.onmessage = ({ data }) => {
					types.push(data.type);
					if (data.type === "saved") resolve([...data.data]);
					if (data.type === "failed") reject(new Error(data.message));
				};
				worker.postMessage({ type: "load", data: Int32Array.from(half) });
				worker.postMessage({ type: "load", data: Int32Array.of(1, 2) });
				worker.postMessage({ type: "save", request: 1 });
			});
			worker.terminate();
			return { types, saved };
		},
		{ url: asset(/^worker-.*\.js$/), half: recording.half },
	);
	expect(answers.types).toEqual([
		...["started", "snapshot", "refused"],
		...["snapshot", "saved"],
	]);
	expect(answers.saved).toEqual(recording.half);
});

test("new lands and a match on one of them are the native ones", async ({
	page,
}, info) => {
	test.setTimeout(180_000);
	expect(lands).toHaveLength(48);
	await open(page);
	const url = asset(/^sim-.*\.wasm$/);
	const given = { url, lands, recording: onNewLand };
	const played = await page.evaluate(playLands, given);
	const slowest = `${Math.round(played.slowest)} ms for the slowest land`;
	info.annotations.push({ type: "time", description: slowest });
	expect(played.drawn).toEqual(lands);
	expect(played.loaded).toBe(0);
	expect(played.given).toBe(onNewLand.commands.length);
	expect(firstDivergence(onNewLand.sums, played.sums)).toBeNull();
	expect(played.half).toEqual(onNewLand.half);
});
