/** German Markdown protocol of an evaluation. */

import {
	ENGINES,
	type EngineName,
	GRAPHICS_PATHS,
	type GraphicsPath,
} from "../shared/params";
import type { BenchmarkResult } from "../shared/result";
import {
	type CellOutcome,
	type DecisionRule,
	GOAL_MS,
	type Metric,
	type Spread,
	spread,
} from "./decision";
import type { Evaluation, StoredRun } from "./evaluation";
import type { DeviceName } from "./plan";

const MISSING = "nicht gemessen";

const ENGINE: Record<EngineName, string> = {
	three: "Three.js",
	babylon: "Babylon.js",
};
const PATH: Record<GraphicsPath, string> = {
	webgpu: "WebGPU",
	webgl2: "WebGL2",
};
const DEVICE: Record<DeviceName, string> = {
	uhd: "Laptop, Intel UHD (gewertet)",
	rtx: "Laptop, RTX 4080 (nur berichtet)",
};
const OUTCOME: Record<CellOutcome, string> = {
	...ENGINE,
	tie: "unentschieden",
	dropped: "entfällt, beide starten nicht",
	incomplete: "unvollständig",
};
const METRIC: Record<Metric, string> = {
	bottleneck: "Engpasszeit t_B",
	"frame-time": "mittlere Bildzeit",
};
const RULE: Record<DecisionRule, string> = {
	required: "Muss-Kriterium 7.1: startet nicht auf beiden Wegen",
	incomplete: "Es fehlen Messungen oder die Paketgröße.",
	"both-cells": "gewinnt beide gewerteten Zellen",
	goals: "Stichfolge 1, mehr erreichte Ziele",
	cells: "Stichfolge 2, mehr gewonnene Zellen",
	"large-webgl2":
		"Stichfolge 3, mindestens 10 % niedriger bei 2.000 Figuren mit WebGL2",
	package: "Stichfolge 4, mindestens 100 kB kleineres Paket",
	default: "Stichfolge 5, die Echtzeitprobe läuft schon mit Three.js",
};

function number(value: number | null | undefined, digits = 2): string {
	if (value === null || value === undefined) return MISSING;
	return value.toLocaleString("de-DE", {
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
	});
}

function range(value: Spread | null | undefined, digits = 2): string {
	if (!value) return MISSING;
	const { median, min, max } = value;
	if (min === max) return number(median, digits);
	return `${number(median, digits)} (${number(min, digits)} bis ${number(max, digits)})`;
}

const cellText = (text: string) =>
	text.replaceAll("|", "\\|").replace(/\s+/g, " ").trim();

function table(head: readonly string[], rows: readonly string[][]): string[] {
	if (rows.length === 0) return ["Keine Einträge.", ""];
	const line = (cells: readonly string[]) =>
		`| ${cells.map(cellText).join(" | ")} |`;
	return [line(head), line(head.map(() => "---")), ...rows.map(line), ""];
}

/** Median, minimum and maximum over the runs. `null` if one run lacks the value. */
function over(
	results: readonly BenchmarkResult[],
	read: (result: BenchmarkResult) => number | null,
): Spread | null {
	const values = results.map(read).filter((value) => value !== null);
	return values.length > 0 && values.length === results.length
		? spread(values)
		: null;
}

/** Runs of the same series, device, figures, path and engine. */
function groups(runs: readonly StoredRun[]): StoredRun[][] {
	const byKey = new Map<string, StoredRun[]>();
	for (const run of runs) {
		const { device, series, n, path, engine } = run.id;
		const figures = String(n).padStart(4, "0");
		const key = [device, series, figures, path, engine].join();
		byKey.set(key, [...(byKey.get(key) ?? []), run]);
	}
	return [...byKey.entries()]
		.sort(([a], [b]) => (a < b ? -1 : 1))
		.map(([, group]) => group);
}

function decisionPart(evaluation: Evaluation): string[] {
	const { decision, cells, packageBytes, largeWebgl2 } = evaluation;
	const lines = ["## Entscheidung", ""];
	lines.push(
		decision.winner
			? `Gewählt: **${ENGINE[decision.winner]}** (${RULE[decision.rule]}).`
			: `Keine Entscheidung. ${RULE[decision.rule]}`,
		"",
		"Voraussetzung ist der Standbildvergleich nach 6.7. Dieses Protokoll prüft ihn nicht.",
		"",
	);
	if (cells) {
		const goal = (value: boolean | null) =>
			value === null ? MISSING : value ? "ja" : "nein";
		lines.push(
			...table(
				[
					"Zelle",
					"Ergebnis",
					"Kennwert",
					"Figuren",
					"Three.js in ms",
					"Babylon.js in ms",
					`Ziel ${number(GOAL_MS, 1)} ms: Three.js`,
					"Ziel: Babylon.js",
				],
				GRAPHICS_PATHS.map((path) => {
					const cell = cells[path];
					return [
						`Intel UHD, ${PATH[path]}`,
						OUTCOME[cell.outcome],
						cell.metric ? METRIC[cell.metric] : MISSING,
						number(cell.figures, 0),
						range(cell.values?.three),
						range(cell.values?.babylon),
						goal(cell.goal.three),
						goal(cell.goal.babylon),
					];
				}),
			),
		);
	}
	if (largeWebgl2) {
		const { metric, values, inconclusive } = largeWebgl2;
		lines.push(
			`2.000 Figuren mit WebGL2 (${METRIC[metric]}): Three.js ${range(values.three)} ms, Babylon.js ${range(values.babylon)} ms${inconclusive ? ", nach der Rasterregel nicht aussagekräftig" : ""}.`,
			"",
		);
	}
	const size = (engine: EngineName) =>
		packageBytes ? `${number(packageBytes[engine], 0)} Byte` : MISSING;
	lines.push(
		`Paketgröße (minifiziert, gzip): Three.js ${size("three")}, Babylon.js ${size("babylon")}.`,
		"",
	);
	return lines;
}

