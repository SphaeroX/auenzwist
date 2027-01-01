/** The browser tests run on several machines of GitHub at once. None may get lost by that. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

const text = readFileSync(
	".github/workflows/check-and-publish.yml",
	"utf8",
).replaceAll("\r\n", "\n");

/** The text of every job by its name. */
const jobs = new Map(
	(text.split(/^jobs:$/m)[1] ?? "")
		.split(/^ {2}(?=[\w-]+:$)/m)
		.slice(1)
		.map((job) => [job.slice(0, job.indexOf(":")), job]),
);
const job = (name: string) => jobs.get(name) ?? "";

async function shardWith(value: string | undefined) {
	vi.resetModules();
	vi.stubEnv("E2E_SHARD", value);
	return (await import("../../playwright.config")).default.shard ?? null;
}
afterEach(() => vi.unstubAllEnvs());

describe("the parts of the browser tests", () => {
	it("are all played, each on a machine of its own", () => {
		const [, list = ""] =
			/^ {8}part: \[([\d, ]+)\]$/m.exec(job("browsers")) ?? [];
		const parts = list.split(", ").map(Number);
		expect(parts.length).toBeGreaterThan(1);
		expect(parts).toEqual(parts.map((_, i) => i + 1));
		expect(job("browsers")).toContain(
			`E2E_SHARD: \${{ matrix.part }}/${parts.length}\n`,
		);
	});

	it("come from the setting, and without it everything is played", async () => {
		expect(await shardWith(undefined)).toBeNull();
		expect(await shardWith("2/4")).toEqual({ current: 2, total: 4 });
	});

	it("do not hide a wrong setting", async () => {
		for (const wrong of ["2", "0/4", "5/4", "a/b"]) {
			await expect(shardWith(wrong)).rejects.toThrow("E2E_SHARD");
		}
	});
});

describe("the publishing", () => {
	it("waits for every other job", () => {
		const others = [...jobs.keys()].filter(
			(name) => name !== "check" && name !== "publish",
		);
		expect(others.length).toBeGreaterThan(1);
		expect(job("check")).toContain(`needs: [${others.join(", ")}]\n`);
		// `always()` would let it go on after a failure.
		expect(job("check")).not.toMatch(/always\(\)|failure\(\)|cancelled\(\)/);
		expect(text).not.toContain("continue-on-error");
	});

	it("hands over the build that the browsers have played", () => {
		for (const name of ["browsers", "check"]) {
			expect(job(name)).toContain("actions/download-artifact@");
			expect(job(name)).toContain("name: build\n");
			expect(job(name)).not.toContain("run: npm run build");
		}
		expect(job("check")).toContain("actions/upload-pages-artifact@");
	});
});
