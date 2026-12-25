/** What must stay the same while one result folder fills up. */

import { DEVICES, type DeviceName } from "./plan";

export interface DeviceSetup {
	/** Measured GPU. */
	adapter: string;
	monitor: string;
	/** GPU that drives the monitor. */
	monitorAdapter: string;
	width: number;
	height: number;
	hz: number;
}

export interface Session {
	created: string;
	/** Hash of the built page, engines included. */
	buildHash: string;
	devices: Partial<Record<DeviceName, DeviceSetup>>;
}

export const sameSetup = (a: DeviceSetup, b: DeviceSetup): boolean =>
	// Windows may rename a monitor that was plugged in again.
	(["adapter", "monitorAdapter", "width", "height", "hz"] as const).every(
		(key) => a[key] === b[key],
	);

export function assertSameSession(stored: Session, current: Session): void {
	const hint = "Use another folder with --out or measure everything again.";
	if (stored.buildHash !== current.buildHash) {
		throw new Error(`The page changed since the first run. ${hint}`);
	}
	for (const name of DEVICES) {
		const before = stored.devices[name];
		const now = current.devices[name];
		if (before && now && !sameSetup(before, now)) {
			throw new Error(`GPU or monitor of ${name} changed. ${hint}`);
		}
	}
}

/** German lines for the protocol. */
export function sessionNotes(session: Session | null): string[] {
	if (!session) return [];
	return DEVICES.flatMap((name) => {
		const setup = session.devices[name];
		if (!setup) return [];
		const { adapter, monitorAdapter, width, height, hz } = setup;
		const foreign =
			adapter === monitorAdapter
				? ""
				: ` Der Monitor hängt an der anderen GPU (${monitorAdapter}). In der Bildzeit steckt deshalb ein Kopierschritt, in t_B nicht.`;
		return [`${adapter}: Monitor ${width} x ${height}, ${hz} Hz.${foreign}`];
	});
}
