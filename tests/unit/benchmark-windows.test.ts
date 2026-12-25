import { describe, expect, it } from "vitest";
import {
	averageLoad,
	checkGpuLoad,
	findMonitor,
	type Monitor,
	parseLuid,
} from "../../benchmarks/run/windows";

const intel = parseLuid("66709");
const nvidia = parseLuid("2010084660");

describe("adapter LUID", () => {
	// Registry values and counter names read on the laptop on 23.12.2026.
	it("matches the browser switch and the counter name", () => {
		expect(intel).toEqual({
			switchValue: "0,66709",
			key: "0x00000000_0x00010495",
		});
		expect(nvidia.key).toBe("0x00000000_0x77cf7534");
	});

	it("splits the high part", () => {
		expect(parseLuid("4294967297")).toEqual({
			switchValue: "1,1",
			key: "0x00000001_0x00000001",
		});
	});
});

describe("GPU load", () => {
	const path = (pid: number, luid: string, engine: string) =>
		`\\\\pc\\gpu engine(pid_${pid}_luid_${luid}_phys_0_eng_0_engtype_${engine})\\utilization percentage`;

	it("averages the 3D load of the own GPU process per adapter", () => {
		const samples = [
			[
				{ path: path(7, intel.key, "3d"), value: 40 },
				{ path: path(7, intel.key, "copy"), value: 9 },
				{ path: path(8, nvidia.key, "3d"), value: 99 },
			],
			[
				{ path: path(7, intel.key, "3D"), value: 60 },
				{ path: path(7, nvidia.key, "3d"), value: 2 },
			],
		];
		expect(averageLoad(samples, 7)).toEqual({
			[intel.key]: 50,
			[nvidia.key]: 1,
		});
		expect(averageLoad([], 7)).toBeNull();
	});

	it("rejects load on the wrong adapter and missing evidence", () => {
		expect(
			checkGpuLoad({ [intel.key]: 50, [nvidia.key]: 1 }, intel),
		).toBeNull();
		expect(checkGpuLoad({ [intel.key]: 1, [nvidia.key]: 50 }, intel)).toContain(
			nvidia.key,
		);
		expect(checkGpuLoad({ [nvidia.key]: 50 }, intel)).not.toBeNull();
		expect(checkGpuLoad(null, intel)).not.toBeNull();
		expect(checkGpuLoad({ [intel.key]: 0 }, intel)).not.toBeNull();
	});
});

describe("monitor choice", () => {
	const monitor = (adapter: string, x: number): Monitor => ({
		device: "\\\\.\\DISPLAY1",
		adapter,
		x,
		y: 0,
		width: 2560,
		height: 1440,
		hz: 240,
	});
	const own = monitor("Intel(R) UHD Graphics", 3440);
	const foreign = monitor("NVIDIA GeForce RTX 4080 Laptop GPU", 0);

	it("takes the monitor driven by the measured GPU", () => {
		expect(findMonitor([foreign, own], own.adapter, false)).toEqual({
			monitor: own,
			foreign: false,
		});
	});

	it("uses a foreign monitor only on request", () => {
		expect(() => findMonitor([foreign], own.adapter, false)).toThrow(
			"Intel(R) UHD Graphics",
		);
		expect(findMonitor([foreign], own.adapter, true)).toEqual({
			monitor: foreign,
			foreign: true,
		});
	});
});
