/**
 * Measuring scene with the real engines on the real GPUs. Runs in the projects
 * `benchmark-uhd` and `benchmark-rtx` only. Numbers and limits come from
 * docs/research/Task_03-engine-measurement.md, sections 6.1 and 6.7.
 */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test as base, expect, type Page } from "@playwright/test";
import { buildMeasuringPage } from "../../benchmarks/run/page-build";
import { RESULTS } from "../../benchmarks/run/paths";
import type { PageReport } from "../../benchmarks/run/report";
import { startServer } from "../../benchmarks/run/server";
import {
	maskDifference,
	meanColorDifference,
	toMask,
} from "../../benchmarks/run/still-comparison";
import { readSystem } from "../../benchmarks/run/windows";
import type { DrawCallCounts } from "../../benchmarks/shared/adapter";

interface WorkerFixtures {
	/** Part of the GPU name, set by the project. */
	gpu: string;
	/** Number of this GPU for Chrome, new after every start of Windows. `null` without it. */
	luid: string | null;
	origin: string;
}

const test = base.extend<object, WorkerFixtures>({
	gpu: ["", { scope: "worker", option: true }],
	luid: [
		async ({ gpu }, use) => {
			const { adapters } =
				process.platform === "win32" ? await readSystem() : { adapters: [] };
			const adapter = adapters.find(({ name }) => name.includes(gpu));
			await use(adapter?.luid.switchValue ?? null);
		},
		{ scope: "worker" },
	],
	// Chrome picks the GPU at its start.
	launchOptions: [
		async ({ luid }, use) => {
			await use({ args: luid === null ? [] : [`--use-adapter-luid=${luid}`] });
		},
		{ scope: "worker" },
	],
	origin: [
		// biome-ignore lint/correctness/noEmptyPattern: Playwright demands a pattern here.
		async ({}, use) => {
			const { files } = await buildMeasuringPage(false);
			const server = await startServer(files);
			await use(server.url);
			await server.close();
		},
		{ scope: "worker", timeout: 60_000 },
	],
});

const COMBINATIONS = [
	{ engine: "three", path: "webgpu" },
	{ engine: "three", path: "webgl2" },
	{ engine: "babylon", path: "webgpu" },
	{ engine: "babylon", path: "webgl2" },
] as const;
type Combination = (typeof COMBINATIONS)[number];
const nameOf = ({ engine, path }: Combination) => `${engine}-${path}`;

test.describe.configure({ timeout: 120_000 });
test.use({ viewport: { width: 1700, height: 1000 }, deviceScaleFactor: 1 });

// Not in a worker fixture: a skip there lets the remaining tests pass without running.
test.beforeEach(({ gpu, luid }) => {
	test.skip(luid === null, `This computer has no GPU named ${gpu}`);
});

interface Opened {
	state: string | undefined;
	report: PageReport;
	calls: DrawCallCounts | undefined;
	consoleErrors: string[];
}

/** What the page asked the graphics interface for, in order. */
interface GraphicsLog {
	/** Index counts of all indexed draw calls, with the page time in ms. */
	draws: { indices: number; time: number }[];
	alphaModes: (string | undefined)[];
}

declare global {
	var graphicsLog: GraphicsLog;
}

/** Records draw calls below the engines. Needed before the page loads. */
async function recordGraphics(page: Page): Promise<void> {
	await page.addInitScript(() => {
		const log: GraphicsLog = { draws: [], alphaModes: [] };
		globalThis.graphicsLog = log;
		const wrap = (
			target: object,
			name: string,
			before: (args: unknown[]) => void,
		) => {
			const original = Reflect.get(target, name);
			Reflect.set(target, name, function (this: unknown, ...args: unknown[]) {
				before(args);
				return Reflect.apply(original, this, args);
			});
		};
		const draw = (indices: unknown) => {
			log.draws.push({ indices: Number(indices), time: performance.now() });
		};
		const gl = WebGL2RenderingContext.prototype;
		wrap(gl, "drawElements", (args) => draw(args[1]));
		wrap(gl, "drawElementsInstanced", (args) => draw(args[1]));
		wrap(GPURenderPassEncoder.prototype, "drawIndexed", (args) => {
			draw(args[0]);
		});
		wrap(GPUCanvasContext.prototype, "configure", ([options]) => {
			log.alphaModes.push((options as GPUCanvasConfiguration).alphaMode);
		});
	});
}

/** Opens one image or one short measurement and waits for its end. */
async function open(
	page: Page,
	origin: string,
	{ engine, path }: Combination,
	{ freeze = 6, ...options }: Record<string, string | number>,
): Promise<Opened> {
	const consoleErrors: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") consoleErrors.push(message.text());
	});
	page.on("pageerror", (error) => consoleErrors.push(error.message));
	const query = new URLSearchParams({ engine, path });
	if (freeze !== "") query.set("freeze", String(freeze));
	for (const [name, value] of Object.entries(options)) {
		query.set(name, String(value));
	}
	await page.goto(`${origin}/index.html?${query}`);
	await page.waitForFunction(() =>
		["frozen", "done", "failed"].includes(
			document.documentElement.dataset.state ?? "",
		),
	);
	const result = await page.evaluate(() => ({
		state: document.documentElement.dataset.state,
		report: globalThis.benchmarkReport as PageReport,
		calls: globalThis.benchmarkCalls,
	}));
	return { ...result, consoleErrors };
}

