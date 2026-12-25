import { describe, expect, it } from "vitest";
import {
	assertSameSession,
	type Session,
	sessionNotes,
} from "../../benchmarks/run/session";

const session = (): Session => ({
	created: "2026-12-23T18:00:00.000Z",
	buildHash: "abc",
	devices: {
		uhd: {
			adapter: "Intel(R) UHD Graphics",
			monitor: "\\\\.\\DISPLAY1",
			monitorAdapter: "Intel(R) UHD Graphics",
			width: 2560,
			height: 1440,
			hz: 240,
		},
	},
});

describe("measuring session", () => {
	it("continues with the same page and monitor, or with another device", () => {
		expect(() =>
			assertSameSession(session(), { ...session(), created: "later" }),
		).not.toThrow();
		const { uhd } = session().devices;
		const rtx = { ...session(), devices: { rtx: uhd } } as Session;
		expect(() => assertSameSession(session(), rtx)).not.toThrow();
	});

	it("refuses to mix pages or refresh rates in one folder", () => {
		const code = { ...session(), buildHash: "abd" };
		expect(() => assertSameSession(session(), code)).toThrow("page");
		const rate = session();
		if (rate.devices.uhd) rate.devices.uhd.hz = 60;
		expect(() => assertSameSession(session(), rate)).toThrow("uhd");
	});

	it("notes a monitor on the other GPU for the protocol", () => {
		expect(sessionNotes(session()).join()).toContain("240 Hz");
		expect(sessionNotes(session()).join()).not.toContain("Kopierschritt");
		const foreign = session();
		if (foreign.devices.uhd) foreign.devices.uhd.monitorAdapter = "NVIDIA";
		expect(sessionNotes(foreign).join()).toContain("Kopierschritt");
		expect(sessionNotes(null)).toEqual([]);
	});
});
