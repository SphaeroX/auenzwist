/** Safeguards of the GitHub workflow. It cannot run here, so its text is checked. */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const FILE = ".github/workflows/check-and-publish.yml";
const text = existsSync(FILE)
	? readFileSync(FILE, "utf8").replaceAll("\r\n", "\n")
	: "";
const [head = "", jobs = ""] = text.split(/^jobs:$/m);
const publish = jobs.split(/^ {2}publish:$/m)[1] ?? "";
const check = jobs.split(/^ {2}publish:$/m)[0] ?? "";
const GATE =
	"github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.PAGES_FREIGEGEBEN == 'ja'";

describe("workflow", () => {
	it("runs on every push and pull request with read access only", () => {
		expect(head).toMatch(/^ {2}push:$/m);
		expect(head).toMatch(/^ {2}pull_request:$/m);
		expect(text).not.toContain("pull_request_target");
		expect(head).toMatch(/^permissions:\n {2}contents: read$/m);
		expect(check).not.toContain("write");
	});

	it("publishes only from main and only with the user's release", () => {
		expect(publish).toContain(`if: ${GATE}\n`);
		expect(publish).toContain("needs: check");
		expect(publish).toContain("actions/deploy-pages@");
		expect(check).not.toContain("actions/deploy-pages@");
		const upload = check.slice(0, check.indexOf("upload-pages-artifact"));
		expect(upload.slice(upload.lastIndexOf("- name:"))).toContain(GATE);
	});

	it("gives the publishing job no more than Pages needs", () => {
		const granted = [...publish.matchAll(/^ {6}([\w-]+): (read|write)$/gm)];
		expect(granted.map(([, name, level]) => `${name} ${level}`).sort()).toEqual(
			["id-token write", "pages write"],
		);
	});

	it("uses official actions only", () => {
		const used = [...text.matchAll(/uses: (\S+)/g)].map(([, name]) => name);
		expect(used.length).toBeGreaterThan(3);
		for (const name of used) expect(name).toMatch(/^actions\/[\w-]+@v\d+$/);
	});

	it.each([
		"npm ci",
		"rustup toolchain install",
		"npm run lint",
		"npm run lint:sim",
		"cargo fmt --all --check",
		"npm run typecheck",
		"npm run build",
		"npm run check:build",
		"npm test",
		"npm run test:sim",
		"npx playwright test --project=chromium",
	])("runs %s before publishing", (command) => {
		expect(check.split("\n").map((line) => line.trim())).toContain(
			`run: ${command}`,
		);
	});
});