interface Still {
	rgba: Uint8Array;
	/** Half size, for the result folder. */
	small: Buffer;
}

/** What the browser shows. The browser itself decodes the picture. */
async function takeStill(page: Page): Promise<Still> {
	const png = await page.locator("#view").screenshot();
	const decoded = await page.evaluate(async (source) => {
		const response = await fetch(`data:image/png;base64,${source}`);
		const image = await createImageBitmap(await response.blob());
		const draw = (width: number, height: number) => {
			const canvas = document.createElement("canvas");
			canvas.width = width;
			canvas.height = height;
			const context = canvas.getContext("2d");
			if (!context) throw new Error("No 2D canvas");
			context.drawImage(image, 0, 0, width, height);
			return { canvas, context };
		};
		const { width, height } = image;
		const { data } = draw(width, height).context.getImageData(
			0,
			0,
			width,
			height,
		);
		let binary = "";
		for (let i = 0; i < data.length; i += 32768) {
			binary += String.fromCharCode(...data.subarray(i, i + 32768));
		}
		const { canvas } = draw(width / 2, height / 2);
		return {
			width,
			height,
			rgba: btoa(binary),
			small: canvas.toDataURL("image/jpeg", 0.85).split(",")[1] as string,
		};
	}, png.toString("base64"));
	expect([decoded.width, decoded.height]).toEqual([1600, 900]);
	return {
		rgba: Uint8Array.from(Buffer.from(decoded.rgba, "base64")),
		small: Buffer.from(decoded.small, "base64"),
	};
}

for (const combination of COMBINATIONS) {
	const { engine, path } = combination;
	const outputPass = engine === "three" ? 1 : 0;

	// Draw calls: 9 + 8, 10 + 8 and 10 + 8. Three.js adds its output pass with one triangle.
	for (const [n, calls, triangles] of [
		[200, 17, 1_352_768],
		[800, 18, 1_532_768],
		[2000, 18, 1_892_768],
	] as const) {
		test(`${nameOf(combination)} draws ${n} figures`, async ({
			page,
			origin,
			gpu,
		}) => {
			const run = await open(page, origin, combination, { n, gpu });
			expect(run.report.errors).toEqual([]);
			expect(run.consoleErrors).toEqual([]);
			expect(run.state).toBe("frozen");
			expect(run.report.active).toMatchObject({
				path,
				width: 1600,
				height: 900,
				msaa: 1,
				output: "srgb",
				shadowFilter: "nearest",
				shadowSide: "front",
			});
			expect(run.report.device.gpu.toLowerCase()).toContain(gpu.toLowerCase());
			expect(run.calls?.total).toBe(calls + outputPass);
			expect(run.calls?.triangles).toBe(triangles + outputPass);
		});
	}

	test(`${nameOf(combination)} draws in the agreed order`, async ({
		page,
		origin,
	}) => {
		await recordGraphics(page);
		const run = await open(page, origin, combination, {});
		expect(run.report.errors).toEqual([]);
		const { draws, alphaModes } = await page.evaluate(() => graphicsLog);

		// Section 6.1: three indices per triangle. Six building types, figures from near to
		// far, terrain last. The shadow pass comes first and leaves out far figures and terrain.
		const casters = [...Array(6).fill(1800), 18_000, 4500];
		const image = [...casters, ...casters, 900, 98_304];
		expect(draws.length % image.length).toBe(0);
		expect(draws.slice(0, image.length).map((d) => d.indices)).toEqual(image);
		expect(draws.slice(-image.length).map((d) => d.indices)).toEqual(image);

		// Section 6.4, step 2: one image inside the start, the next one is timed.
		const loaded = run.report.load.totalMs as number;
		const before = draws.filter(({ time }) => time <= loaded);
		expect(before).toHaveLength(2 * image.length);

		if (path === "webgpu") {
			expect(new Set(alphaModes)).toEqual(new Set(["opaque"]));
		}
	});

	test(`${nameOf(combination)} measures every image`, async ({
		page,
		origin,
	}) => {
		const run = await open(page, origin, combination, {
			freeze: "",
			warm: 0,
			dur: 1,
			timer: 1,
		});
		expect(run.report.errors).toEqual([]);
		expect(run.state).toBe("done");
		const { dtMs, cpuMs, prepareMs, gpuSpanMs, gpuSumMs } = run.report.frames;
		// Section 6.4, step 4: at least 300 images, unless 30 s are over.
		expect(dtMs.length).toBeGreaterThan(0);
		if (dtMs.length < 300) {
			expect(dtMs.reduce((sum, dt) => sum + dt, 0)).toBeGreaterThan(29_000);
		}
		expect(cpuMs).toHaveLength(dtMs.length);
		expect(prepareMs).toHaveLength(dtMs.length);
		expect(cpuMs.every((cpu, i) => cpu >= (prepareMs[i] as number))).toBe(true);
		expect(gpuSpanMs).toHaveLength(dtMs.length);
		const spans = gpuSpanMs?.filter((value) => value !== null) ?? [];
		expect(spans.length).toBeGreaterThan(0.75 * dtMs.length);
		expect(Math.max(...spans)).toBeGreaterThan(0);
		if (path === "webgpu") expect(gpuSumMs).toHaveLength(dtMs.length);
		else expect(gpuSumMs).toBeNull();
	});

	test(`${nameOf(combination)} refuses another graphics path`, async ({
		page,
		origin,
	}) => {
		await page.addInitScript((blocked) => {
			if (blocked === "webgpu") {
				Object.defineProperty(navigator, "gpu", { value: undefined });
				return;
			}
			const original = HTMLCanvasElement.prototype.getContext;
			HTMLCanvasElement.prototype.getContext = function (
				this: HTMLCanvasElement,
				type: string,
				...rest: unknown[]
			) {
				return type === "webgl2"
					? null
					: Reflect.apply(original, this, [type, ...rest]);
			} as typeof original;
		}, path);
		const run = await open(page, origin, combination, {});
		expect(run.state).toBe("failed");
		expect(run.report.errors.join("\n")).toContain("Start failed");
	});

	test(`${nameOf(combination)} refuses another GPU`, async ({
		page,
		origin,
		gpu,
	}) => {
		const other = gpu === "Intel" ? "NVIDIA" : "Intel";
		const run = await open(page, origin, combination, { gpu: other });
		expect(run.state).toBe("failed");
		expect(run.report.errors.join("\n")).toContain("Wrong GPU");
	});

	test(`${nameOf(combination)} moves the shadows`, async ({ page, origin }) => {
		const masks: Uint8Array[] = [];
		for (const freeze of [6, 18]) {
			const run = await open(page, origin, combination, {
				freeze,
				mask: "shadow",
			});
			expect(run.report.errors).toEqual([]);
			masks.push(toMask((await takeStill(page)).rgba));
		}
		const [before, after] = masks as [Uint8Array, Uint8Array];
		expect(maskDifference(before, after)).toBeGreaterThan(0);
	});
}

