import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCampaign } from "../../benchmarks/run/campaign";
import { evaluate } from "../../benchmarks/run/evaluation";
import {
	createPlan,
	type PlannedRound,
	parseRunId,
	type RunId,
} from "../../benchmarks/run/plan";
import { renderProtocol } from "../../benchmarks/run/protocol";
import { START_FAILED } from "../../benchmarks/run/start-check";
import { openStore, type ResultStore } from "../../benchmarks/run/store";
import { parseParams } from "../../benchmarks/shared/params";
import {
	type BenchmarkResult,
	createResult,
} from "../../benchmarks/shared/result";

interface Values {
	dt: number;
	cpu: number;
	gpu: number;
	errors: string[];
	started: boolean;
	engineVersion: string;
	featureLevel: "core" | "compatibility";
}

/** Result of a run with constant times. */
function result(id: string, values: Partial<Values> = {}): BenchmarkResult {
	const { engine, path, n, series } = parseRunId(id) as RunId;
	const started = values.started ?? true;
	const count = started ? 300 : 0;
	const list = (value: number) => Array<number>(count).fill(value);
	const timer = series.includes("G");
	return createResult({
		run: id,
		time: "2026-12-23T18:00:00.000Z",
		params: {
			...parseParams(`?engine=${engine}&path=${path}&n=${n}&run=${id}`),
			timer,
		},
		device: {
			name: "laptop-uhd",
			browser: "Chrome 159",
			os: "Windows",
			gpu: "Intel(R) UHD Graphics",
			refreshMsBefore: 10,
			refreshMsAfter: 10,
			gpuLoad: null,
			thermalBefore: null,
			thermalAfter: null,
			battery: null,
		},
		active: started
			? {
					engineVersion: values.engineVersion ?? "1.0.0",
					path,
					webgpuFeatureLevel:
						path === "webgpu" ? (values.featureLevel ?? "core") : null,
					output: "srgb",
					width: 1600,
					height: 900,
					msaa: 1,
					shadowFilter: "nearest",
					shadowSide: "front",
					shadowBias: 0,
					shaderDefines: null,
				}
			: null,
		scene: { near: 40, mid: 160, far: 600, trianglesExpected: 1, drawCalls: 1 },
		load: { start: "first", firstFrameMs: 1, totalMs: 1 },
		memory: { gpuCalculatedBytes: 1, jsBytes: null, pssBytes: null },
		frames: {
			dtMs: list(values.dt ?? 10),
			cpuMs: list(values.cpu ?? 1),
			prepareMs: list(0),
			gpuSpanMs: timer ? list(values.gpu ?? 1) : null,
			gpuSumMs: null,
		},
		errors: values.errors ?? [],
	});
}

let folder = "";
let store: ResultStore;
beforeEach(async () => {
	folder = await mkdtemp(join(tmpdir(), "bench-"));
	store = await openStore(folder);
});
afterEach(() => rm(folder, { recursive: true, force: true }));

const plan = createPlan({ devices: ["uhd"], series: ["E"] });
const round = plan[0] as PlannedRound;
const ids = round.runs.map((run) => run.id);
const last = ids.at(-1) as string;

function campaign(
	answer: (id: string, visit: number) => Partial<Values> = () => ({}),
	rounds = plan,
) {
	const visits: string[] = [];
	const done = runCampaign({
		plan: rounds,
		store,
		log: () => {},
		execute: async (run) => {
			visits.push(run.id);
			const visit = visits.filter((id) => id === run.id).length;
			const results = [result(run.id, answer(run.id, visit))];
			if (run.repeatId) results.push(result(run.repeatId));
			return results;
		},
	});
	return { visits, done };
}

