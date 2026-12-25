/**
 * Proves that the rules for a deterministic simulation really strike: a throwaway crate outside
 * the project gets the real configuration and breaks one rule after the other.
 */
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const read = (path: string) =>
	readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const manifest = read("crates/sim/Cargo.toml");
const command: string = JSON.parse(read("package.json")).scripts["lint:sim"];

let folder = "";

/** Runs the real lint command on this source and returns its messages. */
function lint(source: string) {
	writeFileSync(join(folder, "crates/sim/src/lib.rs"), source);
	const { CLIPPY_CONF_DIR: _, ...env } = process.env;
	const [program = "", ...args] = command.split(" ");
	const run = spawnSync(program, args, {
		cwd: folder,
		encoding: "utf8",
		env: {
			...env,
			CARGO_NET_OFFLINE: "true",
			CARGO_TARGET_DIR: join(folder, "target"),
			CARGO_TERM_COLOR: "never",
		},
	});
	return { passes: run.status === 0, text: `${run.error ?? ""}${run.stderr}` };
}

beforeAll(() => {
	folder = mkdtempSync(join(tmpdir(), "auenzwist-lint-"));
	mkdirSync(join(folder, "crates/sim/src"), { recursive: true });
	for (const file of ["Cargo.toml", "clippy.toml", "rust-toolchain.toml"]) {
		copyFileSync(file, join(folder, file));
	}
	// Without the tests, whose files do not exist there.
	writeFileSync(
		join(folder, "crates/sim/Cargo.toml"),
		manifest.split("[[test]]")[0] ?? "",
	);
});

afterAll(() => {
	rmSync(folder, { recursive: true, force: true });
});

describe("rules for the simulation", { timeout: 120_000 }, () => {
	it("let integers and sorted maps pass", () => {
		const result = lint(
			"pub fn f(a: i32) -> std::collections::BTreeMap<i32, i32> {\n    [(a, a * 2)].into()\n}\n",
		);
		expect(result.text).not.toContain("error");
		expect(result.passes).toBe(true);
	});

	it.each([
		[
			"floating point calculation",
			"pub fn f() -> bool {\n    let a = 1.5;\n    a * 2.0 > 1.0\n}\n",
			"floating-point arithmetic",
		],
		[
			"f64 without calculation signs",
			"pub fn f(a: i32) -> i32 {\n    (a as f64).sqrt() as i32\n}\n",
			"disallowed type `f64`",
		],
		["f32", "pub fn f(_: f32) {}\n", "disallowed type `f32`"],
		...["collections::HashMap<i32, i32>", "collections::HashSet<i32>"].map(
			(type) => [type, `pub fn f(_: &std::${type}) {}\n`, "random iteration"],
		),
		...["Instant", "SystemTime"].map((type) => [
			type,
			`pub fn f(_: std::time::${type}) {}\n`,
			"must not depend on real time",
		]),
	])("refuse %s", (_, source = "", message = "") => {
		const result = lint(source);
		expect(result.passes).toBe(false);
		expect(result.text).toContain(message);
	});

	it("keep the overflow check in the release build", () => {
		const release = read("Cargo.toml").split("[profile.release]")[1] ?? "";
		expect(release.split("\n[")[0]).toMatch(/^overflow-checks = true$/m);
	});
});
