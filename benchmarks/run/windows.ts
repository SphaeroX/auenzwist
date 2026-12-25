/**
 * What only Windows knows: adapters, monitors, power, the place of our window and the load
 * per GPU. Research document, section 6.4. Reads only, except for moving our own window.
 */

import { type ChildProcess, execFile, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { promisify } from "node:util";

const run = promisify(execFile);
const POWERSHELL = "powershell.exe";
const LOAD_INTERVAL_SECONDS = 5;

export interface Luid {
	/** For `--use-adapter-luid`. */
	switchValue: string;
	/** As in the instance names of the counter "GPU Engine". */
	key: string;
}

/** `value` is the decimal 64-bit number from the registry. */
export function parseLuid(value: string): Luid {
	const bits = BigInt.asUintN(64, BigInt(value));
	const high = bits >> 32n;
	const low = bits & 0xffff_ffffn;
	const hex = (part: bigint) => `0x${part.toString(16).padStart(8, "0")}`;
	return {
		switchValue: `${BigInt.asIntN(32, high)},${low}`,
		key: `${hex(high)}_${hex(low)}`,
	};
}

export interface Monitor {
	device: string;
	/** Name of the GPU that drives it. */
	adapter: string;
	x: number;
	y: number;
	width: number;
	height: number;
	hz: number;
}

/** Monitor on the measured GPU. Another one only if `allowForeign` is set. */
export function findMonitor(
	monitors: readonly Monitor[],
	adapter: string,
	allowForeign: boolean,
): { monitor: Monitor; foreign: boolean } {
	const own = monitors.find((monitor) => monitor.adapter === adapter);
	if (own) return { monitor: own, foreign: false };
	const other = monitors[0];
	if (!other || !allowForeign) {
		throw new Error(
			`No active monitor is driven by "${adapter}". Turn it on (built-in display: open the lid, extend the desktop) or pass --allow-foreign-monitor; frame times then include a copy between the GPUs.`,
		);
	}
	return { monitor: other, foreign: true };
}

export interface CounterSample {
	path: string;
	value: number;
}

/** Mean 3D load in percent of one process, keyed by `Luid.key`. */
export function averageLoad(
	samples: readonly (readonly CounterSample[])[],
	pid: number,
): Record<string, number> | null {
	const load: Record<string, number> = {};
	for (const { path, value } of samples.flat()) {
		const match =
			/pid_(\d+)_luid_(0x[0-9a-f]+_0x[0-9a-f]+)_.*engtype_3d\)/i.exec(path);
		if (!match || Number(match[1]) !== pid) continue;
		const key = (match[2] as string).toLowerCase();
		load[key] = (load[key] ?? 0) + value / samples.length;
	}
	return Object.keys(load).length > 0 ? load : null;
}

/** Reason why the load does not prove the wanted GPU, or `null`. */
export function checkGpuLoad(
	load: Record<string, number> | null,
	expected: Luid,
): string | null {
	if (!load) return "No GPU load was recorded";
	const own = load[expected.key] ?? 0;
	for (const [key, value] of Object.entries(load)) {
		if (key !== expected.key && value >= own && value > 0) {
			return `The load was on GPU ${key} instead of ${expected.key}`;
		}
	}
	return own > 0 ? null : `No load on GPU ${expected.key}`;
}

