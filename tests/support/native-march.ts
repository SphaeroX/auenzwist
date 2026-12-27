/** Marches of 800 men, begun natively. Printed by `tests/sim/march_recording.rs`. */
import { printedBy } from "./native-match";

export interface March {
	men: number;
	/** The match before the first order. */
	save: number[];
	/** Step, player, kind, a, b, c, d. */
	commands: number[][];
	/** Checksums every 10 steps, layout of `sim_checksums`. */
	sums: number[][];
}

/** On the small and on the large land. */
export function marchesNatively(): March[] {
	return JSON.parse(printedBy("march_recording", "print_marches", "marches"));
}

/**
 * Goes on with the march in `sim.wasm`. Runs in Node and, sent as text, in a page: use nothing
 * from outside.
 */
export async function marchOn({ url, march }: { url: string; march: March }) {
	const bytes = await (await fetch(url)).arrayBuffer();
	const { instance } = await WebAssembly.instantiate(bytes);
	const sim = instance.exports as unknown as {
		memory: WebAssembly.Memory;
	} & Record<string, (...args: number[]) => number>;
	const call = (name: string, ...args: number[]) =>
		sim[name]?.(...args) ?? Number.NaN;
	const pointer = call("sim_load_buffer", march.save.length) >>> 0;
	new Int32Array(sim.memory.buffer, pointer, march.save.length).set(march.save);
	const loaded = call("sim_load");

	const sums: number[][] = [];
	const times: number[] = [];
	const last = march.sums.at(-1)?.[0] ?? 0;
	let next = 0;
	for (let tick = 0; tick <= last; tick++) {
		if (tick > 0) {
			const start = performance.now();
			call("sim_tick");
			times.push(performance.now() - start);
		}
		if (tick > 0 && tick % 10 === 0) {
			const list = call("sim_checksums") >>> 0;
			const length = call("sim_checksums_len");
			sums.push([...new Int32Array(sim.memory.buffer, list, length)]);
		}
		for (; march.commands[next]?.[0] === tick; next++) {
			call("sim_command", ...(march.commands[next]?.slice(1) ?? []));
		}
	}
	const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
	return { loaded, sums, given: next, mean, worst: Math.max(...times) };
}
