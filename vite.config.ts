import { defineConfig } from "vite";

export default defineConfig({
	// Relative paths, so the finished game also runs in a subfolder.
	base: "./",
	build: {
		target: "es2023",
		// The 3D engine is one large part on purpose.
		chunkSizeWarningLimit: 4000,
	},
	worker: { format: "es" },
});