test("ends a measurement when the page is covered", async ({
	page,
	origin,
}) => {
	await page.addInitScript(() => {
		const check = () => {
			if (graphicsLog.draws.length < 1000) {
				requestAnimationFrame(check);
				return;
			}
			Object.defineProperty(document, "visibilityState", { value: "hidden" });
			document.dispatchEvent(new Event("visibilitychange"));
		};
		requestAnimationFrame(check);
	});
	await recordGraphics(page);
	const run = await open(
		page,
		origin,
		{ engine: "three", path: "webgl2" },
		{ freeze: "", warm: 0, dur: 12 },
	);
	expect(run.state).toBe("failed");
	expect(run.report.errors).toEqual(["The page was hidden"]);
	// 1000 draw calls are about 55 images; a complete run has at least 300.
	expect(run.report.frames.dtMs.length).toBeGreaterThan(0);
	expect(run.report.frames.dtMs.length).toBeLessThan(200);
});

for (const { mask, limit } of [
	{ mask: "figures", limit: 0.02 },
	{ mask: "shadow", limit: 0.05 },
	// Reported without a limit: Babylon.js lights in another color space.
	{ mask: "", limit: null },
]) {
	test(`still images agree: ${mask || "scene"}`, async ({
		page,
		origin,
		gpu,
	}, testInfo) => {
		const stills: { name: string; rgba: Uint8Array }[] = [];
		for (const combination of COMBINATIONS) {
			const run = await open(page, origin, combination, { mask, gpu });
			expect(run.report.errors).toEqual([]);
			const { rgba, small } = await takeStill(page);
			const name = nameOf(combination);
			stills.push({ name, rgba });

			const folder = join(RESULTS, "stills");
			const file = join(
				folder,
				`${testInfo.project.name.replace("benchmark-", "")}-${name}-${mask || "scene"}.jpg`,
			);
			// Existing pictures only change with --update-snapshots.
			if (testInfo.config.updateSnapshots === "all" || !existsSync(file)) {
				await mkdir(folder, { recursive: true });
				await writeFile(file, small);
			}
		}
		for (const [i, a] of stills.entries()) {
			for (const b of stills.slice(i + 1)) {
				const difference =
					limit === null
						? meanColorDifference(a.rgba, b.rgba)
						: maskDifference(toMask(a.rgba), toMask(b.rgba));
				const pair = `${a.name} / ${b.name}`;
				testInfo.annotations.push({
					type: pair,
					description: String(difference),
				});
				if (limit !== null) {
					expect.soft(difference, pair).toBeLessThanOrEqual(limit);
				}
			}
		}
	});
}
