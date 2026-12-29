/** Towns of the computer, built natively. Printed by `tests/sim/town_recording.rs`. */
import { printedBy } from "./native-match";

export interface Town {
	size: number;
	/** Where the save begins. */
	minute: number;
	save: number[];
	/** Every 10 steps the checksums, the plan of the computer and the kind of its goal. */
	sums: number[][];
}

export function townsNatively(): Town[] {
	return JSON.parse(printedBy("town_recording", "print_towns", "towns"));
}

/**
 * Goes on with the town in `sim.wasm`. Runs in a page, sent as text: use nothing from outside.
 * The times are of whole steps in which the computer decides, so more than it takes itself.
 */
export async function townOn({ url, town }: { url: string; town: Town }) {
	const bytes = await (await fetch(url)).arrayBuffer();
	const { instance } = await WebAssembly.instantiate(bytes);
	const sim = instance.exports as unknown as {
		memory: WebAssembly.Memory;
	} & Record<string, (...args: number[]) => number>;
	const call = (name: string, ...args: number[]) =>
		sim[name]?.(...args) ?? Number.NaN;
	const pointer = call("sim_load_buffer", town.save.length) >>> 0;
	new Int32Array(sim.memory.buffer, pointer, town.save.length).set(town.save);
	const loaded = call("sim_load");
	const read = (name: string) => {
		const list = call(name) >>> 0;
		return [...new Int32Array(sim.memory.buffer, list, call(`${name}_len`))];
	};
	const sums: number[][] = [];
	const all: number[] = [];
	const deciding: number[] = [];
	for (let tick = 1; tick <= town.sums.length * 10; tick++) {
		const start = performance.now();
		call("sim_tick");
		const time = performance.now() - start;
		all.push(time);
		if (tick % 10 !== 0) continue;
		deciding.push(time);
		const plan = read("sim_town_plan");
		sums.push([...read("sim_checksums"), ...plan, plan[9] ?? Number.NaN]);
	}
	const mean = (times: number[]) =>
		times.reduce((sum, time) => sum + time, 0) / times.length;
	return {
		loaded,
		sums,
		mean: mean(all),
		deciding: mean(deciding),
		worst: Math.max(...all),
	};
}
