/** What the page sends after a run, and the check of everything that arrives. */

import { isDeepStrictEqual } from "node:util";
import { parseParams } from "../shared/params";
import type { RESULT_SCHEMA, ResultInput } from "../shared/result";
import { paramsQuery } from "./plan";

/** The driver adds the device data and turns this into the result file. */
export interface PageReport extends ResultInput {
	schema: typeof RESULT_SCHEMA;
}

type Check = (value: unknown, name: string) => void;

function fail(name: string, wanted: string): never {
	throw new Error(`Report field "${name}": expected ${wanted}`);
}

const text: Check = (value, name) => {
	if (typeof value !== "string" || value.length > 10_000) fail(name, "text");
};
const finite: Check = (value, name) => {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		fail(name, "a finite number");
	}
};
const amount: Check = (value, name) => {
	finite(value, name);
	if ((value as number) < 0) fail(name, "a number of at least 0");
};
const positive: Check = (value, name) => {
	finite(value, name);
	if ((value as number) <= 0) fail(name, "a positive number");
};
const oneOf =
	(...allowed: unknown[]): Check =>
	(value, name) => {
		if (!allowed.includes(value)) fail(name, allowed.join(" or "));
	};
const orNull =
	(check: Check): Check =>
	(value, name) => {
		if (value !== null) check(value, name);
	};
const listOf =
	(check: Check): Check =>
	(value, name) => {
		if (!Array.isArray(value)) return fail(name, "a list");
		value.forEach((entry, i) => {
			check(entry, `${name}[${i}]`);
		});
	};
/** Exactly the given fields. */
const object =
	(fields: Record<string, Check>): Check =>
	(value, name) => {
		if (typeof value !== "object" || value === null || Array.isArray(value)) {
			return fail(name, "an object");
		}
		for (const key of Object.keys(value)) {
			if (!Object.hasOwn(fields, key)) fail(`${name}.${key}`, "no such field");
		}
		for (const [key, check] of Object.entries(fields)) {
			check((value as Record<string, unknown>)[key], `${name}.${key}`);
		}
	};

/** The page cannot know these. The driver fills them in. */
const unknownToPage = oneOf(null);

const checkFields = object({
	schema: oneOf(1),
	run: text,
	time: (value, name) => {
		text(value, name);
		const date = new Date(value as string);
		if (Number.isNaN(date.getTime()) || date.toISOString() !== value) {
			fail(name, "an ISO 8601 time in UTC");
		}
	},
	params: (value, name) => {
		if (typeof value !== "object" || value === null) fail(name, "an object");
		let parsed: unknown;
		try {
			parsed = parseParams(paramsQuery(value as PageReport["params"]));
		} catch (error) {
			fail(name, `valid parameters (${error})`);
		}
		if (!isDeepStrictEqual(parsed, value)) fail(name, "complete parameters");
	},
	device: object({
		name: text,
		browser: text,
		os: text,
		gpu: text,
		refreshMsBefore: unknownToPage,
		refreshMsAfter: unknownToPage,
		gpuLoad: unknownToPage,
		thermalBefore: unknownToPage,
		thermalAfter: unknownToPage,
		battery: unknownToPage,
	}),
	active: orNull(
		object({
			engineVersion: text,
			path: oneOf("webgpu", "webgl2"),
			webgpuFeatureLevel: oneOf("core", "compatibility", null),
			output: oneOf("srgb", "linear"),
			width: positive,
			height: positive,
			msaa: positive,
			shadowFilter: oneOf("nearest", "bilinear", null),
			shadowSide: oneOf("front", "back", "double", null),
			shadowBias: orNull(finite),
			shaderDefines: orNull(listOf(text)),
		}),
	),
	scene: object({
		near: amount,
		mid: amount,
		far: amount,
		trianglesExpected: amount,
		drawCalls: amount,
	}),
	load: object({
		start: oneOf("first", "repeat"),
		firstFrameMs: orNull(amount),
		totalMs: orNull(amount),
	}),
	memory: object({
		gpuCalculatedBytes: orNull(amount),
		jsBytes: orNull(amount),
		pssBytes: unknownToPage,
	}),
	frames: object({
		dtMs: listOf(positive),
		cpuMs: listOf(amount),
		prepareMs: listOf(amount),
		gpuSpanMs: orNull(listOf(orNull(amount))),
		gpuSumMs: orNull(listOf(orNull(amount))),
	}),
	errors: listOf(text),
});

/** Throws and names the field if `value` is not a complete report of run `run`. */
export function checkReport(value: unknown, run: string): PageReport {
	checkFields(value, "report");
	const report = value as PageReport;
	if (report.run !== run || report.params.run !== run) fail("run", run);
	const { dtMs, cpuMs, prepareMs, gpuSpanMs, gpuSumMs } = report.frames;
	for (const list of [cpuMs, prepareMs, gpuSpanMs, gpuSumMs]) {
		if (list && list.length !== dtMs.length) {
			fail("dtMs", "as many entries as in the other lists");
		}
	}
	return report;
}
