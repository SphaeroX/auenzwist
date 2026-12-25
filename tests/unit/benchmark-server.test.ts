import { request } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { checkReport, type PageReport } from "../../benchmarks/run/report";
import { type BenchmarkServer, startServer } from "../../benchmarks/run/server";
import { parseParams } from "../../benchmarks/shared/params";

const run = "H-uhd-three-webgpu-800-1";

function report(): PageReport {
	return {
		schema: 1,
		run,
		time: "2026-12-23T18:00:00.000Z",
		params: parseParams(`?engine=three&path=webgpu&run=${run}`),
		device: {
			name: "",
			browser: "",
			os: "",
			gpu: "Intel(R) UHD Graphics",
			refreshMsBefore: null,
			refreshMsAfter: null,
			gpuLoad: null,
			thermalBefore: null,
			thermalAfter: null,
			battery: null,
		},
		active: {
			engineVersion: "0.188.0",
			path: "webgpu",
			webgpuFeatureLevel: "core",
			output: "srgb",
			width: 1600,
			height: 900,
			msaa: 1,
			shadowFilter: "nearest",
			shadowSide: "front",
			shadowBias: 0.001,
			shaderDefines: null,
		},
		scene: {
			near: 40,
			mid: 160,
			far: 600,
			trianglesExpected: 1_532_768,
			drawCalls: 19,
		},
		load: { start: "first", firstFrameMs: 20, totalMs: 900 },
		memory: { gpuCalculatedBytes: 1000, jsBytes: null, pssBytes: null },
		frames: {
			dtMs: [10, 10],
			cpuMs: [1, 0],
			prepareMs: [0.1, 0],
			gpuSpanMs: [3, null],
			gpuSumMs: null,
		},
		errors: [],
	};
}

describe("report check", () => {
	it("accepts a report and a failed start", () => {
		expect(checkReport(JSON.parse(JSON.stringify(report())), run)).toEqual(
			report(),
		);
		const failed = {
			...report(),
			active: null,
			frames: { ...report().frames, dtMs: [], cpuMs: [], prepareMs: [] },
			errors: ["no adapter"],
		};
		failed.frames.gpuSpanMs = null;
		expect(checkReport(failed, run).errors).toEqual(["no adapter"]);
	});

	const broken = (change: (value: Record<string, object>) => void): unknown => {
		const value = JSON.parse(JSON.stringify(report()));
		change(value);
		return value;
	};
	it.each<[string, unknown]>([
		["report", null],
		["report", []],
		["schema", broken((v) => Object.assign(v, { schema: 2 }))],
		["run", broken((v) => Object.assign(v, { run: "../x" }))],
		["run", broken((v) => Object.assign(v, { run: run.replace("H", "G") }))],
		["extra", broken((v) => Object.assign(v, { extra: 1 }))],
		["time", broken((v) => Object.assign(v, { time: "today" }))],
		["errors", broken((v) => Object.assign(v, { errors: [1] }))],
		["params", broken((v) => Object.assign(v.params as object, { n: 801 }))],
		["dtMs", broken((v) => Object.assign(v.frames as object, { dtMs: [1] }))],
		[
			"dtMs",
			broken((v) => Object.assign(v.frames as object, { dtMs: [1, 0] })),
		],
		[
			"cpuMs",
			broken((v) => Object.assign(v.frames as object, { cpuMs: [1, -1] })),
		],
		[
			"gpuSpanMs",
			broken((v) => Object.assign(v.frames as object, { gpuSpanMs: ["1", 2] })),
		],
		[
			"drawCalls",
			broken((v) => Object.assign(v.scene as object, { drawCalls: "9" })),
		],
		[
			"path",
			broken((v) => Object.assign(v.active as object, { path: "webgl" })),
		],
	])("rejects a wrong %s", (field, value) => {
		expect(() => checkReport(value, run)).toThrow(field);
	});
});

describe("measurement server", () => {
	let server: BenchmarkServer | null = null;
	const files = new Map([
		["/index.html", Buffer.from("<!doctype html>")],
		["/assets/main.js", Buffer.from("1")],
	]);
	const start = async () => {
		server = await startServer(files);
		return server;
	};
	afterEach(async () => {
		await server?.close();
		server = null;
	});
	const post = (url: string, body: string, headers = {}) =>
		fetch(`${url}/results`, {
			method: "POST",
			body,
			headers: { "content-type": "application/json", origin: url, ...headers },
		});

	it("listens on 127.0.0.1 and isolates the page", async () => {
		const { url } = await start();
		expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
		const response = await fetch(`${url}/index.html?engine=three`);
		expect(response.status).toBe(200);
		expect(response.headers.get("content-type")).toContain("text/html");
		expect(response.headers.get("cross-origin-opener-policy")).toBe(
			"same-origin",
		);
		expect(response.headers.get("cross-origin-embedder-policy")).toBe(
			"require-corp",
		);
		// Nothing may come from a CDN.
		expect(response.headers.get("content-security-policy")).toContain(
			"default-src 'self'",
		);
		const script = await fetch(`${url}/assets/main.js`);
		expect(script.headers.get("content-type")).toContain("text/javascript");
	});

	it("serves nothing but the given files", async () => {
		const { url } = await start();
		for (const path of [
			"/",
			"/package.json",
			"/%2e%2e/package.json",
			"/results",
		]) {
			expect((await fetch(url + path)).status).toBe(404);
		}
		expect((await fetch(`${url}/index.html`, { method: "PUT" })).status).toBe(
			405,
		);
	});

	it("hands over the expected report exactly once", async () => {
		const { url, expectReport } = await start();
		const received = expectReport(run, 5000);
		expect((await post(url, JSON.stringify(report()))).status).toBe(204);
		expect(await received).toEqual(report());
		expect((await post(url, JSON.stringify(report()))).status).toBe(409);
	});

	it("rejects broken and foreign posts and keeps waiting", async () => {
		const { url, expectReport } = await start();
		const received = expectReport(run, 5000);
		const body = JSON.stringify(report());
		expect((await post(url, "{")).status).toBe(400);
		expect((await post(url, "{}")).status).toBe(400);
		expect((await post(url, body, { origin: "http://evil.test" })).status).toBe(
			403,
		);
		expect(
			(await post(url, body, { "content-type": "text/plain" })).status,
		).toBe(415);
		expect((await post(url, body)).status).toBe(204);
		await received;
	});

	it("rejects a foreign host name", async () => {
		const { url } = await start();
		const status = await new Promise((resolve, reject) => {
			request(`${url}/index.html`, { headers: { host: "evil.test" } }, (r) => {
				r.resume();
				resolve(r.statusCode);
			})
				.on("error", reject)
				.end();
		});
		expect(status).toBe(403);
	});

	it("limits the size of a report", async () => {
		const { url, expectReport } = await start();
		const received = expectReport(run, 50).catch((error: Error) => error);
		const status = await post(url, " ".repeat(17 * 2 ** 20)).then(
			(response) => response.status,
			() => 413,
		);
		expect(status).toBe(413);
		expect(await received).toBeInstanceOf(Error);
	});

	it("gives up after the timeout", async () => {
		const { expectReport } = await start();
		await expect(expectReport(run, 20)).rejects.toThrow(run);
	});
});
