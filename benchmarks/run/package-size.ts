/** `npm run bench:size`: stores the script size per engine for the evaluation. */

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { ENGINES } from "../shared/params";
import type { PackageBytes } from "./evaluation";
import { packageBytes } from "./page-build";
import { PACKAGE_SIZE_FILE, RESULTS } from "./paths";

export async function main(args: string[]): Promise<void> {
	const { values } = parseArgs({
		args,
		options: { out: { type: "string", default: RESULTS } },
	});
	for (const engine of ENGINES) {
		if (!existsSync(`benchmarks/${engine}/adapter.ts`)) {
			throw new Error(`There is no adapter for ${engine}`);
		}
	}
	const sizes: PackageBytes = {
		three: await packageBytes("three"),
		babylon: await packageBytes("babylon"),
	};
	await mkdir(values.out, { recursive: true });
	await writeFile(join(values.out, PACKAGE_SIZE_FILE), JSON.stringify(sizes));
	console.log(`Written: ${join(values.out, PACKAGE_SIZE_FILE)}`);
}
