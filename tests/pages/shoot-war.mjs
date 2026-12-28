/**
 * Photographs a probe page and counts its work:
 * node tests/pages/shoot-war.mjs <folder> <name>:<page>?<query> ... [--gpu=Intel] [--size=1440x900] [--root=<other checkout>]
 * Prints the time of an image, its draw calls and triangles. Own server and browser, both ended.
 */

import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const options = Object.fromEntries(
	process.argv
		.filter((part) => part.startsWith("--"))
		.map((part) => part.slice(2).split("=")),
);
const [folder, ...shots] = process.argv
	.slice(2)
	.filter((part) => !part.startsWith("--"));
mkdirSync(folder, { recursive: true });
const own = resolve(import.meta.dirname, "../..");
const start = (root) =>
	createServer({
		configFile: false,
		root,
		logLevel: "error",
		server: {
			port: 0,
			host: "127.0.0.1",
			hmr: false,
			watch: null,
			fs: { strict: false },
		},
		optimizeDeps: { noDiscovery: true },
	});
const server = await start(options.root ? resolve(options.root) : own);
await server.listen();
const { port } = server.httpServer.address();
const args = [
	"--enable-unsafe-webgpu",
	"--ignore-gpu-blocklist",
	"--disable-frame-rate-limit",
	"--disable-gpu-vsync",
];
if (options.gpu) {
	const { readSystem } = await server.ssrLoadModule(
		"/benchmarks/run/windows.ts",
	);
	const { adapters } = await readSystem();
	const found = adapters.find(({ name }) => name.includes(options.gpu));
	if (!found) throw new Error(`No GPU "${options.gpu}"`);
	args.push(`--use-adapter-luid=${found.luid.switchValue}`);
}
/** Counts what WebGL2 draws. */
const count = () => {
	window.drawn = { calls: 0, triangles: 0 };
	const { prototype } = WebGL2RenderingContext;
	for (const name of ["drawElements", "drawElementsInstanced"]) {
		const draw = prototype[name];
		prototype[name] = function (...values) {
			window.drawn.calls++;
			window.drawn.triangles += (values[1] / 3) * (values[4] ?? 1);
			return draw.apply(this, values);
		};
	}
};
const [width, height] = (options.size ?? "1440x900").split("x").map(Number);
const browser = await chromium.launch({
	channel: "chrome",
	headless: true,
	args,
});
try {
	for (const shot of shots) {
		const at = shot.indexOf(":");
		const page = await browser.newPage({ viewport: { width, height } });
		await page.addInitScript(count);
		page.on("console", (message) => {
			if (message.type() === "error") console.log("  console:", message.text());
		});
		await page.goto(
			`http://127.0.0.1:${port}/tests/pages/${shot.slice(at + 1)}`,
		);
		await page.waitForFunction(
			() => window.world || window.worldErrors.length > 0,
			null,
			{ timeout: 90_000 },
		);
		await page.waitForTimeout(Number(options.wait ?? 4000));
		const result = await page.evaluate(async () => {
			const frames = 120;
			window.drawn.calls = window.drawn.triangles = 0;
			const begin = performance.now();
			for (let i = 0; i < frames; i++) {
				await new Promise((done) => requestAnimationFrame(done));
			}
			return {
				...window.world?.info(),
				ms: +((performance.now() - begin) / frames).toFixed(2),
				calls: Math.round(window.drawn.calls / frames),
				triangles: Math.round(window.drawn.triangles / frames),
				errors: window.worldErrors.map((text) => text.slice(0, 800)),
			};
		});
		const name = shot.slice(0, at);
		await page.screenshot({
			path: join(folder, `${name}.jpg`),
			type: "jpeg",
			quality: 90,
		});
		console.log(name, JSON.stringify(result));
		await page.close();
	}
} finally {
	await browser.close();
	await server.close();
}
