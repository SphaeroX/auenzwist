import { describe, expect, it } from "vitest";
import {
	checkedTarget,
	checkRun,
	findTarget,
	type RunConditions,
} from "../../benchmarks/run/run-check";
import {
	type Monitor,
	parseLuid,
	type SystemState,
} from "../../benchmarks/run/windows";

// Rules: docs/research/Task_03-engine-measurement.md, section 6.4.
const INTEL = "Intel(R) UHD Graphics";
const NVIDIA = "NVIDIA GeForce RTX 4080 Laptop GPU";
const intel = parseLuid("66709");
const nvidia = parseLuid("2010084660");

function system(
	monitor: Partial<Monitor> = {},
	rest: Partial<SystemState> = {},
): SystemState {
	return {
		monitors: [
			{
				device: "DISPLAY1",
				adapter: INTEL,
				x: 0,
				y: 0,
				width: 2560,
				height: 1440,
				hz: 200,
				...monitor,
			},
		],
		adapters: [
			{ name: NVIDIA, luid: nvidia },
			{ name: INTEL, luid: intel },
		],
		mains: true,
		os: "Windows",
		...rest,
	};
}
const target = findTarget("uhd", system(), false);

describe("conditions before a run", () => {
	it("accepts the same state", () => {
		expect(target).toMatchObject({ gpu: "Intel", luid: intel });
		expect(checkedTarget(system(), target, false)).toEqual(target);
	});

	it("takes over a new number of the same GPU", () => {
		const luid = parseLuid("70000");
		const adapters = [{ name: INTEL, luid }];
		expect(checkedTarget(system({}, { adapters }), target, false).luid).toEqual(
			luid,
		);
	});

	it("refuses battery power", () => {
		expect(() =>
			checkedTarget(system({}, { mains: false }), target, false),
		).toThrow("mains");
	});

	it.each([{ hz: 60 }, { width: 1920 }, { height: 1080 }])(
		"refuses a changed monitor: %o",
		(change) => {
			expect(() => checkedTarget(system(change), target, false)).toThrow(
				"changed",
			);
		},
	);

	it("refuses a missing GPU and a monitor on the other GPU", () => {
		expect(() =>
			checkedTarget(system({}, { adapters: [] }), target, false),
		).toThrow("Intel");
		expect(() =>
			checkedTarget(system({ adapter: NVIDIA }), target, false),
		).toThrow(INTEL);
	});
});

describe("conditions of a finished run", () => {
	const fill = (value: number) => Array<number>(300).fill(value);
	const good: RunConditions = {
		series: "H",
		target,
		after: system(),
		allowForeign: false,
		gpuLoad: { [intel.key]: 80, [nvidia.key]: 1 },
		dtMs: fill(15),
		fake: false,
	};
	const check = (change: Partial<RunConditions>) =>
		checkRun({ ...good, ...change });

	it("accepts a good run", () => {
		expect(check({})).toEqual([]);
	});

	it.each<[string, Partial<RunConditions>]>([
		["mains", { after: system({}, { mains: false }) }],
		["Monitor", { after: system({ hz: 60 }) }],
		["GPU", { gpuLoad: { [intel.key]: 1, [nvidia.key]: 80 } }],
		["GPU", { gpuLoad: null }],
		["refresh", { dtMs: fill(7) }],
	])("reports a problem with: %s", (word, change) => {
		const errors = check(change);
		expect(errors).toHaveLength(1);
		expect(errors[0]).toContain(word);
	});

	it("does not ask the empty scene for GPU load", () => {
		expect(check({ series: "T", gpuLoad: null, dtMs: fill(5) })).toEqual([]);
	});

	it("wants the empty scene within 5 % of the monitor", () => {
		const errors = (dt: number) => check({ series: "T", dtMs: fill(dt) });
		expect(errors(5.2)).toEqual([]);
		expect(errors(4.8)).toEqual([]);
		expect(errors(5.3)).toHaveLength(1);
		// A multiple is fine for a scene, but not for the empty one.
		expect(errors(10)).toHaveLength(1);
	});

	it("leaves the times of the stand-in alone and copes with none", () => {
		expect(check({ fake: true, dtMs: fill(7) })).toEqual([]);
		expect(check({ dtMs: [] })).toEqual([]);
	});
});
