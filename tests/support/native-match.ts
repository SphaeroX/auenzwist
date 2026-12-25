/**
 * The same match natively and as WebAssembly. The reference is computed anew each time, so it
 * never gets older than the rules.
 */
import { spawnSync } from "node:child_process";

/** Printed by `tests/sim/recording.rs`. */
export interface Recording {
	seed: number;
	difficulty: number;
	/** Step, player, kind, a, b, c, d. */
	commands: number[][];
	/** Checksums every 100 steps, layout of `sim_checksums`. */
	sums: number[][];
	/** The save after half of the steps. */
	half: number[];
}

/** Position of the fingerprint of the Rust sources in a save. */
export const FINGERPRINT = 4;

/** Starts one ignored Rust test and returns the rest of the line that begins with `label`. */
export function printedBy(file: string, test: string, label: string): string {
	const args = ["test", "--quiet", "--package", "auenzwist-sim"];
	args.push("--test", file, "--", "--ignored", "--nocapture", "--exact", test);
	const run = spawnSync("cargo", args, {
		encoding: "utf8",
		maxBuffer: 64 * 1024 * 1024,
	});
	// The test harness may print something in front of the label.
	const text = run.stdout?.split(`${label} `)[1]?.split(/\r?\n/)[0];
	if (run.status !== 0 || !text) {
		throw new Error(`cargo ${args.join(" ")}: ${run.error ?? run.stderr}`);
	}
	return text;
}

export function recordNatively(): Recording {
	return JSON.parse(printedBy("recording", "print_match", "match"));
}

/**
 * Plays the recorded commands with `sim.wasm`. Halfway it saves and goes on in a fresh instance
 * that has loaded the save. Runs in Node and, sent as text, in a page: use nothing from outside.
 */
export async function playAgain({
	url,
	recording,
}: {
	url: string;
	recording: Recording;
}) {
	const bytes = await (await fetch(url)).arrayBuffer();
	const wasm = await WebAssembly.compile(bytes);
	const begin = async () => {
		const { exports } = await WebAssembly.instantiate(wasm);
		return exports as unknown as {
			memory: WebAssembly.Memory;
		} & Record<string, (...args: number[]) => number>;
	};
	let sim = await begin();
	const call = (name: string, ...args: number[]) =>
		sim[name]?.(...args) ?? Number.NaN;
	const read = (name: string) => {
		const pointer = call(name) >>> 0;
		const length = call(`${name}_len`);
		return [...new Int32Array(sim.memory.buffer, pointer, length)];
	};

	call("sim_new", recording.seed, recording.difficulty);
	const last = recording.sums.at(-1)?.[0] ?? 0;
	const sums: number[][] = [];
	let half: number[] = [];
	let loaded = Number.NaN;
	let refused = 0;
	let next = 0;
	for (let tick = 0; tick <= last; tick++) {
		if (tick > 0) call("sim_tick");
		if (tick > 0 && tick % 100 === 0) sums.push(read("sim_checksums"));
		if (tick === last / 2) {
			half = read("sim_save");
			sim = await begin();
			const pointer = call("sim_load_buffer", half.length) >>> 0;
			new Int32Array(sim.memory.buffer, pointer, half.length).set(half);
			loaded = call("sim_load");
		}
		for (; recording.commands[next]?.[0] === tick; next++) {
			const command = recording.commands[next]?.slice(1) ?? [];
			if (call("sim_command", ...command) !== 0) refused++;
		}
	}
	const imports = WebAssembly.Module.imports(wasm).length;
	return { sums, half, loaded, refused, given: next, imports };
}
