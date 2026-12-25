/**
 * New lands natively and as WebAssembly. The reference is computed anew each time, so it never
 * gets older than the generator.
 */
import { printedBy, type Recording } from "./native-match";

/** Seed, size, seats and the checksum of the map. */
export type LandSum = [number, number, number, number];

/** Printed by `tests/sim/land.rs`. */
export function landsNatively(): LandSum[] {
	return JSON.parse(printedBy("land", "print_sums", "lands"));
}

/** A match on the small land for two. Printed by `tests/sim/land_match.rs`. */
export function recordLandNatively(): Recording {
	return JSON.parse(printedBy("land_match", "print_match", "match"));
}

/**
 * Draws the lands and plays the match with `sim.wasm`, saving and loading halfway. Runs in Node
 * and, sent as text, in a page: use nothing from outside.
 */
export async function playLands({
	url,
	lands,
	recording,
}: {
	url: string;
	lands: LandSum[];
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

	/** Longest time for one large land with its match. */
	let slowest = 0;
	const drawn: number[][] = [];
	for (const [seed, size, seats] of lands) {
		const start = performance.now();
		const problem = call("sim_new_on", seed, 0, size, seats);
		slowest = Math.max(slowest, performance.now() - start);
		if (problem !== 0) throw new Error(`no land ${seed} ${size} ${seats}`);
		drawn.push([seed, size, seats, read("sim_checksums")[1] ?? 0]);
	}

	call("sim_new_on", recording.seed, recording.difficulty, 128, 2);
	const last = recording.sums.at(-1)?.[0] ?? 0;
	const sums: number[][] = [];
	let half: number[] = [];
	let loaded = Number.NaN;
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
			call("sim_command", ...(recording.commands[next]?.slice(1) ?? []));
		}
	}
	return { drawn, sums, half, loaded, given: next, slowest };
}
