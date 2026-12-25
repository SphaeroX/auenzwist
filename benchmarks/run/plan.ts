/** Which runs are measured in which order: research document, sections 6.2 and 6.4. */

import {
	type BenchmarkParams,
	ENGINES,
	type EngineName,
	FIGURE_COUNTS,
	GRAPHICS_PATHS,
	type GraphicsPath,
	parseParams,
} from "../shared/params";
import { createRandom, SCENE_SEED, shuffleInPlace } from "../shared/random";

export const DEVICES = ["uhd", "rtx"] as const;
export type DeviceName = (typeof DEVICES)[number];

/** `S` is the saving ladder. It needs an engine and is never planned by default. */
export const SERIES = ["H", "G", "E", "L", "M", "S"] as const;
export type SeriesName = (typeof SERIES)[number];

type Figures = BenchmarkParams["n"];
type Overrides = Partial<BenchmarkParams>;

export interface PlannedRun {
	/** Also the name of the result file and the page parameter `run`. */
	id: string;
	/** Complete page parameters without `gpu` and `run`. */
	params: BenchmarkParams;
	/** Id of a second visit in the same browser, which measures the repeated start. */
	repeatId: string | null;
}

export interface PlannedRound {
	device: DeviceName;
	round: number;
	runs: PlannedRun[];
}

export interface PlanOptions {
	devices: readonly DeviceName[];
	series?: readonly SeriesName[];
	/** Engine of series S. */
	ladderEngine?: EngineName;
}

/** Runs per combination, one table row of section 6.2. */
interface SeriesPlan {
	series: Exclude<SeriesName, "S">;
	engines: readonly EngineName[];
	overrides: Overrides;
	runs: Record<DeviceName, Partial<Record<Figures, number>>>;
}

const SERIES_PLANS: readonly SeriesPlan[] = [
	{
		series: "H",
		engines: ENGINES,
		overrides: {},
		runs: {
			uhd: { 200: 1, 800: 3, 2000: 3 },
			rtx: { 200: 1, 800: 3, 2000: 1 },
		},
	},
	{
		series: "G",
		engines: ENGINES,
		overrides: { timer: true },
		runs: { uhd: { 200: 1, 800: 3, 2000: 3 }, rtx: { 800: 1 } },
	},
	{
		series: "E",
		engines: ENGINES,
		overrides: { buildings: "single" },
		runs: { uhd: { 800: 1 }, rtx: {} },
	},
	{
		series: "L",
		engines: ["three"],
		overrides: { output: "linear" },
		runs: { uhd: { 800: 1 }, rtx: {} },
	},
	{
		series: "M",
		engines: ENGINES,
		overrides: { msaa: 4 },
		runs: { uhd: { 800: 1 }, rtx: {} },
	},
];

/** Stages 1 to 3 of section 7.3. Stage 4 changes the unit limit and needs the user. */
const LADDER: readonly Overrides[] = [
	{ shadow: 1024, casters: "near" },
	{ shadow: 1024, casters: "near", w: 1200, h: 675 },
	{ shadow: 0, casters: "near", w: 1200, h: 675 },
];

const MAIN_ROUNDS = 3;
/** Own round number, so that refresh and reference runs get their own files. */
const LADDER_ROUND = 4;

const ID =
	/^(H|G|E|L|M|T|R|W|S[1-3]G?)-(uhd|rtx)-(three|babylon)-(webgpu|webgl2)-(200|800|2000)-([1-9])([ab]?)$/;

export interface RunId {
	/** Series, or `T` refresh interval, `R` reference, `W` repeated start. */
	series: string;
	device: DeviceName;
	engine: EngineName;
	path: GraphicsPath;
	n: Figures;
	round: number;
	/** `a` and `b` for the reference at the start and end of a round. */
	part: string;
}

/** `null` if the text is not exactly one run id. */
export function parseRunId(id: string): RunId | null {
	const match = ID.exec(id);
	if (!match || match[0] !== id) return null;
	const [, series, device, engine, path, n, round, part] = match;
	return {
		series: series as string,
		device: device as DeviceName,
		engine: engine as EngineName,
		path: path as GraphicsPath,
		n: Number(n) as Figures,
		round: Number(round),
		part: part as string,
	};
}

