/** From the result files to cells and decision: research document, section 7. */

import {
	ENGINES,
	type EngineName,
	GRAPHICS_PATHS,
	type GraphicsPath,
} from "../shared/params";
import type { BenchmarkResult } from "../shared/result";
import { isMeasured, roundDrift } from "./campaign";
import {
	type CellComparison,
	type CellData,
	type CellResult,
	compareCell,
	type Decision,
	decide,
	type EngineCell,
	evaluateCell,
	isProbeCredible,
	RUNS_PER_CELL,
	smallestCommonStep,
	spread,
} from "./decision";
import {
	createPlan,
	DEVICES,
	type DeviceName,
	parseRunId,
	type RunId,
} from "./plan";
import { START_FAILED } from "./start-check";
import type { ResultStore } from "./store";

/** Only this device counts. The other one is reported. */
export const RATED_DEVICE: DeviceName = "uhd";

export type PackageBytes = Record<EngineName, number>;

export interface StoredRun {
	id: RunId;
	result: BenchmarkResult;
}

export interface RoundReport {
	device: DeviceName;
	round: number;
	refreshMs: number | null;
	/** Mean frame times of the references, `null` where one is missing. */
	before: number | null;
	after: number | null;
	/** `null` if the drift could not be checked. */
	exceeded: boolean | null;
	repeated: boolean;
}

export interface Evaluation {
	runs: StoredRun[];
	/** Refresh interval per device, `null` if not measured. */
	refreshMs: Record<DeviceName, number | null>;
	/** Rated cells with 800 figures, `null` without a refresh interval. */
	cells: Record<GraphicsPath, CellResult> | null;
	/** Tie-break with 2000 figures on WebGL2. */
	largeWebgl2: CellComparison | null;
	decision: Decision;
	packageBytes: PackageBytes | null;
	rounds: RoundReport[];
	/** Invalid attempts. `replaced` means that a valid run exists. */
	failures: { id: string; errors: string[]; replaced: boolean }[];
}

/** Results of a stand-in or of different engine versions must not be mixed in. */
function assertVersions(runs: readonly StoredRun[]): void {
	const versions = new Map<EngineName, string>();
	for (const { id, result } of runs) {
		const version = result.active?.engineVersion;
		if (!version) continue;
		if (version === "fake") throw new Error(`${result.run} is a fake run`);
		const known = versions.get(id.engine) ?? version;
		if (known !== version) {
			throw new Error(`${id.engine} was measured as ${known} and ${version}`);
		}
		versions.set(id.engine, version);
	}
}

/** Section 7.2: the compatibility mode only counts if both engines use it. */
function assertFeatureLevels(runs: readonly StoredRun[]): void {
	const levels = new Set(
		runs
			.filter(
				({ id }) =>
					id.device === RATED_DEVICE &&
					id.path === "webgpu" &&
					["H", "G"].includes(id.series),
			)
			.map(({ result }) => result.active?.webgpuFeatureLevel)
			.filter(Boolean),
	);
	if (levels.size > 1) {
		throw new Error(
			`WebGPU was measured with different feature levels: ${[...levels].join(", ")}`,
		);
	}
}

export function evaluate(
	store: ResultStore,
	packageBytes: PackageBytes | null,
): Evaluation {
	const runs = store
		.all()
		.map((result) => ({ id: parseRunId(result.run) as RunId, result }))
		.sort((a, b) => a.result.run.localeCompare(b.result.run));
	assertVersions(runs);
	assertFeatureLevels(runs);

	const select = (wanted: Partial<RunId>): BenchmarkResult[] =>
		runs
			.filter(({ id }) =>
				Object.entries(wanted).every(
					([key, value]) => id[key as keyof RunId] === value,
				),
			)
			.map(({ result }) => result);

	const refreshOf = (device: DeviceName): number | null => {
		const steps = select({ device, series: "T" }).map((result) =>
			smallestCommonStep(result.frames.dtMs),
		);
		return steps.length > 0 ? spread(steps).median : null;
	};
	const refreshMs = { uhd: refreshOf("uhd"), rtx: refreshOf("rtx") };

	const engineCell = (
		engine: EngineName,
		path: GraphicsPath,
		n: 800 | 2000,
	): EngineCell => {
		const cell = { device: RATED_DEVICE, engine, path };
		const gpu = (figures: RunId["n"]) =>
			select({ ...cell, series: "G", n: figures }).map(
				({ summary }) => summary.gpuP50,
			);
		const frames = select({ ...cell, series: "H", n });
		const attempts = [1, 2, 3].flatMap((round) =>
			store.attempts(`H-${RATED_DEVICE}-${engine}-${path}-${n}-${round}`),
		);
		return {
			dtMs: frames.map((result) => result.frames.dtMs),
			cpuMs: frames
				.map(({ summary }) => summary.cpuP50)
				.filter((value) => value !== null),
			gpuMs: gpu(n),
			probeCredible: isProbeCredible(gpu(200), gpu(2000)),
			failedToStart:
				frames.length === 0 &&
				attempts.length >= RUNS_PER_CELL &&
				attempts.every(({ errors }) =>
					errors.some((error) => error.startsWith(START_FAILED)),
				),
		};
	};
	const cellData = (path: GraphicsPath, n: 800 | 2000): CellData => ({
		three: engineCell("three", path, n),
		babylon: engineCell("babylon", path, n),
	});

	let cells: Evaluation["cells"] = null;
	let largeWebgl2: CellComparison | null = null;
	let decision: Decision = { winner: null, rule: "incomplete" };
	const refresh = refreshMs[RATED_DEVICE];
	if (refresh !== null) {
		const rate = (path: GraphicsPath) =>
			evaluateCell(cellData(path, 800), cellData(path, 2000), refresh);
		cells = { webgpu: rate("webgpu"), webgl2: rate("webgl2") };
		const large = cellData("webgl2", 2000);
		if (ENGINES.every((name) => large[name].dtMs.length >= RUNS_PER_CELL)) {
			largeWebgl2 = compareCell(large, refresh);
		}
		const excluded = ENGINES.filter((engine) =>
			GRAPHICS_PATHS.some((path) => cellData(path, 800)[engine].failedToStart),
		);
		decision = decide({ cells, largeWebgl2, packageBytes, excluded });
	}

	const rounds: RoundReport[] = [];
	for (const round of createPlan({
		devices: DEVICES,
		series: ["H", "S"],
		ladderEngine: "three",
	})) {
		const drift = roundDrift(store, round);
		const used = runs.some(
			({ id, result }) =>
				id.device === round.device &&
				id.round === round.round &&
				isMeasured(result.run),
		);
		if (!drift && !used) continue;
		const meanTime = (id = "") => store.read(id)?.summary.dtMean ?? null;
		const refreshRun = store.read(round.runs[0]?.id ?? "");
		rounds.push({
			device: round.device,
			round: round.round,
			refreshMs: refreshRun && smallestCommonStep(refreshRun.frames.dtMs),
			before: meanTime(round.runs[1]?.id),
			after: meanTime(round.runs.at(-1)?.id),
			exceeded: drift?.exceeded ?? null,
			repeated: store.wasSetAside(round.runs.at(-1)?.id ?? ""),
		});
	}

	return {
		runs,
		refreshMs,
		cells,
		largeWebgl2,
		decision,
		packageBytes,
		rounds,
		failures: store.failedIds().flatMap((id) =>
			store.attempts(id).map(({ errors }) => ({
				id,
				errors,
				replaced: store.read(id) !== null,
			})),
		),
	};
}
