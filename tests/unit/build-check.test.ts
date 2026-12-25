/** `npm run check:build`: size of the finished build and the licences it has to bring along. */
import { spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	truncateSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const LICENSES = [
	"Alegreya-OFL.txt",
	"AlegreyaSans-OFL.txt",
	"BabylonJS-LICENSE.txt",
	"BabylonJS-NOTICE.txt",
];

let build = "";

beforeEach(() => {
	build = mkdtempSync(join(tmpdir(), "build-check-"));
	mkdirSync(join(build, "assets"));
	mkdirSync(join(build, "licenses"));
	writeFileSync(join(build, "index.html"), "<!doctype html>");
	for (const name of LICENSES) {
		writeFileSync(join(build, "licenses", name), "text");
	}
});

afterEach(() => rmSync(build, { recursive: true, force: true }));

function addFile(name: string, bytes: number): void {
	writeFileSync(join(build, "assets", name), "");
	truncateSync(join(build, "assets", name), bytes);
}

function check(folder = build) {
	const { status, stdout, stderr } = spawnSync(
		process.execPath,
		["scripts/check-build.mjs", folder],
		{ encoding: "utf8" },
	);
	return { status, output: stdout + stderr };
}

describe("check of the finished build", () => {
	it("accepts a small build and names its size", () => {
		addFile("engine.js", 5_000_000);
		const { status, output } = check();
		expect(output).toContain("5.0 MB");
		expect(status).toBe(0);
	});

	it("refuses 25 MB, spread over several files", () => {
		addFile("a.bin", 12_500_000);
		addFile("b.bin", 12_500_000);
		const { status, output } = check();
		expect(output).toMatch(/too large/);
		expect(output).toContain("b.bin");
		expect(status).toBe(1);
	});

	it.each(LICENSES)("refuses a build without %s", (name) => {
		rmSync(join(build, "licenses", name));
		const { status, output } = check();
		expect(output).toContain(name);
		expect(status).toBe(1);
	});

	it("refuses an empty licence", () => {
		writeFileSync(join(build, "licenses", "BabylonJS-NOTICE.txt"), "");
		expect(check().status).toBe(1);
	});

	it("refuses a folder without a finished build", () => {
		const { status, output } = check(join(build, "missing"));
		expect(output).toMatch(/npm run build/);
		expect(status).toBe(1);
	});
});

describe("licences of the packages in the game", () => {
	const text = (path: string) =>
		readFileSync(path, "utf8").replaceAll("\r\n", "\n").trim();

	it.each([
		["BabylonJS-LICENSE.txt", "@babylonjs/core/license.md"],
		["BabylonJS-NOTICE.txt", "@babylonjs/core/NOTICE.md"],
	])("%s is the text of the installed version", (copy, original) => {
		expect(text(`public/licenses/${copy}`)).toBe(
			text(`node_modules/${original}`),
		);
	});
});
