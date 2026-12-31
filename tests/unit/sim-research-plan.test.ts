/**
 * Why the computer wants a scriptorium, from `sim.wasm` to the words of the panel for finding
 * mistakes. Needs `npm run build:sim`. When it wants one: `tests/sim/research_opponent.rs`.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { t } from "../../src/i18n";
import { TOWN_NEED, TOWN_PLAN, TOWN_REASONS } from "../../src/sim/protocol";

const SCRIPTORIUM = 22;
const MEDIUM = 1;

it("the reason for a scriptorium has a name and words", () => {
	const wasm = readFileSync("src/sim/generated/sim.wasm");
	const sim = new WebAssembly.Instance(new WebAssembly.Module(wasm))
		.exports as unknown as { memory: WebAssembly.Memory } & Record<
		string,
		(...args: number[]) => number
	>;
	expect(sim.sim_new_research?.(1_800_950, MEDIUM, 128, 2, 0, 1)).toBe(0);
	const start = (sim.sim_town_plan?.() ?? 0) >>> 0;
	const length = sim.sim_town_plan_len?.() ?? 0;
	const plan = [...new Int32Array(sim.memory.buffer, start, length)];
	const reasons = [];
	for (let at = TOWN_PLAN.needs; at < length; at += TOWN_NEED.stride) {
		if (plan[at + TOWN_NEED.kind] === SCRIPTORIUM) {
			reasons.push(TOWN_REASONS[plan[at + TOWN_NEED.why] ?? -1]);
		}
	}
	expect(reasons).toEqual(["study"]);
	expect(t("steward.why.study")).toBe("Dort will er etwas erforschen.");
	expect(t("steward.short.study")).toBe("Forschung");
});
