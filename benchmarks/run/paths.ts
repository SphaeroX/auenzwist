/** Places of the command line tools. They run in the project folder, like all npm scripts. */

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const RESULTS = resolve("benchmarks/results");
export const PACKAGE_SIZE_FILE = "package-size.json";
export const SESSION_FILE = "session.json";

export async function readJson<T>(
	folder: string,
	name: string,
): Promise<T | null> {
	const path = join(folder, name);
	return existsSync(path) ? JSON.parse(await readFile(path, "utf8")) : null;
}
