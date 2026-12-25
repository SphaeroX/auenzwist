/** `npm run bench:report`: writes the Markdown protocol next to the result files. */

import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { evaluate, type PackageBytes } from "./evaluation";
import { PACKAGE_SIZE_FILE, RESULTS, readJson, SESSION_FILE } from "./paths";
import { renderProtocol } from "./protocol";
import { type Session, sessionNotes } from "./session";
import { openStore } from "./store";

export async function main(args: string[]): Promise<void> {
	const { values } = parseArgs({
		args,
		options: { out: { type: "string", default: RESULTS } },
	});
	if (!existsSync(values.out)) throw new Error(`No results in ${values.out}`);
	const evaluation = evaluate(
		await openStore(values.out),
		await readJson<PackageBytes>(values.out, PACKAGE_SIZE_FILE),
	);
	const session = await readJson<Session>(values.out, SESSION_FILE);
	const path = join(values.out, "protocol.md");
	await writeFile(path, renderProtocol(evaluation, sessionNotes(session)));
	console.log(`Written: ${path}`);
}
