/** Works through a plan: retries, drift and resuming. Research document, section 6.4. */

import type { BenchmarkResult } from "../shared/result";
import { driftExceeded } from "./decision";
import { type PlannedRound, type PlannedRun, parseRunId } from "./plan";
import type { ResultStore } from "./store";

export const MAX_ATTEMPTS = 3;

export interface CampaignOptions {
	plan: readonly PlannedRound[];
	store: ResultStore;
	log(message: string): void;
	/**
	 * Measures one run, and its repeated start if planned. Failures of the run belong into
	 * the result. A rejection stops the campaign, for example without mains power.
	 */
	execute(run: PlannedRun, round: PlannedRound): Promise<BenchmarkResult[]>;
}

export function isOpen(store: ResultStore, id: string): boolean {
	return !store.read(id) && store.attempts(id).length < MAX_ATTEMPTS;
}

/** Mean frame times of the reference runs at both ends, `null` if one is missing. */
export function roundDrift(
	store: ResultStore,
	round: PlannedRound,
): { before: number; after: number; exceeded: boolean } | null {
	const [first, last] = [round.runs[1], round.runs.at(-1)].map((run) =>
		run ? store.read(run.id)?.summary.dtMean : null,
	);
	if (!first || !last) return null;
	return { before: first, after: last, exceeded: driftExceeded(first, last) };
}

/** False for the refresh interval and the references, which every round has. */
export function isMeasured(id: string): boolean {
	const series = parseRunId(id)?.series;
	return series !== "T" && series !== "R";
}

/**
 * New runs would get no reference at their end. Runs of an interrupted drift repetition may
 * go on: their round is measured again as a whole.
 */
function assertReferenceAhead(store: ResultStore, round: PlannedRound): void {
	if (isOpen(store, lastId(round))) return;
	const late = round.runs.find(
		({ id }) => isMeasured(id) && isOpen(store, id) && !store.wasSetAside(id),
	);
	if (late) {
		throw new Error(
			`${late.id} is open, but the last reference of its round is done. Measure all series in one call, or use another folder with --out.`,
		);
	}
}

const lastId = (round: PlannedRound) => (round.runs.at(-1) as PlannedRun).id;

export async function runCampaign(options: CampaignOptions): Promise<void> {
	const { plan, store, log, execute } = options;

	async function measureRound(round: PlannedRound): Promise<void> {
		for (const run of round.runs) {
			while (isOpen(store, run.id)) {
				const results = await execute(run, round);
				for (const result of results) {
					await store.save(result);
					const state = result.valid ? "ok" : result.errors.join("; ");
					log(`${result.run}: ${state}`);
				}
			}
			if (run === round.runs[0] && !store.read(run.id)) {
				throw new Error(`${run.id} failed, the refresh interval is unknown`);
			}
		}
	}

	for (const round of plan) assertReferenceAhead(store, round);
	for (const round of plan) {
		await measureRound(round);
		if (!roundDrift(store, round)?.exceeded) continue;
		const name = `${round.device}, round ${round.round}`;
		if (store.wasSetAside(lastId(round))) {
			log(`${name}: still drifting after the repetition`);
			continue;
		}
		log(`${name}: drift above 5 %, repeating the round once`);
		// The last reference marks the repetition. The first one goes after it, so that an
		// abort in between leaves a round that is measured again.
		const [refresh, first, ...rest] = round.runs as [PlannedRun, PlannedRun];
		for (const run of [refresh, ...(rest as PlannedRun[]), first]) {
			await store.setAside(run.id);
			if (run.repeatId) await store.setAside(run.repeatId);
		}
		await measureRound(round);
		if (roundDrift(store, round)?.exceeded) {
			log(`${name}: still drifting after the repetition`);
		}
	}
}
