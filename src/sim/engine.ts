/** Typed access to the exports of `sim.wasm`, listed in `protocol.ts`. */
import { COMMANDS, SAVE_PROBLEMS, type ScheduledCommand } from "./protocol";

export interface Engine {
	create(seed: number, difficulty: number): void;
	map(): Int32Array;
	definitions(): Int32Array;
	command(
		player: number,
		kind: number,
		a: number,
		b: number,
		c: number,
		d: number,
	): number;
	canPlace(
		player: number,
		building: number,
		x: number,
		y: number,
		rotation: number,
	): number;
	tick(): void;
	snapshot(): Int32Array;
}

/** Access to the whole state: saves, checksums and commands with a target step. */
export interface StateAccess {
	save(): Int32Array;
	/** Result: index of `SAVE_PROBLEMS`. */
	load(data: Int32Array): number;
	checksums(): Int32Array;
	/** Result: index of `RECEIPTS`. */
	schedule(command: ScheduledCommand): number;
}

interface SimExports {
	memory: WebAssembly.Memory;
	sim_new(seed: number, difficulty: number): void;
	sim_map(): number;
	sim_map_len(): number;
	sim_definitions(): number;
	sim_definitions_len(): number;
	sim_command: Engine["command"];
	sim_can_place: Engine["canPlace"];
	sim_tick(): void;
	sim_snapshot(): number;
	sim_snapshot_len(): number;
	sim_save(): number;
	sim_save_len(): number;
	sim_load_buffer(length: number): number;
	sim_load(): number;
	sim_checksums(): number;
	sim_checksums_len(): number;
	sim_schedule(
		tick: number,
		player: number,
		number: number,
		kind: number,
		a: number,
		b: number,
		c: number,
		d: number,
	): number;
}

export async function loadEngine(
	wasm: BufferSource,
): Promise<Engine & StateAccess> {
	const { instance } = await WebAssembly.instantiate(wasm);
	const sim = instance.exports as unknown as SimExports;
	// The view is made anew each time, because the memory may have grown.
	const copy = (pointer: number, length: number) =>
		new Int32Array(sim.memory.buffer, pointer >>> 0, length).slice();
	return {
		create: (seed, difficulty) => sim.sim_new(seed, difficulty),
		map: () => copy(sim.sim_map(), sim.sim_map_len()),
		definitions: () => copy(sim.sim_definitions(), sim.sim_definitions_len()),
		command: (...args) => sim.sim_command(...args),
		canPlace: (...args) => sim.sim_can_place(...args),
		tick: () => sim.sim_tick(),
		snapshot: () => copy(sim.sim_snapshot(), sim.sim_snapshot_len()),
		save: () => copy(sim.sim_save(), sim.sim_save_len()),
		load: (data) => {
			const pointer = sim.sim_load_buffer(data.length) >>> 0;
			// No room: writing would destroy the memory of the running match.
			if (pointer === 0) return SAVE_PROBLEMS.indexOf("notASave");
			new Int32Array(sim.memory.buffer, pointer, data.length).set(data);
			return sim.sim_load();
		},
		checksums: () => copy(sim.sim_checksums(), sim.sim_checksums_len()),
		schedule: ({ tick, player, number, kind, a = 0, b = 0, c = 0, d = 0 }) =>
			sim.sim_schedule(tick, player, number, COMMANDS[kind], a, b, c, d),
	};
}
