import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

/** The measuring page. The build goes to `dist/benchmarks`, which Git ignores. */
export default defineConfig({
	root: fileURLToPath(new URL(".", import.meta.url)),
	base: "./",
	build: {
		outDir: fileURLToPath(new URL("../dist/benchmarks", import.meta.url)),
		emptyOutDir: true,
		target: "esnext",
		chunkSizeWarningLimit: 5000,
	},
	// Same isolation as the measuring server, for manual checks with `npm run bench:page`.
	server: {
		host: "127.0.0.1",
		headers: {
			"Cross-Origin-Opener-Policy": "same-origin",
			"Cross-Origin-Embedder-Policy": "require-corp",
		},
	},
});