describe("campaign", () => {
	it("runs everything in order and stores one file per run", async () => {
		const { visits, done } = campaign();
		await done;
		expect(visits).toEqual(ids);
		expect((await readdir(folder)).sort()).toEqual(
			ids.map((id) => `${id}.json`).sort(),
		);
	});

	it("resumes after an abort without repeating finished runs", async () => {
		const first = campaign((id) => {
			if (id === ids[3]) throw new Error("unplugged");
			return {};
		});
		await expect(first.done).rejects.toThrow("unplugged");
		const second = campaign();
		await second.done;
		expect(second.visits).toEqual(ids.slice(3));
	});

	it("repeats invalid runs and keeps them", async () => {
		const { visits, done } = campaign((id, visit) =>
			id === ids[2] && visit === 1 ? { errors: ["hidden"] } : {},
		);
		await done;
		expect(visits.filter((id) => id === ids[2])).toHaveLength(2);
		expect(await readdir(folder)).toContain(`${ids[2]}.try1.json`);
		expect(store.attempts(ids[2] as string)).toHaveLength(1);
	});

	it("gives up after three invalid attempts, also across restarts", async () => {
		const broken = (id: string) => (id === ids[2] ? { errors: ["no"] } : {});
		const { visits, done } = campaign(broken);
		await done;
		expect(visits.filter((id) => id === ids[2])).toHaveLength(3);
		expect(visits.at(-1)).toBe(last);
		store = await openStore(folder);
		const again = campaign(broken);
		await again.done;
		expect(again.visits).toEqual([]);
	});

	it("stops if the refresh interval cannot be measured", async () => {
		const { visits, done } = campaign(() => ({ errors: ["no"] }));
		await expect(done).rejects.toThrow(ids[0] as string);
		expect(visits).toHaveLength(3);
	});

	it("repeats a drifted round once and keeps the first try", async () => {
		const { visits, done } = campaign((id) => ({ dt: id === last ? 20 : 10 }));
		await done;
		expect(visits).toEqual([...ids, ...ids]);
		const files = await readdir(folder);
		expect(files.filter((name) => name.endsWith(".drift.json"))).toHaveLength(
			ids.length,
		);
		store = await openStore(folder);
		const again = campaign();
		await again.done;
		expect(again.visits).toEqual([]);
	});

	it("sets the repeated start of a drifted round aside too", async () => {
		const rounds = createPlan({ devices: ["uhd"], series: ["H"] }).slice(0, 1);
		const end = rounds[0]?.runs.at(-1)?.id;
		await campaign((id) => ({ dt: id === end ? 20 : 10 }), rounds).done;
		const repeats = (await readdir(folder)).filter((name) =>
			name.startsWith("W-"),
		);
		expect(repeats).toHaveLength(8);
		expect(repeats.filter((name) => name.endsWith(".drift.json"))).toHaveLength(
			4,
		);
	});

	// Section 6.4: every round begins and ends with the reference.
	it("refuses further runs in a round whose last reference is done", async () => {
		await campaign().done;
		const other = createPlan({ devices: ["uhd"], series: ["G"] });
		const { visits, done } = campaign(undefined, other);
		await expect(done).rejects.toThrow("reference");
		expect(visits).toEqual([]);
	});

	it("also refuses them if the last reference failed for good", async () => {
		await campaign((id) => (id === last ? { errors: ["no"] } : {})).done;
		const other = createPlan({ devices: ["uhd"], series: ["G"] });
		await expect(campaign(undefined, other).done).rejects.toThrow("reference");
	});

	it("resumes a drift repetition that was aborted while files were moved", async () => {
		await campaign().done;
		await store.setAside(ids[0] as string);
		await store.setAside(ids[2] as string);
		const { visits, done } = campaign();
		await done;
		expect(visits).toEqual([ids[0], ids[2]]);
	});

	it("stores the repeated start next to its run", async () => {
		const small = createPlan({ devices: ["rtx"], series: ["H"] });
		await campaign(undefined, small).done;
		expect(store.read("W-rtx-babylon-webgpu-800-1")?.valid).toBe(true);
	});
});

const decisive = createPlan({ devices: ["uhd"], series: ["H", "G"] });
const packageBytes = { three: 200_000, babylon: 400_000 };

/** GPU grows with the figures. Babylon.js needs `factor` times the time of Three.js. */
const load =
	(factor: number) =>
	(id: string): Partial<Values> => {
		const { series, engine, n } = parseRunId(id) as RunId;
		if (series === "T") return { dt: 5 };
		const gpu = (n / 100) * (engine === "babylon" ? factor : 1);
		return { cpu: 2, gpu, dt: Math.max(1, Math.ceil(gpu / 5)) * 5 };
	};

