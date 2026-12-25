/**
 * The optimizer of older browsers must survive `sim.wasm`. V8 13.6 (Chrome 136, Node 24)
 * crashed on a loop in which Rust had turned `cell / size` into a countdown.
 * Only Node 24 shows this error, which is why the workflow on GitHub uses that version.
 */
import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

const FLAGS = ["--no-wasm-lazy-compilation", "--no-liftoff"];
const COMPILE = `new WebAssembly.Module(require("node:fs").readFileSync("src/sim/generated/sim.wasm"))`;

it("the optimizer gets through the whole simulation", () => {
	const run = spawnSync(process.execPath, [...FLAGS, "-e", COMPILE], {
		encoding: "utf8",
	});
	expect({ status: run.status, signal: run.signal, error: run.stderr }).toEqual(
		{
			status: 0,
			signal: null,
			error: "",
		},
	);
});
