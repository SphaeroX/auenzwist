/**
 * The built `sim.wasm` in Node against the native simulation. Needs `npm run build:sim`.
 * The browsers follow in `tests/e2e/determinism.spec.ts`.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { firstDivergence } from "../../src/sim/divergence";
import { loadEngine } from "../../src/sim/engine";
import { COMMANDS, HUMAN } from "../../src/sim/protocol";
import {
	FINGERPRINT,
	playAgain,
	printedBy,
	recordNatively,
} from "../support/native-match";

const wasm = readFileSync("src/sim/generated/sim.wasm");

describe("sim.wasm", { timeout: 300_000 }, () => {
	it("gives the checksum of the native simulation", async () => {
		const native = printedBy("determinism", "print_checksum", "checksum");
		const { instance } = await WebAssembly.instantiate(wasm);
		const sim = instance.exports as Record<string, (...a: number[]) => number>;
		sim.sim_new?.(42, 2);
		for (let tick = 0; tick < 6000; tick++) sim.sim_tick?.();
		expect((sim.sim_checksum?.() ?? 0) >>> 0).toBe(Number(native));
	});

	it("plays a recorded match like the native simulation", async () => {
		const recording = recordNatively();
		const url = `data:application/wasm;base64,${wasm.toString("base64")}`;
		const played = await playAgain({ url, recording });
		expect(
			played.half[FINGERPRINT],
			"sim.wasm is older than crates/sim: npm run build:sim",
		).toBe(recording.half[FINGERPRINT]);
		expect(firstDivergence(recording.sums, played.sums)).toBeNull();
		expect(played.sums).toEqual(recording.sums);
		expect(played.half).toEqual(recording.half);
	});

	it("reports a built-in deviation with its step and part", async () => {
		const FAULT = 730;
		const [own, other] = await Promise.all([
			loadEngine(wasm),
			loadEngine(wasm),
		]);
		const sums: [Int32Array[], Int32Array[]] = [[], []];
		for (const engine of [own, other]) engine.create(9, 1);
		for (let tick = 1; tick <= 1000; tick++) {
			for (const engine of [own, other]) engine.tick();
			// The castle of the human is the first building.
			if (tick === FAULT) {
				const castle = 1;
				other.command(HUMAN, COMMANDS.setPriority, castle, 1, 0, 0);
			}
			if (tick % 2 === 0) {
				sums[0].push(own.checksums());
				sums[1].push(other.checksums());
			}
		}
		expect(firstDivergence(...sums)).toEqual({
			tick: FAULT,
			parts: ["buildings"],
		});
	});
});