function devicePart(
	evaluation: Evaluation,
	notes: readonly string[],
): string[] {
	const seen = new Map<string, string[]>();
	for (const { id, result } of evaluation.runs) {
		const { device, active } = result;
		const size = active ? `${active.width} x ${active.height}` : MISSING;
		const row = [
			DEVICE[id.device],
			PATH[id.path],
			device.gpu,
			device.browser,
			device.os,
			size,
			active?.webgpuFeatureLevel ?? "entfällt",
		];
		seen.set(row.join(), row);
	}
	return [
		"## Geräte",
		"",
		...table(
			["Gerät", "Weg", "GPU", "Browser", "System", "Auflösung", "WebGPU-Stufe"],
			[...seen.values()],
		),
		...notes.flatMap((note) => [note, ""]),
	];
}

function valuesPart(evaluation: Evaluation): string[] {
	const lines = [
		"## Messwerte",
		"",
		"Median der Läufe, in Klammern Minimum und Maximum. Zeiten in ms. Ein Einzellauf ist nur ein Hinweis. H Hauptvergleich, G mit GPU-Sonde, E Einzelgebäude, L lineare Ausgabe, M Kantenglättung, S Sparstufe (G am Ende: mit Sonde), T leere Szene, R Referenz, W wiederholter Start.",
		"",
	];
	for (const device of ["uhd", "rtx"] as const) {
		const own = groups(
			evaluation.runs.filter((run) => run.id.device === device),
		);
		if (own.length === 0) continue;
		lines.push(
			`### ${DEVICE[device]}`,
			"",
			...table(
				[
					"Reihe",
					"Figuren",
					"Weg",
					"Engine",
					"Läufe",
					"Bildzeit",
					"Bilder/s",
					"1-%-Tiefstwert",
					"CPU",
					"GPU",
					"Vorarbeit",
					"Aufrufe",
					"Start gesamt",
					"Erstes Bild",
					"GPU-Speicher in MiB",
					"JS-Speicher in MiB",
				],
				own.map((group) => {
					const { id } = group[0] as StoredRun;
					const results = group.map(({ result }) => result);
					const mib = (bytes: number | null) =>
						bytes === null ? null : bytes / 2 ** 20;
					// Measured in one run per combination only.
					const withMemory = results.filter((r) => r.memory.jsBytes !== null);
					return [
						id.series,
						number(id.n, 0),
						PATH[id.path],
						ENGINE[id.engine],
						String(results.length),
						range(over(results, (r) => r.summary.dtMean)),
						range(
							over(results, (r) => r.summary.meanFps),
							1,
						),
						range(
							over(results, (r) => r.summary.low1Fps),
							1,
						),
						range(over(results, (r) => r.summary.cpuP50)),
						range(over(results, (r) => r.summary.gpuP50)),
						range(over(results, (r) => medianOf(r.frames.prepareMs))),
						range(
							over(results, (r) => r.scene.drawCalls),
							0,
						),
						range(
							over(results, (r) => r.load.totalMs),
							0,
						),
						range(
							over(results, (r) => r.load.firstFrameMs),
							0,
						),
						range(
							over(results, (r) => mib(r.memory.gpuCalculatedBytes)),
							1,
						),
						range(
							over(withMemory, (r) => mib(r.memory.jsBytes)),
							1,
						),
					];
				}),
			),
		);
	}
	return lines;
}

function medianOf(values: readonly number[]): number | null {
	return values.length > 0 ? spread(values).median : null;
}

function conditionsPart(evaluation: Evaluation): string[] {
	return [
		"## Runden und Drift",
		"",
		...table(
			[
				"Gerät",
				"Runde",
				"T0 in ms",
				"Referenz davor",
				"Referenz danach",
				"Drift über 5 %",
				"wiederholt",
			],
			evaluation.rounds.map((round) => [
				DEVICE[round.device],
				String(round.round),
				number(round.refreshMs),
				number(round.before),
				number(round.after),
				round.exceeded === null
					? "Drift nicht geprüft"
					: round.exceeded
						? "ja"
						: "nein",
				round.repeated ? "ja" : "nein",
			]),
		),
		"## Ungültige Versuche",
		"",
		`${evaluation.failures.length} Versuche waren ungültig.`,
		"",
		...table(
			["Lauf", "Grund", "gültig wiederholt"],
			evaluation.failures.map(({ id, errors, replaced }) => [
				id,
				errors.join("; "),
				replaced ? "ja" : "nein",
			]),
		),
	];
}

/** `notes` are further lines about the devices, see `sessionNotes`. */
export function renderProtocol(
	evaluation: Evaluation,
	notes: readonly string[] = [],
): string {
	const engines = ENGINES.map((engine) => {
		const run = evaluation.runs.find(
			({ id, result }) => id.engine === engine && result.active,
		);
		return `${ENGINE[engine]} ${run?.result.active?.engineVersion ?? MISSING}`;
	});
	return `${[
		"# Messprotokoll Engine-Vergleich",
		"",
		`Erzeugt aus den Ergebnisdateien mit \`npm run bench:report\`. Versionen: ${engines.join(", ")}.`,
		"",
		...decisionPart(evaluation),
		...devicePart(evaluation, notes),
		...valuesPart(evaluation),
		...conditionsPart(evaluation),
	]
		.join("\n")
		.trimEnd()}\n`;
}
