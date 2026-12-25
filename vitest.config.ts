import { defineConfig } from "vitest/config";

/** Draws whole scenes and needs seconds. Beside other tests it runs into its limit. */
const ALONE = ["tests/unit/benchmark-frame.test.ts"];

export default defineConfig({
	test: {
		projects: [
			{
				test: {
					name: "unit",
					include: ["tests/unit/**/*.test.ts"],
					exclude: ALONE,
				},
			},
			{
				test: {
					name: "alone",
					include: ALONE,
					fileParallelism: false,
					sequence: { groupOrder: 1 },
				},
			},
		],
	},
});
