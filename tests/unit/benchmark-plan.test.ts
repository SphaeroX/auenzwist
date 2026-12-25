import { describe, expect, it } from "vitest";
import {
	createPlan,
	type PlannedRun,
	parseRunId,
	resultFileName,
	runQuery,
} from "../../benchmarks/run/plan";
import { parseParams } from "../../benchmarks/shared/params";

const all = createPlan({ devices: ["uhd", "rtx"] });
const runsOf = (device: string, series: string): PlannedRun[] =>
	all
		.filter((round) => round.device === device)
		.flatMap((round) => round.runs)
		.filter((run) => parseRunId(run.id)?.series === series);

describe("measurement plan", () => {
	// Section 6.2: runs per combination for 200 / 800 / 2000 figures, times combinations.
	it.each([
		["uhd", "H", 200, 4],
		["uhd", "H", 800, 12],
		["uhd", "H", 2000, 12],
		["uhd", "G", 200, 4],
		["uhd", "G", 800, 12],
		["uhd", "G", 2000, 12],
		["uhd", "E", 800, 4],
		["uhd", "L", 800, 2],
		["uhd", "M", 800, 4],
		["rtx", "H", 200, 4],
		["rtx", "H", 800, 12],
		["rtx", "H", 2000, 4],
		["rtx", "G", 200, 0],
		["rtx", "G", 800, 4],
		["rtx", "G", 2000, 0],
		["rtx", "E", 800, 0],
		["rtx", "L", 800, 0],
		["rtx", "M", 800, 0],
	])(
		"plans series %2$s on %1$s with %3$i figures",
		(device, series, n, count) => {
			const runs = runsOf(device, series).filter((run) => run.params.n === n);
			expect(runs).toHaveLength(count);
		},
	);

	it("starts each round with the refresh run and brackets it with the reference", () => {
		expect(all.map(({ device, round }) => `${device}${round}`)).toEqual([
			"uhd1",
			"uhd2",
			"uhd3",
			"rtx1",
			"rtx2",
			"rtx3",
		]);
		for (const { device, round, runs } of all) {
			expect(runs[0]?.id).toBe(`T-${device}-three-webgl2-800-${round}`);
			expect(runs[0]?.params.scene).toBe("empty");
			expect(runs[1]?.id).toBe(`R-${device}-three-webgl2-800-${round}a`);
			expect(runs.at(-1)?.id).toBe(`R-${device}-three-webgl2-800-${round}b`);
			expect(runs[1]?.params).toEqual(runs.at(-1)?.params);
		}
	});

	it("runs both engines of a cell back to back and alternates their order", () => {
		const first = new Map<string, string[]>();
		for (const { device, runs } of all) {
			const measured = runs.filter((run) => /^[HGEM]-/.test(run.id));
			expect(measured.length % 2).toBe(0);
			for (let i = 0; i < measured.length; i++) {
				const own = measured[i] as PlannedRun;
				const index = runs.indexOf(own);
				const cell = own.id.replace(/three|babylon/, "*");
				const partner = [runs[index - 1], runs[index + 1]].filter(
					(run) => run?.id.replace(/three|babylon/, "*") === cell,
				);
				expect(partner).toHaveLength(1);
				if (partner[0] === runs[index + 1]) {
					const key = `${device} ${cell.replace(/\d$/, "")}`;
					first.set(key, [...(first.get(key) ?? []), own.params.engine]);
				}
			}
		}
		for (const engines of first.values()) {
			for (let i = 1; i < engines.length; i++) {
				expect(engines[i]).not.toBe(engines[i - 1]);
			}
		}
		// Cells with a single run must not always start with the same engine.
		const single = [...first.values()].filter((list) => list.length === 1);
		expect(new Set(single.map((list) => list[0])).size).toBe(2);
	});

	it("shuffles the cells differently per round but repeatably", () => {
		const order = (round: number) =>
			all[round]?.runs.map((run) => run.id.replace(/three|babylon|\d$/g, "*"));
		expect(order(1)).not.toEqual(order(2));
		expect(createPlan({ devices: ["uhd", "rtx"] })).toEqual(all);
	});

	it("gives every run a unique id and valid page parameters", () => {
		const runs = all.flatMap((round) => round.runs);
		const ids = runs.flatMap((run) =>
			run.repeatId ? [run.id, run.repeatId] : [run.id],
		);
		expect(new Set(ids).size).toBe(ids.length);
		for (const run of runs) {
			const params = parseParams(runQuery(run, "Intel"));
			expect(params).toEqual({ ...run.params, gpu: "Intel", run: run.id });
		}
	});

	it("sets the parameters of each series", () => {
		expect(runsOf("uhd", "H").every((run) => !run.params.timer)).toBe(true);
		expect(runsOf("uhd", "G").every((run) => run.params.timer)).toBe(true);
		expect(runsOf("uhd", "E")[0]?.params.buildings).toBe("single");
		expect(runsOf("uhd", "L")[0]?.params).toMatchObject({
			engine: "three",
			output: "linear",
		});
		expect(runsOf("uhd", "M")[0]?.params.msaa).toBe(4);
		expect(runsOf("uhd", "H")[0]?.params).toMatchObject({
			w: 1600,
			h: 900,
			warm: 5,
			dur: 12,
			output: "srgb",
			shadow: 2048,
		});
	});

	it("measures the repeated start once per combination at 800 figures", () => {
		const repeats = all
			.flatMap((round) => round.runs)
			.filter((r) => r.repeatId);
		expect(repeats).toHaveLength(8);
		expect(repeats.every((run) => /^H-.*-800-1$/.test(run.id))).toBe(true);
		expect(repeats[0]?.repeatId).toBe(repeats[0]?.id.replace("H-", "W-"));
	});

	it("can be limited to some series", () => {
		const runs = createPlan({ devices: ["uhd"], series: ["E"] }).flatMap(
			(round) => round.runs,
		);
		// One round: refresh, reference, four runs, reference.
		expect(runs).toHaveLength(7);
	});

	it("builds the saving ladder for one engine only, on the UHD", () => {
		const plan = createPlan({
			devices: ["uhd", "rtx"],
			series: ["S"],
			ladderEngine: "babylon",
		});
		expect(plan).toHaveLength(1);
		const runs = (plan[0]?.runs ?? []).filter((run) => /^S/.test(run.id));
		// Three stages, two paths, with and without probe.
		expect(runs).toHaveLength(12);
		expect(runs.every((run) => run.params.engine === "babylon")).toBe(true);
		const stage = (id: string) => runs.find((r) => r.id.startsWith(id))?.params;
		expect(stage("S1-")).toMatchObject({ shadow: 1024, casters: "near" });
		expect(stage("S2-")).toMatchObject({ shadow: 1024, w: 1200, h: 675 });
		expect(stage("S3-")).toMatchObject({ shadow: 0, w: 1200, h: 675 });
		expect(stage("S3G-")?.timer).toBe(true);
		expect(() => createPlan({ devices: ["uhd"], series: ["S"] })).toThrow(
			"engine",
		);
	});
});

describe("run ids and file names", () => {
	it("reads the documented example", () => {
		expect(parseRunId("H-uhd-three-webgpu-800-1")).toEqual({
			series: "H",
			device: "uhd",
			engine: "three",
			path: "webgpu",
			n: 800,
			round: 1,
			part: "",
		});
		expect(parseRunId("R-uhd-three-webgl2-800-2b")).toMatchObject({
			round: 2,
			part: "b",
		});
	});

	it.each([
		"",
		"../H-uhd-three-webgpu-800-1",
		"H-uhd-three-webgpu-800-1/x",
		"H-uhd-three-webgpu-801-1",
		"H-uhd-three-webgpu-800-1\n",
		"h-uhd-three-webgpu-800-1",
		"CON",
	])("rejects %j", (id) => {
		expect(parseRunId(id)).toBeNull();
		expect(() => resultFileName(id)).toThrow("run id");
	});

	it("marks failed attempts and drifted rounds in the name", () => {
		const id = "H-uhd-three-webgpu-800-1";
		expect(resultFileName(id)).toBe(`${id}.json`);
		expect(resultFileName(id, "try2")).toBe(`${id}.try2.json`);
		expect(resultFileName(id, "drift")).toBe(`${id}.drift.json`);
	});
});
