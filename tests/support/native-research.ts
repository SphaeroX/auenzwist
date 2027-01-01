/** Matches in which both sides study, played natively by `tests/sim/research_recording.rs`. */
import { printedBy } from "./native-match";

export interface ResearchMatch {
	/** Operands of `sim_new_research`: seed, difficulty, size, seats and both houses. */
	start: number[];
	/** Step, player, kind, a, b, c, d. */
	commands: number[][];
	/** Step of the save: the scribes are in the middle of their work. */
	savedAt: number;
	last: number;
	half: number[];
	/** Every 100 steps and at the end `sim_checksums`, then `sim_research`. */
	sums: number[][];
}

export interface ResearchSaves {
	/** Scriptorium with scribes, nothing studied. */
	town: number[];
	/** Two steps of trade known, the third runs. */
	busy: number[];
	/** Shortly before the castle of the opponent falls. */
	storm: number[];
	/** Three squads at the castle, two seconds before the first letter. */
	muster: number[];
}

export function researchMatchesNatively(): ResearchMatch[] {
	return JSON.parse(
		printedBy("research_recording", "print_matches", "research"),
	);
}

export interface TradeMatch extends ResearchMatch {
	/** Tiles where they stand. */
	market: [number, number];
	landing: [number, number];
	/** Tiles per side of the land. */
	size: number;
}

/** Market order, staple and exchange at work, from `tests/sim/research_trade.rs`. */
export function tradeMatchesNatively(): TradeMatch[] {
	return JSON.parse(printedBy("research_trade", "print_matches", "trade"));
}

/** Common marches and charges in the first, set spears in the second: `research_field.rs`. */
export function warMatchesNatively(): ResearchMatch[] {
	return JSON.parse(printedBy("research_field", "print_matches", "war"));
}

export interface WarScene {
	save: number[];
	/** Tiles of the squad under test and of the one it meets. */
	own: [number, number];
	foe: [number, number];
	size: number;
}

/** Riders before archers behind a front, and spearmen. */
export function warScenesNatively(): WarScene[] {
	return JSON.parse(printedBy("research_field", "print_scenes", "scenes"));
}

/** Mending masons, a fallen portcullis and moats at work, from `research_fortress.rs`. */
export function fortressMatchesNatively(): ResearchMatch[] {
	return JSON.parse(
		printedBy("research_fortress", "print_matches", "fortress"),
	);
}

export interface FortressScene {
	save: number[];
	/** Tile of the open gate in the middle of a wall along x. */
	gate: [number, number];
	/** So many pieces stand to each side of it. */
	half: number;
	/** Farthest row before the wall where a moat still belongs. */
	gap: number;
	size: number;
}

/** A wall with an open gate and one damaged piece, all arts of the fortress known. */
export function fortressScenesNatively(): FortressScene[] {
	return JSON.parse(printedBy("research_fortress", "print_scenes", "forts"));
}

export function researchSavesNatively(): ResearchSaves {
	return JSON.parse(printedBy("research_recording", "print_saves", "saves"));
}

/**
 * Plays the match with `sim.wasm`, saves on the way and goes on in a fresh instance. Runs in Node
 * and, sent as text, in a page: use nothing from outside.
 */
export async function researchMatchOn({
	url,
	match,
}: {
	url: string;
	match: ResearchMatch;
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

	const started = call("sim_new_research", ...match.start);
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
			sums.push([...read("sim_checksums"), ...read("sim_research")]);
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
