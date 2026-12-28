/** Sieges with every device, fire and bees, begun natively. Printed by `tests/sim/siege_recording.rs`. */
import { printedBy } from "./native-match";

export interface Siege {
	/** The match before the first order. */
	save: number[];
	/** Step, player, kind, a, b, c, d. */
	commands: number[][];
	/** Every 10 steps the checksums, layout of `sim_checksums`, and behind them `sim_siege`. */
	sums: number[][];
}

/** On the small and on the large land. */
export function siegesNatively(): Siege[] {
	return JSON.parse(printedBy("siege_recording", "print_sieges", "sieges"));
}

/** The same with 800 men and a dozen devices. */
export function crowdsNatively(): Siege[] {
	return JSON.parse(printedBy("siege_recording", "print_crowds", "crowds"));
}

/**
 * Goes on with the siege in `sim.wasm`. Runs in Node and, sent as text, in a page: use nothing
 * from outside.
 */
export async function siegeOn({ url, siege }: { url: string; siege: Siege }) {
	const bytes = await (await fetch(url)).arrayBuffer();
	const { instance } = await WebAssembly.instantiate(bytes);
	const sim = instance.exports as unknown as {
		memory: WebAssembly.Memory;
	} & Record<string, (...args: number[]) => number>;
	const call = (name: string, ...args: number[]) =>
		sim[name]?.(...args) ?? Number.NaN;
	const pointer = call("sim_load_buffer", siege.save.length) >>> 0;
	new Int32Array(sim.memory.buffer, pointer, siege.save.length).set(siege.save);
	const loaded = call("sim_load");
	const read = (name: string) => {
		const list = call(name) >>> 0;
		return [...new Int32Array(sim.memory.buffer, list, call(`${name}_len`))];
	};

	const sums: number[][] = [];
	const times: number[] = [];
	const last = siege.sums.at(-1)?.[0] ?? 0;
	let next = 0;
	for (let tick = 0; tick <= last; tick++) {
		if (tick > 0) {
			const start = performance.now();
			call("sim_tick");
			times.push(performance.now() - start);
		}
		if (tick > 0 && tick % 10 === 0) {
			sums.push([...read("sim_checksums"), ...read("sim_siege")]);
		}
		for (; siege.commands[next]?.[0] === tick; next++) {
			call("sim_command", ...(siege.commands[next]?.slice(1) ?? []));
		}
	}
	const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
	return { loaded, sums, given: next, mean, worst: Math.max(...times) };
}
