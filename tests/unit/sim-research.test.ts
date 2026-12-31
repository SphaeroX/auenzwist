/**
 * The exports of `sim.wasm` for research. Needs `npm run build:sim`. The rules behind them are
 * tested in `tests/sim/research_*.rs`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";

type Exports = { memory: WebAssembly.Memory } & Record<
	string,
	(...args: number[]) => number
>;

const wasm = new WebAssembly.Module(readFileSync("src/sim/generated/sim.wasm"));
const RESEARCH = 35;
const NEEDS_SCRIPTORIUM = 53;
const UNKNOWN_TARGET = 12;

let sim: Exports;

const fresh = () =>
	new WebAssembly.Instance(wasm).exports as unknown as Exports;

beforeEach(() => {
	sim = fresh();
});

const read = (name: string) => {
	const pointer = (sim[name]?.() ?? 0) >>> 0;
	const length = sim[`${name}_len`]?.() ?? 0;
	return [...new Int32Array(sim.memory.buffer, pointer, length)];
};

const take = (words: number[], how: "sim_load" | "sim_prove") => {
	const pointer = (sim.sim_load_buffer?.(words.length) ?? 0) >>> 0;
	new Int32Array(sim.memory.buffer, pointer, words.length).set(words);
	return sim[how]?.();
};

const begin = (name: "sim_new_houses" | "sim_new_research") =>
	sim[name]?.(9, 1, 128, 2, 0, 1);

describe("exports for research", () => {
	it("begin a match with research and tell of it", () => {
		expect(sim.sim_has_research?.()).toBe(0);
		expect(begin("sim_new_research")).toBe(0);
		expect(sim.sim_has_research?.()).toBe(1);
		const state = read("sim_research");
		expect(state).toHaveLength(6 + 21);
		expect(state.slice(0, 6)).toEqual([0, -1, 0, 0, 0, -1]);
		// The first step of each way lacks nothing but the scriptorium.
		for (const id of [0, 7, 14]) expect(state[6 + id]).toBe(NEEDS_SCRIPTORIUM);
		expect(sim.sim_command?.(0, RESEARCH, 0, 0, 0, 0)).toBe(NEEDS_SCRIPTORIUM);
		// How it was set up has the same length as ever.
		expect(read("sim_match_setup")).toEqual([9, 1, 128, 2, 0, 1]);
	});

	it("leave a match without research alone", () => {
		expect(begin("sim_new_houses")).toBe(0);
		expect(sim.sim_has_research?.()).toBe(0);
		expect(read("sim_research")).toEqual([]);
		expect(sim.sim_command?.(0, RESEARCH, 0, 0, 0, 0)).toBe(UNKNOWN_TARGET);
	});

	it("name every advance with its price", () => {
		begin("sim_new_research");
		const words = read("sim_research_definitions");
		expect(words.slice(0, 7)).toEqual([1, 21, 5, 22, 1, 13, 2]);
		expect(words).toHaveLength(7 + 21 * 5 + 13);
		expect(words.slice(7, 12)).toEqual([0, 1, -1, 40, 600]);
	});

	it("refuse the same as for a match with houses", () => {
		begin("sim_new_research");
		const before = read("sim_save");
		expect(sim.sim_new_research?.(9, 1, 100, 2, 0, 1)).toBe(1);
		expect(sim.sim_new_research?.(9, 1, 128, 2, 1, 1)).toBe(2);
		expect(sim.sim_new_research?.(9, 1, 128, 2, 0, 4)).toBe(2);
		expect(read("sim_save")).toEqual(before);
	});

	it.each(["sim_load", "sim_prove"] as const)(
		"keep research after %s",
		(how) => {
			begin("sim_new_research");
			for (let tick = 0; tick < 300; tick++) sim.sim_tick?.();
			const save = read("sim_save");
			sim = fresh();
			begin("sim_new_houses");
			expect(take(save, how)).toBe(0);
			expect(sim.sim_has_research?.()).toBe(1);
			expect(read("sim_save")).toEqual(save);
			expect(read("sim_research_definitions")).toHaveLength(7 + 21 * 5 + 13);
		},
	);
});
