/** Conditions a started engine must meet: research document, sections 5 and 6.4, step 1. */

import type { StartInfo } from "../shared/adapter";
import type { BenchmarkParams } from "../shared/params";

/** Prefix of the page error if an engine could not be created at all. */
export const START_FAILED = "Start failed";

/** Reasons why the run does not count. Empty if everything is as requested. */
export function checkStart(params: BenchmarkParams, info: StartInfo): string[] {
	const { active, gpu } = info;
	const errors: string[] = [];
	const expectSame = (name: string, wanted: unknown, found: unknown) => {
		if (wanted !== found) errors.push(`Wrong ${name}: ${found}, not ${wanted}`);
	};
	expectSame("graphics path", params.path, active.path);
	expectSame(
		"size",
		`${params.w} x ${params.h}`,
		`${active.width} x ${active.height}`,
	);
	expectSame("MSAA", params.msaa, active.msaa);
	expectSame("output", params.output, active.output);
	if (params.gpu && !gpu.toLowerCase().includes(params.gpu.toLowerCase())) {
		errors.push(`Wrong GPU: "${gpu}" does not contain "${params.gpu}"`);
	}
	if (info.isFallbackAdapter) errors.push("The GPU is a fallback adapter");
	if (active.shaderDefines?.some((name) => /\bSPECULARTERM\b/.test(name))) {
		errors.push("Specular light is active");
	}
	return errors;
}