describe("evaluation of the stored files", () => {
	it("measures the refresh interval and picks the winner", async () => {
		await campaign(load(2), decisive).done;
		const evaluation = evaluate(store, packageBytes);
		expect(evaluation.refreshMs.uhd).toBeCloseTo(5, 10);
		expect(evaluation.cells?.webgpu).toMatchObject({
			outcome: "three",
			metric: "bottleneck",
			goal: { three: true, babylon: true },
		});
		expect(evaluation.cells?.webgpu.values?.babylon.median).toBe(16);
		expect(evaluation.decision).toEqual({
			winner: "three",
			rule: "both-cells",
		});
	});

	it("does not decide on half of the data", async () => {
		await campaign(load(2), decisive.slice(0, 2)).done;
		expect(evaluate(store, packageBytes).decision.winner).toBeNull();
		store = await openStore(join(folder, "empty"));
		expect(evaluate(store, null)).toMatchObject({
			cells: null,
			decision: { winner: null, rule: "incomplete" },
		});
	});

	it("excludes an engine that never starts on one path", async () => {
		await campaign((id) => {
			const failed = id.includes("babylon-webgpu");
			return failed
				? { started: false, errors: [`${START_FAILED}: no adapter`] }
				: load(1)(id);
		}, decisive).done;
		const evaluation = evaluate(store, packageBytes);
		expect(evaluation.cells?.webgpu.outcome).toBe("three");
		expect(evaluation.decision).toEqual({ winner: "three", rule: "required" });
	});

	it("does not mistake other failures for a failed start", async () => {
		await campaign((id) => {
			const failed = id.includes("babylon-webgpu");
			return failed ? { started: false, errors: ["hidden"] } : load(1)(id);
		}, decisive).done;
		const evaluation = evaluate(store, packageBytes);
		expect(evaluation.cells?.webgpu.outcome).toBe("incomplete");
		expect(evaluation.decision.winner).toBeNull();
	});

	it("refuses results of the stand-in engine and mixed versions", async () => {
		await store.save(result(ids[2] as string, { engineVersion: "fake" }));
		expect(() => evaluate(store, null)).toThrow("fake");
		await store.save(result(ids[2] as string, { engineVersion: "1.0.0" }));
		const other = (ids[2] as string).replace(/-1$/, "-2");
		await store.save(result(other, { engineVersion: "1.0.1" }));
		expect(() => evaluate(store, null)).toThrow("1.0.1");
	});
});

/** Every number names its origin: series, path and engine must not be mixed up. */
const distinct = (id: string): Partial<Values> => {
	const { series, engine, path, n } = parseRunId(id) as RunId;
	if (series === "T") return { dt: 5 };
	const other = (engine === "babylon" ? 1 : 0) + (path === "webgl2" ? 2 : 0);
	// Series G is slower in everything, because the probe costs time.
	return series === "G"
		? { dt: 40, cpu: 30 + other, gpu: n / 200 + other / 10 }
		: { dt: 15, cpu: n / 100 + 3 + other / 10, gpu: 99 };
};

