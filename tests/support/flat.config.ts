/**
 * Runs the game with a flat picture instead of the 3D world, to work on the interface:
 * `npx vite --config tests/support/flat.config.ts`
 */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
	root: fileURLToPath(new URL("../..", import.meta.url)),
	server: { port: 5199, strictPort: true },
	resolve: {
		alias: [
			{
				find: /^.*\/world\/create-view$/,
				replacement: fileURLToPath(new URL("flat-world.ts", import.meta.url)),
			},
		],
	},
});
