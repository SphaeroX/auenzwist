/** Which conditions of the laptop make a run invalid: research document, section 6.4. */

import { followsRefresh, smallestCommonStep } from "./decision";
import type { DeviceName } from "./plan";
import { type DeviceSetup, sameSetup } from "./session";
import {
	checkGpuLoad,
	findMonitor,
	type Luid,
	type Monitor,
	type SystemState,
} from "./windows";

/** Part of the GPU name in Windows and in the browser. */
const GPU_NAME: Record<DeviceName, string> = { uhd: "Intel", rtx: "NVIDIA" };
/** The measured empty scene must match the rate Windows reports. */
const REFRESH_TOLERANCE = 0.05;
const NO_MAINS = "The laptop is not on mains power";

export interface Target {
	device: DeviceName;
	gpu: string;
	luid: Luid;
	monitor: Monitor;
	os: string;
	setup: DeviceSetup;
}

export function findTarget(
	device: DeviceName,
	system: SystemState,
	allowForeign: boolean,
): Target {
	const gpu = GPU_NAME[device];
	const adapter = system.adapters.find(({ name }) => name.includes(gpu));
	if (!adapter) throw new Error(`Windows lists no GPU named "${gpu}"`);
	const { monitor } = findMonitor(system.monitors, adapter.name, allowForeign);
	const { width, height, hz } = monitor;
	return {
		device,
		gpu,
		luid: adapter.luid,
		monitor,
		os: system.os,
		setup: {
			adapter: adapter.name,
			monitor: monitor.device,
			monitorAdapter: monitor.adapter,
			width,
			height,
			hz,
		},
	};
}

export function assertMains({ mains }: SystemState): void {
	if (!mains) throw new Error(NO_MAINS);
}

/** Refuses conditions that would spoil every further run. */
export function checkedTarget(
	system: SystemState,
	known: Target,
	allowForeign: boolean,
): Target {
	assertMains(system);
	const now = findTarget(known.device, system, allowForeign);
	if (!sameSetup(now.setup, known.setup)) {
		throw new Error("GPU, monitor or refresh rate changed");
	}
	return now;
}

export interface RunConditions {
	/** Series of the run id. `T` is the empty scene. */
	series: string;
	/** State before the run. */
	target: Target;
	after: SystemState;
	allowForeign: boolean;
	gpuLoad: Record<string, number> | null;
	dtMs: readonly number[];
	/** Try-out with the stand-in engine. Its times are worthless, so T0 may be off. */
	fake: boolean;
}

/** Reasons why a finished run does not count. */
export function checkRun(conditions: RunConditions): string[] {
	const { series, target, after, gpuLoad, dtMs, fake } = conditions;
	const errors: string[] = [];
	if (!after.mains) errors.push(NO_MAINS);
	const now = findTarget(target.device, after, conditions.allowForeign);
	if (!sameSetup(now.setup, target.setup)) {
		errors.push("Monitor or refresh rate changed during the run");
	}
	// The empty scene hardly loads the GPU. There the name check has to do.
	if (series !== "T") {
		const problem = checkGpuLoad(gpuLoad, target.luid);
		if (problem) errors.push(problem);
	}
	if (fake || dtMs.length === 0) return errors;

	const refreshMs = 1000 / target.setup.hz;
	if (series !== "T") {
		if (!followsRefresh(dtMs, refreshMs)) {
			errors.push(
				`The frame times do not fit the refresh interval of ${refreshMs.toFixed(2)} ms`,
			);
		}
		return errors;
	}
	const measured = smallestCommonStep(dtMs);
	if (Math.abs(measured / refreshMs - 1) > REFRESH_TOLERANCE) {
		errors.push(
			`The empty scene took ${measured.toFixed(2)} ms, the monitor ${refreshMs.toFixed(2)} ms. Is it switched off or asleep?`,
		);
	}
	return errors;
}
