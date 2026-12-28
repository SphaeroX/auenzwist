/** Battles of 420 men of all kinds, begun natively. Printed by `tests/sim/war_recording.rs`. */
import { printedBy } from "./native-match";

export interface Battle {
	men: number;
	/** The match before the first order. */
	save: number[];
	/** Step, player, kind, a, b, c, d. */
	commands: number[][];
	/** Every 10 steps the checksums, layout of `sim_checksums`, and behind them `sim_war`. */
	sums: number[][];
}

/** On the small and on the large land. */
export function battlesNatively(): Battle[] {
	return JSON.parse(printedBy("war_recording", "print_battles", "battles"));
}

/**
 * Goes on with the battle in `sim.wasm`. Runs in Node and, sent as text, in a page: use nothing
 * from outside.
 */
export async function battleOn({
	url,
	battle,
}: {
	url: string;
	battle: Battle;
}) {
	const bytes = await (await fetch(url)).arrayBuffer();
	const { instance } = await WebAssembly.instantiate(bytes);
	const sim = instance.exports as unknown as {
		memory: WebAssembly.Memory;
	} & Record<string, (...args: number[]) => number>;
	const call = (name: string, ...args: number[]) =>
		sim[name]?.(...args) ?? Number.NaN;
	const pointer = call("sim_load_buffer", battle.save.length) >>> 0;
	new Int32Array(sim.memory.buffer, pointer, battle.save.length).set(
		battle.save,
	);
	const loaded = call("sim_load");
	const read = (name: string) => {
		const list = call(name) >>> 0;
		return [...new Int32Array(sim.memory.buffer, list, call(`${name}_len`))];
	};

	const sums: number[][] = [];
	const times: number[] = [];
	const last = battle.sums.at(-1)?.[0] ?? 0;
	let next = 0;
	for (let tick = 0; tick <= last; tick++) {
		if (tick > 0) {
			const start = performance.now();
			call("sim_tick");
			times.push(performance.now() - start);
		}
		if (tick > 0 && tick % 10 === 0) {
			sums.push([...read("sim_checksums"), ...read("sim_war")]);
		}
		for (; battle.commands[next]?.[0] === tick; next++) {
			call("sim_command", ...(battle.commands[next]?.slice(1) ?? []));
		}
	}
	const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
	return { loaded, sums, given: next, mean, worst: Math.max(...times) };
}
