/**
 * Measuring page. Loads exactly one engine adapter and performs one run as described in the
 * research document, section 6.4. States in `<html data-state>`: running, frozen, done, failed.
 */

import { checkDrawCalls } from "./run/draw-call-check";
import { type FrameTimes, measureFrames } from "./run/frame-loop";
import { alignGpuTimes, createGpuProbe } from "./run/gpu-probe";
import type { PageReport } from "./run/report";
import { checkStart, START_FAILED } from "./run/start-check";
import type {
	DrawCallCounts,
	EngineAdapter,
	EngineModule,
} from "./shared/adapter";
import {
	countVisibleBuildings,
	expectedTriangles,
	levelCounts,
} from "./shared/expectations";
import { sumMemory } from "./shared/memory";
import {
	type BenchmarkParams,
	type EngineName,
	parseParams,
} from "./shared/params";
import { RESULT_SCHEMA } from "./shared/result";
import { createSceneData } from "./shared/scene-data";

declare global {
	/** For the still image comparison and for manual checks. */
	var benchmarkReport: PageReport | undefined;
	/** Counts of the last image. The report only holds the total. */
	var benchmarkCalls: DrawCallCounts | undefined;
}

const ADAPTERS = import.meta.glob<{ engineModule: EngineModule }>([
	"./three/adapter.ts",
	"./babylon/adapter.ts",
]);

async function loadEngine(engine: EngineName): Promise<EngineModule> {
	if (import.meta.env.MODE === "fake") {
		return (await import("./run/fake-adapter")).createFakeModule(engine);
	}
	const load = ADAPTERS[`./${engine}/adapter.ts`];
	if (!load) throw new Error(`There is no adapter for ${engine}`);
	return (await load()).engineModule;
}

const nextFrame = () =>
	new Promise<number>((resolve) => requestAnimationFrame(resolve));
const setState = (state: string) => {
	document.documentElement.dataset.state = state;
};

function emptyReport(params: BenchmarkParams, errors: string[]): PageReport {
	const { near, mid, far } = levelCounts(params);
	return {
		schema: RESULT_SCHEMA,
		run: params.run ?? "",
		time: new Date().toISOString(),
		params,
		device: {
			name: "",
			browser: navigator.userAgent,
			os: "",
			gpu: "",
			refreshMsBefore: null,
			refreshMsAfter: null,
			gpuLoad: null,
			thermalBefore: null,
			thermalAfter: null,
			battery: null,
		},
		active: null,
		scene: { near, mid, far, trianglesExpected: 0, drawCalls: 0 },
		load: { start: "first", firstFrameMs: null, totalMs: null },
		memory: { gpuCalculatedBytes: null, jsBytes: null, pssBytes: null },
		frames: {
			dtMs: [],
			cpuMs: [],
			prepareMs: [],
			gpuSpanMs: null,
			gpuSumMs: null,
		},
		errors,
	};
}

/** Collects everything that makes a run invalid. */
function watchErrors(): string[] {
	const errors: string[] = [];
	const report = console.error;
	console.error = (...values: unknown[]) => {
		errors.push(`Console: ${values.map(String).join(" ")}`);
		report.apply(console, values);
	};
	addEventListener("error", (event) => {
		errors.push(`Page: ${event.message}`);
	});
	addEventListener("unhandledrejection", (event) => {
		errors.push(`Page: ${event.reason}`);
	});
	const checkVisible = () => {
		if (document.visibilityState !== "visible") {
			errors.push("The page was hidden");
		}
	};
	document.addEventListener("visibilitychange", checkVisible);
	checkVisible();
	return errors;
}

