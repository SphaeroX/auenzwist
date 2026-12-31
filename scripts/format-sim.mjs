/**
 * Formats all Rust files, or only checks them with `--check`. `cargo fmt` hands every test file
 * over with its full path, which is more than Windows takes in one command.
 */
import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = globSync(["crates/*/src/lib.rs", "tests/sim/*.rs"], {
	cwd: root,
});
const { status } = spawnSync(
	"rustfmt",
	["--edition", "2024", ...process.argv.slice(2), ...files],
	{ cwd: root, stdio: "inherit" },
);
process.exit(status ?? 1);