/** Declarations for the few Win32 calls. Coordinates are physical pixels. */
const WIN32 = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class Bench {
	[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
	public struct Device {
		public int cb;
		[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName;
		[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceString;
		public int StateFlags;
		[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceID;
		[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceKey;
	}
	[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
	public struct Mode {
		[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName;
		public short SpecVersion, DriverVersion, Size, DriverExtra;
		public int Fields, X, Y, Orientation, FixedOutput;
		public short Color, Duplex, YResolution, TTOption, Collate;
		[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string FormName;
		public short LogPixels;
		public int BitsPerPel, Width, Height, DisplayFlags, Frequency;
		public int ICMMethod, ICMIntent, MediaType, DitherType, Reserved1, Reserved2, PanningWidth, PanningHeight;
	}
	[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
	public struct MonitorInfo {
		public int cb;
		public int L, T, R, B, WL, WT, WR, WB;
		public int Flags;
		[MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName;
	}
	[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplayDevicesW(string name, uint index, ref Device device, uint flags);
	[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplaySettingsW(string name, int mode, ref Mode result);
	[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfoW(IntPtr monitor, ref MonitorInfo info);
	[DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);
	[DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
	[DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int w, int h, uint flags);
	public static List<object[]> Monitors() {
		var list = new List<object[]>();
		for (uint i = 0; i < 64; i++) {
			var d = new Device(); d.cb = Marshal.SizeOf(d);
			if (!EnumDisplayDevicesW(null, i, ref d, 0)) break;
			if ((d.StateFlags & 1) == 0) continue;
			var m = new Mode(); m.Size = (short)Marshal.SizeOf(m);
			if (!EnumDisplaySettingsW(d.DeviceName, -1, ref m)) continue;
			list.Add(new object[] { d.DeviceName, d.DeviceString, m.X, m.Y, m.Width, m.Height, m.Frequency });
		}
		return list;
	}
	public static string Place(IntPtr window, int x, int y, int w, int h) {
		SetThreadDpiAwarenessContext(new IntPtr(-4));
		// Twice, because the first move may change the scaling of the window. Topmost, so that
		// no other window covers the canvas.
		for (int i = 0; i < 2; i++) SetWindowPos(window, new IntPtr(-1), x, y, w, h, 0x0050);
		var info = new MonitorInfo(); info.cb = Marshal.SizeOf(info);
		GetMonitorInfoW(MonitorFromWindow(window, 2), ref info);
		return info.DeviceName;
	}
}
'@
`;

const SYSTEM = `${WIN32}
Add-Type -AssemblyName System.Windows.Forms
$monitors = @([Bench]::Monitors() | ForEach-Object {
	[ordered]@{ device = $_[0]; adapter = $_[1]; x = $_[2]; y = $_[3]; width = $_[4]; height = $_[5]; hz = $_[6] }
})
$adapters = @(Get-ChildItem 'HKLM:\\SOFTWARE\\Microsoft\\DirectX' | ForEach-Object {
	$p = Get-ItemProperty $_.PSPath
	if ($null -ne $p.AdapterLuid) {
		[ordered]@{ name = [string]$p.Description; luid = ([uint64]$p.AdapterLuid).ToString(); lastSeen = ([uint64]($p.LastSeen)).ToString() }
	}
})
[ordered]@{
	monitors = $monitors
	adapters = $adapters
	mains = [System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus.ToString() -eq 'Online'
	os = [System.Environment]::OSVersion.VersionString
} | ConvertTo-Json -Depth 4 -Compress
`;

export interface SystemState {
	monitors: Monitor[];
	adapters: { name: string; luid: Luid }[];
	/** Runs on mains power. */
	mains: boolean;
	os: string;
}

const encode = (script: string) =>
	Buffer.from(script, "utf16le").toString("base64");

const powershellArguments = (script: string) => [
	"-NoProfile",
	"-NonInteractive",
	"-EncodedCommand",
	encode(script),
];

async function powershell(script: string): Promise<unknown> {
	const { stdout } = await run(POWERSHELL, powershellArguments(script), {
		timeout: 60_000,
		windowsHide: true,
	});
	return JSON.parse(stdout);
}

export async function readSystem(): Promise<SystemState> {
	const raw = (await powershell(SYSTEM)) as {
		monitors: Monitor[];
		adapters: { name: string; luid: string; lastSeen: string }[];
		mains: boolean;
		os: string;
	};
	// Old entries of the same GPU stay in the registry. The latest one counts.
	const adapters = [...raw.adapters]
		.sort((a, b) => Number(BigInt(b.lastSeen) - BigInt(a.lastSeen)))
		.map(({ name, luid }) => ({ name, luid: parseLuid(luid) }));
	return { ...raw, adapters };
}

export interface BrowserProcesses {
	gpuPid: number;
	/** Device name of the monitor that shows the window. */
	monitor: string;
}

/**
 * Finds the browser by its profile folder, moves its window to the top left of `monitor`
 * and returns the GPU process.
 */
export async function placeBrowser(
	profile: string,
	monitor: Monitor,
	size: { width: number; height: number },
): Promise<BrowserProcesses> {
	const width = Math.min(size.width, monitor.width);
	const height = Math.min(size.height, monitor.height);
	return (await powershell(`${WIN32}
$needle = '${profile.replaceAll("'", "''")}'
$window = [IntPtr]::Zero
$gpu = $null
for ($i = 0; $i -lt 40; $i++) {
	$own = @(Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($needle) })
	$main = $own | Where-Object { $_.CommandLine -notmatch '--type=' } | Select-Object -First 1
	$gpu = $own | Where-Object { $_.CommandLine -match '--type=gpu-process' } | Select-Object -First 1
	if ($main) { $window = (Get-Process -Id $main.ProcessId).MainWindowHandle }
	if ($gpu -and $window -ne [IntPtr]::Zero) { break }
	Start-Sleep -Milliseconds 250
}
if (-not $gpu -or $window -eq [IntPtr]::Zero) { throw 'Browser window or GPU process not found' }
$name = [Bench]::Place($window, ${monitor.x}, ${monitor.y}, ${width}, ${height})
[ordered]@{ gpuPid = $gpu.ProcessId; monitor = $name } | ConvertTo-Json -Compress
`)) as BrowserProcesses;
}

export interface LoadSampler {
	/** Ends the own helper process and returns everything recorded. */
	stop(): CounterSample[][];
}

/**
 * Samples the load of one process every 5 s and keeps the display awake meanwhile. The helper
 * also ends by itself when the driver is gone.
 */
export function startLoadSampler(pid: number): LoadSampler {
	const script = `
$ProgressPreference = 'SilentlyContinue'
Add-Type -Namespace Bench -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
[void][Bench.Power]::SetThreadExecutionState([uint32]2147483651)
while ($true) {
	Start-Sleep -Seconds ${LOAD_INTERVAL_SECONDS}
	if (-not (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue)) { exit }
	$found = @(Get-Counter -Counter '\\GPU Engine(pid_${pid}_*engtype_3D)\\Utilization Percentage' -ErrorAction SilentlyContinue | ForEach-Object { $_.CounterSamples } | ForEach-Object { [ordered]@{ path = $_.Path; value = $_.CookedValue } })
	[Console]::Out.WriteLine((ConvertTo-Json -InputObject $found -Compress))
}
`;
	const samples: CounterSample[][] = [];
	const child: ChildProcess = spawn(POWERSHELL, powershellArguments(script), {
		stdio: ["ignore", "pipe", "ignore"],
		windowsHide: true,
	});
	if (child.stdout) {
		createInterface({ input: child.stdout }).on("line", (line) => {
			const parsed = JSON.parse(line) as CounterSample[];
			if (parsed.length > 0) samples.push(parsed);
		});
	}
	// Without the helper there are no samples, and the run becomes invalid.
	child.on("error", () => {});
	return {
		stop() {
			child.kill();
			return samples;
		},
	};
}