async function perform(report: PageReport): Promise<void> {
	const { params, errors } = report;
	const engine = await loadEngine(params.engine);
	const data = createSceneData(params, engine.colorSpace);
	const canvas = document.querySelector<HTMLCanvasElement>("#view");
	if (!canvas) throw new Error("No canvas");

	const adapter: EngineAdapter = engine.create({
		canvas,
		data,
		params,
		onError: (message) => errors.push(`Engine: ${message}`),
	});
	addEventListener("pagehide", () => adapter.dispose());

	const prepare = (image: number) => {
		if (params.scene === "full") data.frame.update(image);
	};
	const firstImage = params.freeze ?? 0;
	prepare(firstImage);
	try {
		const info = await adapter.start();
		report.active = info.active;
		report.device.gpu = info.gpu;
		errors.push(...checkStart(params, info));
	} catch (error) {
		errors.push(`${START_FAILED}: ${error}`);
	}
	if (errors.length > 0) return;

	// One canvas pixel per screen pixel, whatever the scaling of the monitor is.
	canvas.style.width = `${params.w / devicePixelRatio}px`;
	canvas.style.height = `${params.h / devicePixelRatio}px`;

	const firstStart = performance.now();
	adapter.render(firstImage);
	await nextFrame();
	report.load.totalMs = performance.now();
	report.load.firstFrameMs = report.load.totalMs - firstStart;

	if (params.freeze === null) {
		await measure(report, adapter, prepare);
	} else {
		// Drawn again in every image, so that a screenshot always finds a picture.
		const repeat = () => {
			adapter.render(firstImage);
			requestAnimationFrame(repeat);
		};
		repeat();
		await nextFrame();
		await nextFrame();
	}

	const calls = adapter.drawCalls();
	globalThis.benchmarkCalls = calls;
	const visibleBuildings =
		params.buildings === "single"
			? countVisibleBuildings(data.buildings, data.frame.camera)
			: undefined;
	report.scene.drawCalls = calls.total;
	report.scene.trianglesExpected = expectedTriangles(
		params,
		visibleBuildings,
	).total;
	// The stand-in engine draws something else.
	if (import.meta.env.MODE !== "fake") {
		errors.push(...checkDrawCalls(params, calls, visibleBuildings));
	}
	report.memory.gpuCalculatedBytes = sumMemory(adapter.gpuMemory());
}

async function measure(
	report: PageReport,
	adapter: EngineAdapter,
	prepare: (image: number) => void,
): Promise<void> {
	const { params, errors, frames } = report;
	const probe = params.timer ? createGpuProbe(adapter.graphics()) : null;
	const times: FrameTimes = await measureFrames({
		warmSeconds: params.warm,
		minSeconds: params.dur,
		clock: {
			now: () => performance.now(),
			requestFrame: (callback) => requestAnimationFrame(callback),
		},
		prepare,
		draw: (image) => adapter.render(image),
		beforeDraw: (sample) => {
			if (sample !== null) probe?.beginFrame(sample);
		},
		afterDraw: (sample) => {
			if (sample !== null) probe?.endFrame();
		},
		aborted: () => errors.length > 0,
	});
	if (times.dtMs.some((dt) => dt <= 0)) {
		errors.push("Two images had the same time stamp");
		return;
	}
	Object.assign(frames, times);
	if (probe?.supported) {
		const samples = await probe.finish();
		Object.assign(
			frames,
			alignGpuTimes(samples, times.dtMs.length, params.path),
		);
	}
	probe?.dispose();
}

async function main(): Promise<void> {
	setState("running");
	const status = document.querySelector("#status");
	const errors = watchErrors();
	let state = "failed";
	try {
		const params = parseParams(location.search);
		const report = emptyReport(params, errors);
		globalThis.benchmarkReport = report;
		try {
			await perform(report);
		} catch (error) {
			errors.push(`Page: ${error}`);
		}
		// Runs of the driver have an id. Without one the page only shows the result.
		if (params.run && params.freeze === null) {
			const response = await fetch("/results", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(report),
			});
			if (!response.ok) throw new Error(await response.text());
		}
		if (errors.length === 0) {
			state = params.freeze === null ? "done" : "frozen";
		}
	} catch (error) {
		errors.push(String(error));
	}
	if (status) {
		const { frames, ...rest } = globalThis.benchmarkReport ?? { errors };
		const images = frames?.dtMs.length ?? 0;
		status.textContent = JSON.stringify({ images, ...rest }, null, 2);
	}
	setState(state);
}

void main();
