/** `npm run bench`: measures on this Windows laptop in a visible Chrome window. */

import { existsSync } from "node:fs";
import { rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { type BrowserContext, chromium, type Page } from "@playwright/test";
import { ENGINES, type EngineName } from "../shared/params";
import {
	type BenchmarkResult,
	createResult,
	type DeviceInfo,
} from "../shared/result";
import { withProfile } from "./browser-profile";
import { isOpen, runCampaign } from "./campaign";
import { buildMeasuringPage } from "./page-build";
import { RESULTS, readJson, SESSION_FILE } from "./paths";
import {
	createPlan,
	DEVICES,
	type DeviceName,
	type PlannedRound,
	type PlannedRun,
	parseRunId,
	runQuery,
	SERIES,
	type SeriesName,
} from "./plan";
import type { PageReport } from "./report";
import {
	assertMains,
	checkedTarget,
	checkRun,
	findTarget,
	type Target,
} from "./run-check";
import { type BenchmarkServer, startServer } from "./server";
import { assertSameSession, type Session } from "./session";
import { openStore, type ResultStore } from "./store";
import {
	averageLoad,
	type Luid,
	placeBrowser,
	readSystem,
	startLoadSampler,
} from "./windows";

/** Outer size in physical pixels. Leaves room for the browser bars around 1600 x 900. */
const WINDOW = { width: 1900, height: 1300 };
const PAUSE_MS = 5000;
/** Loading, 30 s limit of the measurement and reading the GPU queries. */
const EXTRA_TIMEOUT_MS = 90_000;
const MEMORY_TIMEOUT_MS = 25_000;
/** Start, engine setup, checks and pause of one run, only for the estimate. */
const OVERHEAD_SECONDS = 15;
function launchChrome(profile: string, luid: Luid): Promise<BrowserContext> {
	return chromium.launchPersistentContext(profile, {
		channel: "chrome",
		headless: false,
		viewport: null,
		chromiumSandbox: true,
		// Ctrl+C is handled in `main`. Playwright would exit before the profile is deleted.
		handleSIGINT: false,
		// A covered window must report itself as hidden, so that the run becomes invalid.
		ignoreDefaultArgs: ["--disable-backgrounding-occluded-windows"],
		args: [
			`--use-adapter-luid=${luid.switchValue}`,
			"--enable-webgpu-developer-features",
		],
	});
}

/** `null` if the browser does not answer in time. */
function measureJsMemory(page: Page): Promise<number | null> {
	return page.evaluate(async (timeout) => {
		const memory = performance as Performance & {
			measureUserAgentSpecificMemory?(): Promise<{ bytes: number }>;
		};
		const limit = new Promise<null>((done) =>
			setTimeout(() => done(null), timeout),
		);
		const bytes = memory
			.measureUserAgentSpecificMemory?.()
			.then((result) => result.bytes);
		return (await Promise.race([bytes, limit])) ?? null;
	}, MEMORY_TIMEOUT_MS);
}

/** Stands in for a page that never reported. */
function lostReport(run: PlannedRun, id: string, reason: string): PageReport {
	return {
		schema: 1,
		run: id,
		time: new Date().toISOString(),
		params: { ...run.params, run: id },
		device: {
			name: "",
			browser: "",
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
		scene: { near: 0, mid: 0, far: 0, trianglesExpected: 0, drawCalls: 0 },
		load: { start: "first", firstFrameMs: null, totalMs: null },
		memory: { gpuCalculatedBytes: null, jsBytes: null, pssBytes: null },
		frames: {
			dtMs: [],
			cpuMs: [],
			prepareMs: [],
			gpuSpanMs: null,
			gpuSumMs: null,
		},
		errors: [reason],
	};
}

function finish(
	report: PageReport,
	device: Partial<DeviceInfo>,
	errors: readonly string[],
): BenchmarkResult {
	const { schema: _schema, ...input } = report;
	return createResult({
		...input,
		device: { ...input.device, ...device },
		errors: [...new Set([...input.errors, ...errors])],
	});
}

interface RunOptions {
	server: BenchmarkServer;
	allowForeign: boolean;
	/** Try-out with the stand-in engine. Its times are worthless, so T0 may be off. */
	fake: boolean;
	/** Ctrl+C. The interrupted run is not stored and does not count as an attempt. */
	signal: AbortSignal;
}

async function executeRun(
	run: PlannedRun,
	known: Target,
	{ server, allowForeign, fake, signal }: RunOptions,
): Promise<BenchmarkResult[]> {
	signal.throwIfAborted();
	const target = checkedTarget(await readSystem(), known, allowForeign);
	const series = parseRunId(run.id)?.series ?? "";
	const errors: string[] = [];
	const reports: PageReport[] = [];
	let browserVersion = "";
	let gpuLoad: Record<string, number> | null = null;
	const measure = async (context: BrowserContext, profile: string) => {
		const page = context.pages()[0] ?? (await context.newPage());
		page.on("pageerror", (error) => errors.push(`Page: ${error.message}`));
		page.on("crash", () => errors.push("The page crashed"));
		page.on("console", (message) => {
			if (message.type() === "error") {
				errors.push(`Console: ${message.text()}`);
			}
		});
		const devtools = await context.newCDPSession(page);
		browserVersion = (await devtools.send("Browser.getVersion")).product;
		await devtools.detach();

		const { gpuPid, monitor } = await placeBrowser(
			profile,
			target.monitor,
			WINDOW,
		);
		if (monitor !== target.monitor.device) {
			throw new Error(`The window is on ${monitor}`);
		}

		const visit = async (id: string, planned: PlannedRun) => {
			const { warm, dur } = planned.params;
			const timeout = (warm + dur) * 1000 + EXTRA_TIMEOUT_MS;
			const report = server.expectReport(id, timeout);
			const url = `${server.url}/index.html${runQuery(planned, target.gpu, id)}`;
			const [received] = await Promise.all([report, page.goto(url)]);
			return received;
		};

		const sampler = startLoadSampler(gpuPid);
		try {
			reports.push(await visit(run.id, run));
		} finally {
			gpuLoad = averageLoad(sampler.stop(), gpuPid);
		}
		const first = reports[0] as PageReport;
		// Slow, and the same in every run of a combination.
		if (series === "H" && run.id.endsWith("-1") && errors.length === 0) {
			first.memory.jsBytes = await measureJsMemory(page);
		}
		if (run.repeatId && errors.length === 0) {
			const short = { ...run, params: { ...run.params, warm: 0, dur: 1 } };
			const repeated = await visit(run.repeatId, short);
			reports.push({
				...repeated,
				load: { ...repeated.load, start: "repeat" },
			});
		}
	};
	try {
		await withProfile({
			signal,
			launch: (profile) => launchChrome(profile, target.luid),
			use: measure,
		});
	} catch (error) {
		signal.throwIfAborted();
		errors.push(`Driver: ${error instanceof Error ? error.message : error}`);
	}
	if (reports.length === 0) {
		reports.push(lostReport(run, run.id, "The page did not report"));
	}

	const after = await readSystem();
	errors.push(
		...checkRun({
			series,
			target,
			after,
			allowForeign,
			gpuLoad,
			dtMs: reports[0]?.frames.dtMs ?? [],
			fake,
		}),
	);
	const refreshAfter = findTarget(target.device, after, allowForeign).setup.hz;
	await sleep(PAUSE_MS, undefined, { signal });
	return reports.map((report, index) =>
		finish(
			report,
			{
				name: `laptop-${target.device}`,
				browser: browserVersion,
				os: target.os,
				refreshMsBefore: 1000 / target.setup.hz,
				refreshMsAfter: 1000 / refreshAfter,
				gpuLoad: index === 0 ? gpuLoad : null,
			},
			errors,
		),
	);
}

function printPlan(plan: readonly PlannedRound[], store: ResultStore | null) {
	let open = 0;
	let seconds = 0;
	for (const { device, round, runs } of plan) {
		console.log(`\n${device}, round ${round}`);
		for (const run of runs) {
			const waiting = store ? isOpen(store, run.id) : true;
			if (waiting) {
				open++;
				seconds += run.params.warm + run.params.dur + OVERHEAD_SECONDS;
			}
			const repeat = run.repeatId ? ` + ${run.repeatId}` : "";
			console.log(`  ${waiting ? "open" : "done"}  ${run.id}${repeat}`);
		}
	}
	console.log(
		`\n${open} open runs, very roughly ${Math.ceil(seconds / 60)} minutes`,
	);
}

/** Short runs for the stand-in engine. Long enough for one sample of the GPU load. */
function shorten(plan: readonly PlannedRound[]): PlannedRound[] {
	return plan.map((round) => ({
		...round,
		runs: round.runs.map((run) => ({
			...run,
			params: { ...run.params, warm: 1, dur: 9 },
		})),
	}));
}

function chosen<T extends string>(
	text: string,
	allowed: readonly T[],
	name: string,
): T[] {
	return text.split(",").map((part) => {
		const match = allowed.find((value) => value === part);
		if (!match) throw new Error(`--${name}: "${part}" is not in ${allowed}`);
		return match;
	});
}

export async function main(args: string[]): Promise<void> {
	const { values } = parseArgs({
		args,
		options: {
			device: { type: "string", default: DEVICES.join(",") },
			series: { type: "string", default: "H,G,E,L,M" },
			"ladder-engine": { type: "string" },
			out: { type: "string" },
			"allow-foreign-monitor": { type: "boolean", default: false },
			"dry-run": { type: "boolean", default: false },
			fake: { type: "boolean", default: false },
		},
	});
	const devices: DeviceName[] = chosen(values.device, DEVICES, "device");
	const series: SeriesName[] = chosen(values.series, SERIES, "series");
	const ladder = values["ladder-engine"];
	const ladderEngine: EngineName | undefined = ladder
		? chosen(ladder, ENGINES, "ladder-engine")[0]
		: undefined;
	const fake = values.fake;
	const out = resolve(values.out ?? RESULTS);
	if (fake && out === RESULTS) {
		throw new Error("--fake needs its own folder with --out");
	}
	const allowForeign = values["allow-foreign-monitor"];

	const complete = createPlan({ devices, series, ladderEngine });
	const plan = fake ? shorten(complete) : complete;
	if (values["dry-run"]) {
		printPlan(plan, existsSync(out) ? await openStore(out) : null);
		return;
	}
	if (process.platform !== "win32") throw new Error("Only works on Windows");
	if (!fake) {
		for (const engine of ENGINES) {
			if (!existsSync(`benchmarks/${engine}/adapter.ts`)) {
				throw new Error(`There is no adapter for ${engine}`);
			}
		}
	}

	const system = await readSystem();
	assertMains(system);
	const targets = new Map(
		devices.map((device) => [device, findTarget(device, system, allowForeign)]),
	);
	const { files, hash } = await buildMeasuringPage(fake);
	const session: Session = {
		created: new Date().toISOString(),
		buildHash: hash,
		devices: Object.fromEntries(
			[...targets].map(([device, { setup }]) => [device, setup]),
		),
	};
	const store = await openStore(out);
	const stored = await readJson<Session>(out, SESSION_FILE);
	if (stored) assertSameSession(stored, session);
	const merged: Session = stored
		? { ...stored, devices: { ...session.devices, ...stored.devices } }
		: session;
	const sessionPath = join(out, SESSION_FILE);
	await writeFile(`${sessionPath}.tmp`, JSON.stringify(merged));
	await rename(`${sessionPath}.tmp`, sessionPath);

	const interruption = new AbortController();
	const interrupt = () => {
		console.log("Interrupted, closing the browser");
		interruption.abort(new Error("Interrupted. The next call goes on here."));
	};
	// Only once: a second Ctrl+C ends the process at once.
	process.once("SIGINT", interrupt);
	const server = await startServer(files);
	try {
		await runCampaign({
			plan,
			store,
			log: (message) => console.log(message),
			execute: (run, round) =>
				executeRun(run, targets.get(round.device) as Target, {
					server,
					allowForeign,
					fake,
					signal: interruption.signal,
				}),
		});
	} finally {
		process.off("SIGINT", interrupt);
		await server.close();
	}
	printPlan(plan, store);
}
