/**
 * Photographs the probe page: node tests/pages/shoot-world.mjs <folder> [shot,...] [path] [gpu]
 * Starts and ends its own server and browser. `gpu` is a part of the adapter's name.
 */

import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const SHOTS = {
	near: "x=35&y=46.5&zoom=0.98",
	mid: "x=34&y=44&zoom=0.62",
	far: "x=42&y=46&zoom=0.12",
	marks: "x=39&y=47.5&zoom=0.68&marks=1",
	allowed: "x=36&y=51&zoom=0.8&marks=1&allowed=1",
	razed: "x=61&y=58&zoom=0.8&razed=20",
	fallen: "x=62&y=55&zoom=0.62&razed=17",
	fallenNear: "x=62&y=56&zoom=0.85&razed=17",
	garden: "x=28&y=47&zoom=0.85",
	burning: "x=26&y=40&zoom=0.6&burning=1",
	burningTower: "x=39&y=48&zoom=0.7&burning=13",
	bridge: "x=47&y=48&zoom=0.75&angle=25",
	fight: "x=54.5&y=47.8&zoom=0.98&angle=20",
	enemy: "x=62&y=55&zoom=0.62",
	nature: "x=21&y=33&zoom=0.8",
	castle: "x=28&y=40.5&zoom=0.8",
	site: "x=38&y=43&zoom=0.85",
	yard: "x=24&y=44&zoom=0.85",
	west: "x=36&y=44&zoom=0.62&angle=90",
};

const [
	folder = "test-results/world",
	names = "near,mid,far",
	path = "webgl2",
	gpu = "",
	extra = "quality=high",
] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const root = resolve(import.meta.dirname, "../..");
const server = await createServer({
	configFile: false,
	root,
	logLevel: "error",
	server: { port: 0, host: "127.0.0.1", hmr: false, watch: null },
	optimizeDeps: { noDiscovery: true },
});
await server.listen();
const { port } = server.httpServer.address();

const args = [
	"--enable-unsafe-webgpu",
	"--ignore-gpu-blocklist",
	// Otherwise the display sets the pace and the times say nothing.
	"--disable-frame-rate-limit",
	"--disable-gpu-vsync",
];
if (gpu) {
	const { readSystem } = await server.ssrLoadModule(
		"/benchmarks/run/windows.ts",
	);
	const { adapters } = await readSystem();
	const found = adapters.find(({ name }) => name.includes(gpu));
	if (!found) throw new Error(`No GPU "${gpu}"`);
	args.push(`--use-adapter-luid=${found.luid.switchValue}`);
}
const browser = await chromium.launch({
	channel: "chrome",
	headless: true,
	args,
});
try {
	for (const name of names.split(",")) {
		const page = await browser.newPage({
			viewport: { width: 1600, height: 900 },
		});
		page.on("console", (message) => {
			if (message.type() === "error")
				console.log("  console:", message.text().slice(0, 300));
		});
		await page.goto(
			`http://127.0.0.1:${port}/tests/pages/world.html?path=${path}&${extra}&${SHOTS[name]}`,
		);
		await page.waitForFunction(
			() => window.world || window.worldErrors.length > 0,
			null,
			{
				timeout: 90_000,
			},
		);
		await page.waitForTimeout(4000);
		const info = await page.evaluate(() => ({
			...window.world?.info(),
			startMs: Math.round(window.worldStartMs ?? 0),
			errors: window.worldErrors.map((text) => text.slice(0, 1500)),
		}));
		await page.screenshot({
			path: join(folder, `${name}-${path}.jpg`),
			type: "jpeg",
			quality: 88,
		});
		console.log(name, JSON.stringify(info));
		await page.close();
	}
} finally {
	await browser.close();
	await server.close();
}