describe("origin of the rated values", () => {
	it("takes CPU and frame times from H and GPU times from G", async () => {
		await campaign(distinct, decisive).done;
		const { cells, largeWebgl2 } = evaluate(store, packageBytes);
		// CPU of series H decides: 800 / 100 + 3 plus the mark of path and engine.
		expect(cells?.webgpu).toMatchObject({ metric: "bottleneck" });
		expect(cells?.webgpu.values?.three.median).toBeCloseTo(11, 10);
		expect(cells?.webgpu.values?.babylon.median).toBeCloseTo(11.1, 10);
		expect(cells?.webgl2.values?.three.median).toBeCloseTo(11.2, 10);
		expect(cells?.webgl2.values?.babylon.median).toBeCloseTo(11.3, 10);
		expect(largeWebgl2?.values.three.median).toBeCloseTo(23.2, 10);
		expect(largeWebgl2?.values.babylon.median).toBeCloseTo(23.3, 10);
	});

	it("takes the GPU time from G where the GPU decides", async () => {
		await campaign((id) => ({ ...distinct(id), ...gpuBound(id) }), decisive)
			.done;
		const { cells } = evaluate(store, packageBytes);
		expect(cells?.webgpu.values?.three.median).toBeCloseTo(4, 10);
		expect(cells?.webgl2.values?.babylon.median).toBeCloseTo(4.3, 10);
	});
	const gpuBound = (id: string): Partial<Values> =>
		id.startsWith("T") ? {} : { cpu: 1, ...(id.startsWith("H") && { dt: 5 }) };

	it("takes frame times from H if the cross-check fails", async () => {
		await campaign((id) => {
			const values = distinct(id);
			const mark = id.includes("webgl2") ? 10 : 0;
			return id.startsWith("H") ? { ...values, dt: 60 + mark } : values;
		}, decisive).done;
		const { cells } = evaluate(store, packageBytes);
		expect(cells?.webgpu.metric).toBe("frame-time");
		expect(cells?.webgpu.values?.three.median).toBeCloseTo(60, 10);
		expect(cells?.webgl2.values?.three.median).toBeCloseTo(70, 10);
	});

	it("does not exclude an engine that starts in the third attempt", async () => {
		await campaign((id, visit) => {
			const failed = id.startsWith("H-uhd-babylon-webgpu-800") && visit < 3;
			return failed
				? { started: false, errors: [`${START_FAILED}: no adapter`] }
				: load(2)(id);
		}, decisive).done;
		expect(evaluate(store, packageBytes).decision.rule).toBe("both-cells");
	});

	it.each([1, 2])(
		"does not exclude an engine after %i failed starts",
		async (attempts) => {
			await campaign(load(1), decisive).done;
			const id = "H-uhd-babylon-webgpu-800-";
			const kept = await openStore(join(folder, "kept"));
			for (const valid of store.all()) {
				if (!valid.run.startsWith(id)) await kept.save(valid);
			}
			for (let i = 0; i < attempts; i++) {
				const errors = [`${START_FAILED}: no adapter`];
				await kept.save(result(`${id}1`, { started: false, errors }));
			}
			const { cells, decision } = evaluate(kept, packageBytes);
			expect(cells?.webgpu.outcome).toBe("incomplete");
			expect(decision).toEqual({ winner: null, rule: "incomplete" });
		},
	);
});

describe("conditions of the comparison", () => {
	it("reports rounds without a complete pair of references", async () => {
		const isEnd = (id: string) => id.startsWith("R") && id.endsWith("b");
		await campaign(
			(id) => (isEnd(id) ? { errors: ["no"] } : load(2)(id)),
			decisive,
		).done;
		const evaluation = evaluate(store, packageBytes);
		expect(evaluation.rounds).toHaveLength(3);
		expect(evaluation.rounds[0]).toMatchObject({
			device: "uhd",
			round: 1,
			after: null,
			exceeded: null,
		});
		expect(evaluation.rounds[0]?.before).toBeGreaterThan(0);
		expect(renderProtocol(evaluation)).toContain("Drift nicht geprüft");
	});

	it("does not list rounds without any measured run", async () => {
		await campaign(load(2), decisive.slice(0, 1)).done;
		expect(evaluate(store, packageBytes).rounds).toHaveLength(1);
	});

	// Section 7.2: the compatibility mode needs both engines.
	it("refuses different WebGPU feature levels", async () => {
		const level = (engines: string) => (id: string) => ({
			...load(2)(id),
			featureLevel: engines.includes((parseRunId(id) as RunId).engine)
				? ("compatibility" as const)
				: ("core" as const),
		});
		await campaign(level("babylon"), decisive).done;
		expect(() => evaluate(store, packageBytes)).toThrow("compatibility");
		store = await openStore(join(folder, "both"));
		await campaign(level("three babylon"), decisive).done;
		expect(evaluate(store, packageBytes).decision.winner).toBe("three");
	});
});

describe("protocol", () => {
	it("contains device, GPU, browser, size, values and the decision", async () => {
		await campaign(load(2), decisive).done;
		const text = renderProtocol(evaluate(store, packageBytes));
		for (const part of [
			"Intel(R) UHD Graphics",
			"Chrome 159",
			"1600 x 900",
			"Three.js",
			"nicht gemessen",
			"200.000",
		]) {
			expect(text).toContain(part);
		}
		// G run of Babylon.js with 800 figures: 16 ms.
		expect(text).toMatch(/\| G \| 800 \| WebGPU \| Babylon\.js \| 3 \|.*16,00/);
		expect(text).toMatch(/Gewählt: \*\*Three\.js\*\*/);
	});

	it("says so when there is no decision and lists failed attempts", async () => {
		await campaign((id, visit) =>
			id === ids[2] && visit === 1 ? { errors: ["page | hidden"] } : {},
		).done;
		const text = renderProtocol(evaluate(store, null));
		expect(text).toContain("Keine Entscheidung");
		expect(text).toContain("page \\| hidden");
	});
});
