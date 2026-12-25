/** Starts a TypeScript command line tool of this folder: `node start.mjs <name> [options]`. */

import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const TOOLS = ["laptop", "make-report", "package-size"];
const [name, ...rest] = process.argv.slice(2);
if (!TOOLS.includes(name)) {
	console.error(`Unknown tool, expected one of ${TOOLS.join(", ")}`);
	process.exit(2);
}
const file = fileURLToPath(new URL(`./${name}.ts`, import.meta.url));
try {
	const { module } = await runnerImport(file, {
		configFile: false,
		logLevel: "warn",
	});
	await module.main(rest);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
}