/** The only way to a file name in the result folder. */
export function resultFileName(
	id: string,
	variant?: `try${number}` | "drift",
): string {
	if (!parseRunId(id)) throw new Error(`Not a run id: ${JSON.stringify(id)}`);
	return variant ? `${id}.${variant}.json` : `${id}.json`;
}

function plannedRun(
	id: string,
	overrides: Overrides,
	repeatId: string | null = null,
): PlannedRun {
	const { engine, path, n } = parseRunId(id) as RunId;
	const defaults = parseParams(`?engine=${engine}&path=${path}`);
	return { id, params: { ...defaults, n, ...overrides }, repeatId };
}

interface Cell extends Record<EngineName, PlannedRun | null> {
	/** Same in every round, so that the first engine really alternates. */
	index: number;
}

function mainCells(
	device: DeviceName,
	round: number,
	series: readonly SeriesName[],
): Cell[] {
	const cells: Cell[] = [];
	let index = 0;
	for (const plan of SERIES_PLANS) {
		if (!series.includes(plan.series)) continue;
		for (const path of GRAPHICS_PATHS) {
			for (const n of FIGURE_COUNTS) {
				index++;
				if ((plan.runs[device][n] ?? 0) < round) continue;
				const run = (engine: EngineName): PlannedRun | null => {
					if (!plan.engines.includes(engine)) return null;
					const rest = `${device}-${engine}-${path}-${n}-${round}`;
					const repeats = plan.series === "H" && n === 800 && round === 1;
					return plannedRun(
						`${plan.series}-${rest}`,
						plan.overrides,
						repeats ? `W-${rest}` : null,
					);
				};
				cells.push({ index, three: run("three"), babylon: run("babylon") });
			}
		}
	}
	return cells;
}

function ladderCells(engine: EngineName): Cell[] {
	const cells: Cell[] = [];
	for (const path of GRAPHICS_PATHS) {
		LADDER.forEach((overrides, index) => {
			for (const timer of [false, true]) {
				const id = `S${index + 1}${timer ? "G" : ""}-uhd-${engine}-${path}-800-${LADDER_ROUND}`;
				const run = plannedRun(id, { ...overrides, timer });
				cells.push({ index: 0, three: null, babylon: null, [engine]: run });
			}
		});
	}
	return cells;
}

/** Shuffles the cells and brackets them with the refresh and reference runs. */
function buildRound(
	device: DeviceName,
	round: number,
	cells: readonly Cell[],
): PlannedRound {
	const ordered = cells.map((cell) => {
		const pair = [cell.three, cell.babylon];
		if ((cell.index + round) % 2 === 0) pair.reverse();
		return pair.filter((run) => run !== null);
	});
	const random = createRandom(
		SCENE_SEED + 1000 * (DEVICES.indexOf(device) + 1) + round,
	);
	const common = `${device}-three-webgl2-800-${round}`;
	return {
		device,
		round,
		runs: [
			plannedRun(`T-${common}`, { scene: "empty" }),
			plannedRun(`R-${common}a`, {}),
			...shuffleInPlace(ordered, random).flat(),
			plannedRun(`R-${common}b`, {}),
		],
	};
}

export function createPlan({
	devices,
	series = SERIES.filter((name) => name !== "S"),
	ladderEngine,
}: PlanOptions): PlannedRound[] {
	const rounds: PlannedRound[] = [];
	for (const device of devices) {
		for (let round = 1; round <= MAIN_ROUNDS; round++) {
			const cells = mainCells(device, round, series);
			if (cells.length > 0) rounds.push(buildRound(device, round, cells));
		}
		if (series.includes("S") && device === "uhd") {
			if (!ladderEngine) throw new Error("Series S needs an engine");
			rounds.push(buildRound(device, LADDER_ROUND, ladderCells(ladderEngine)));
		}
	}
	return rounds;
}

/** Reverse of `parseParams`. */
export function paramsQuery(params: BenchmarkParams): string {
	const query = new URLSearchParams();
	for (const [name, value] of Object.entries(params)) {
		if (value === null) continue;
		query.set(
			name,
			typeof value === "boolean" ? (value ? "1" : "0") : `${value}`,
		);
	}
	return `?${query}`;
}

/** Query string of the page. `gpu` is the expected part of the GPU name. */
export function runQuery(run: PlannedRun, gpu: string, id = run.id): string {
	return paramsQuery({ ...run.params, gpu, run: id });
}
