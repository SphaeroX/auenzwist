/** Builds of the measuring page. */

import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build, type Plugin } from "vite";
import type { EngineName } from "../shared/params";

const CONFIG_FILE = resolve("benchmarks/vite.config.ts");

export interface PageBuild {
	/** Contents by URL path, for the measuring server. */
	files: Map<string, Buffer>;
	/** Changes with every change of the measured code. */
	hash: string;
}

async function buildPage(
	mode: string,
	plugins: Plugin[] = [],
): Promise<PageBuild> {
	const result = await build({
		configFile: CONFIG_FILE,
		mode,
		plugins,
		logLevel: "warn",
		build: { write: false },
	});
	if (!("output" in result)) throw new Error("Unexpected build result");
	const files = new Map<string, Buffer>();
	const hash = createHash("sha256");
	const sorted = [...result.output].sort((a, b) =>
		a.fileName < b.fileName ? -1 : 1,
	);
	for (const item of sorted) {
		const content = Buffer.from(
			item.type === "chunk" ? item.code : item.source,
		);
		files.set(`/${item.fileName}`, content);
		hash.update(item.fileName).update(content);
	}
	return { files, hash: hash.digest("hex") };
}

export const buildMeasuringPage = (fake: boolean): Promise<PageBuild> =>
	buildPage(fake ? "fake" : "production");

/** Scripts of a page with one engine only, minified and gzipped. */
export async function packageBytes(engine: EngineName): Promise<number> {
	const other = engine === "three" ? "babylon" : "three";
	const { files } = await buildPage("production", [
		{
			name: "drop-other-engine",
			enforce: "pre",
			load: (id) =>
				id.replaceAll("\\", "/").endsWith(`/${other}/adapter.ts`)
					? "export {}"
					: null,
		},
	]);
	let bytes = 0;
	for (const [name, content] of files) {
		if (name.endsWith(".js")) bytes += gzipSync(content, { level: 9 }).length;
	}
	return bytes;
}
