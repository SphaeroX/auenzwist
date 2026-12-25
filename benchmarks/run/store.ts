/**
 * Result folder. `<id>.json` is the valid run, `<id>.try<k>.json` an invalid attempt and
 * `<id>.drift.json` a run of a round that was repeated because of drift.
 */

import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { BenchmarkResult } from "../shared/result";
import { parseRunId, resultFileName } from "./plan";

type Variant = `try${number}` | "drift" | undefined;

const FILE = /^([^.]+)(?:\.(try\d+|drift))?\.json$/;

export interface ResultStore {
	/** The valid result of a run. */
	read(id: string): BenchmarkResult | null;
	/** Invalid attempts, oldest first. */
	attempts(id: string): BenchmarkResult[];
	/** The run was measured in a round that had to be repeated. */
	wasSetAside(id: string): boolean;
	/** All valid results. */
	all(): BenchmarkResult[];
	/** Ids with at least one invalid attempt. */
	failedIds(): string[];
	/** Picks the file name from the id and the validity. */
	save(result: BenchmarkResult): Promise<void>;
	setAside(id: string): Promise<void>;
}

/** Reads the folder, or creates it. */
export async function openStore(folder: string): Promise<ResultStore> {
	await mkdir(folder, { recursive: true });
	const valid = new Map<string, BenchmarkResult>();
	const tries = new Map<string, BenchmarkResult[]>();
	const aside = new Set<string>();

	const names = (await readdir(folder)).sort();
	for (const name of names) {
		const match = FILE.exec(name);
		const id = match?.[1];
		if (!id || !parseRunId(id)) continue;
		const variant = match[2] as Variant;
		if (variant === "drift") {
			aside.add(id);
			continue;
		}
		const text = await readFile(join(folder, name), "utf8");
		const result = JSON.parse(text) as BenchmarkResult;
		if (variant) tries.set(id, [...(tries.get(id) ?? []), result]);
		else valid.set(id, result);
	}

	return {
		read: (id) => valid.get(id) ?? null,
		attempts: (id) => tries.get(id) ?? [],
		wasSetAside: (id) => aside.has(id),
		all: () => [...valid.values()],
		failedIds: () => [...tries.keys()],
		async save(result) {
			const { run } = result;
			const attempts = tries.get(run) ?? [];
			const variant: Variant = result.valid
				? undefined
				: `try${attempts.length + 1}`;
			const path = join(folder, resultFileName(run, variant));
			// An abort must not leave half a file under the final name.
			await writeFile(`${path}.tmp`, JSON.stringify(result));
			await rename(`${path}.tmp`, path);
			if (result.valid) valid.set(run, result);
			else tries.set(run, [...attempts, result]);
		},
		async setAside(id) {
			if (!valid.has(id)) return;
			await rename(
				join(folder, resultFileName(id)),
				join(folder, resultFileName(id, "drift")),
			);
			valid.delete(id);
			aside.add(id);
		},
	};
}
