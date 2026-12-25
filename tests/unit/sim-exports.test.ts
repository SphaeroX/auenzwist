/**
 * The exports of `sim.wasm` for saving, checksums and commands with a target step.
 * Needs `npm run build:sim`. The logic behind them is tested in `tests/sim/`.
 */
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";

type Exports = { memory: WebAssembly.Memory } & Record<
	string,
	(...args: number[]) => number
>;

const wasm = new WebAssembly.Module(readFileSync("src/sim/generated/sim.wasm"));
const SET_PRIORITY = 3;
const SURRENDER = 12;

let sim: Exports;

beforeEach(() => {
	sim = new WebAssembly.Instance(wasm).exports as unknown as Exports;
});

const read = (name: string) => {
	const pointer = (sim[name]?.() ?? 0) >>> 0;
	const length = sim[`${name}_len`]?.() ?? 0;
	return new Int32Array(sim.memory.buffer, pointer, length).slice();
};

const run = (ticks: number) => {
	for (let tick = 0; tick < ticks; tick++) sim.sim_tick?.();
};

const load = (words: Int32Array) => {
	const pointer = (sim.sim_load_buffer?.(words.length) ?? 0) >>> 0;
	expect(pointer).toBeGreaterThan(0);
	new Int32Array(sim.memory.buffer, pointer, words.length).set(words);
	return sim.sim_load?.();
};

describe("exports of the simulation", () => {
	it("load a match with its map into a fresh instance", () => {
		sim.sim_new?.(5, 2);
		run(900);
		const save = read("sim_save");
		const map = read("sim_map");
		expect([save[0], save[1]]).toEqual([1313166657, 1]);
		run(300);
		const later = read("sim_checksums");
		expect(later).toHaveLength(9);
		expect(later[0]).toBe(1200);

		sim = new WebAssembly.Instance(wasm).exports as unknown as Exports;
		sim.sim_new?.(6, 0);
		expect(read("sim_map")).not.toEqual(map);
		expect(load(save)).toBe(0);
		expect(read("sim_map")).toEqual(map);
		expect(read("sim_save")).toEqual(save);
		run(300);
		expect(read("sim_checksums")).toEqual(later);
	});

	it("keep the running match when a save is refused", () => {
		sim.sim_new?.(5, 1);
		run(50);
		const save = read("sim_save");
		expect(load(new Int32Array([1, 2, 3]))).toBe(1);
		expect(load(save.with(1, 7))).toBe(2);
		expect(load(save.with(save.length - 1, 99))).toBe(5);
		expect(load(save.slice(0, -1))).toBe(5);
		expect(read("sim_save")).toEqual(save);
		// Without a new buffer there is nothing to load.
		expect(sim.sim_load?.()).toBe(1);
	});

	it("give no room for something larger than any save", () => {
		const before = sim.memory.buffer.byteLength;
		expect(sim.sim_load_buffer?.(-1)).toBe(0);
		expect(sim.sim_load_buffer?.(2 ** 22 + 1)).toBe(0);
		expect(sim.sim_load?.()).toBe(1);
		expect(sim.memory.buffer.byteLength).toBe(before);
	});

	it("carry out a scheduled command at its step", () => {
		const schedule = (tick: number, number: number, kind: number) =>
			sim.sim_schedule?.(tick, 0, number, kind, 1, 1, 0, 0);
		expect(schedule(5, 0, SURRENDER)).toBe(5);
		sim.sim_new?.(5, 0);
		expect(schedule(3, 0, SET_PRIORITY)).toBe(0);
		expect(schedule(3, 0, SET_PRIORITY)).toBe(1);
		expect(schedule(3, 0, SURRENDER)).toBe(3);
		expect(schedule(3001, 0, SURRENDER)).toBe(4);
		expect(schedule(20, 1, SURRENDER)).toBe(0);
		run(30);
		expect(schedule(19, 2, SURRENDER)).toBe(2);
		expect(read("sim_checksums")[0]).toBe(20);
	});

	it("do without imports", () => {
		expect(WebAssembly.Module.imports(wasm)).toEqual([]);
	});
});
