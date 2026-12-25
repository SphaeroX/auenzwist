// Builds the simulation as WebAssembly and copies it to src/sim/generated/sim.wasm.
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = "wasm32-unknown-unknown";

const build = spawnSync(
	"cargo",
	["build", "--release", "--package", "auenzwist-sim", "--target", target],
	{ cwd: root, stdio: "inherit" },
);
if (build.error) {
	console.error(`cargo could not be started: ${build.error.message}`);
}
if (build.status !== 0) {
	process.exit(build.status ?? 1);
}

const output = join(root, "src", "sim", "generated");
mkdirSync(output, { recursive: true });
copyFileSync(
	join(root, "target", target, "release", "auenzwist_sim.wasm"),
	join(output, "sim.wasm"),
);
