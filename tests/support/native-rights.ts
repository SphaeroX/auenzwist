/** Matches decided by market rights, played natively by `tests/sim/rights_recording.rs`. */
import { printedBy } from "./native-match";

export interface RightsMatch {
	/** Operands of `sim_new_houses`: seed, difficulty, size, seats and both houses. */
	start: number[];
	/** Step, player, kind, a, b, c, d. */
	commands: number[][];
	/** Step of the save: somebody is about to take a market. */
	savedAt: number;
	/** Step of the victory. */
	last: number;
	half: number[];
	/** Every 100 steps and at the end `sim_checksums`, then `sim_market_rights`. */
	sums: number[][];
}

/** Saves shortly before something happens. */
export interface RightsSaves {
	/** The end of the peace. */
	open: number[];
	/** Victory and defeat by the market rights. */
	won: number[];
	lost: number[];
	/** The fall of the castle of the opponent. */
	stormed: number[];
}

export function rightsMatchesNatively(): RightsMatch[] {
	return JSON.parse(printedBy("rights_recording", "print_matches", "rights"));
}

export function rightsSavesNatively(): RightsSaves {
	return JSON.parse(printedBy("rights_recording", "print_saves", "saves"));
}

/**
 * Plays the match with `sim.wasm`, saves on the way and goes on in a fresh instance. Runs in Node
 * and, sent as text, in a page: use nothing from outside.
 */
export async function rightsMatchOn({
	url,
	match,
}: {
	url: string;
	match: RightsMatch;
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
	let time = 0;
	let half: number[] = [];
	let loaded = Number.NaN;
	let next = 0;
	for (let tick = 0; tick <= match.last; tick++) {
		if (tick > 0) {
			const start = performance.now();
			call("sim_tick");
			time += performance.now() - start;
		}
		if ((tick > 0 && tick % 100 === 0) || tick === match.last) {
			sums.push([...read("sim_checksums"), ...read("sim_market_rights")]);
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
	const mean = time / match.last;
	return { started, loaded, given: next, half, sums, mean };
}
