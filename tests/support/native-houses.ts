/** Matches with houses and an answered letter, played natively by `tests/sim/houses_recording.rs`. */
import { printedBy } from "./native-match";

export interface HouseMatch {
	/** Operands of `sim_new_houses`: seed, difficulty, size, seats and both houses. */
	start: number[];
	/** Step, player, kind, a, b, c, d. */
	commands: number[][];
	/** Step of the save: the letter is answered and the peace still holds. */
	savedAt: number;
	half: number[];
	/** Every 100 steps `sim_checksums`, then `sim_feud_letter` and `sim_houses`. */
	sums: number[][];
}

export function houseMatchesNatively(): HouseMatch[] {
	return JSON.parse(printedBy("houses_recording", "print_matches", "houses"));
}

/**
 * Plays the match with `sim.wasm`, saves in the peace and goes on in a fresh instance. Runs in
 * Node and, sent as text, in a page: use nothing from outside.
 */
export async function houseMatchOn({
	url,
	match,
}: {
	url: string;
	match: HouseMatch;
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

	const started = call("sim_new_houses", ...match.start);
	const sums: number[][] = [];
	const times: number[] = [];
	let half: number[] = [];
	let loaded = Number.NaN;
	let next = 0;
	for (let tick = 0; tick <= match.sums.length * 100; tick++) {
		if (tick > 0) {
			const start = performance.now();
			call("sim_tick");
			times.push(performance.now() - start);
		}
		if (tick > 0 && tick % 100 === 0) {
			const letter = [...read("sim_feud_letter"), ...read("sim_houses")];
			sums.push([...read("sim_checksums"), ...letter]);
		}
		if (tick === match.savedAt) {
			half = read("sim_save");
			sim = await begin();
			const pointer = call("sim_load_buffer", half.length) >>> 0;
			new Int32Array(sim.memory.buffer, pointer, half.length).set(half);
			loaded = call("sim_load");
		}
		for (; match.commands[next]?.[0] === tick; next++) {
			call("sim_command", ...(match.commands[next]?.slice(1) ?? []));
		}
	}
	const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
	const worst = Math.max(...times);
	return { started, loaded, given: next, half, sums, mean, worst };
}
