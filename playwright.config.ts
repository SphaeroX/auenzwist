import { defineConfig, devices } from "@playwright/test";

/** Need the GPUs of the measuring laptop and the installed Chrome. */
const BENCHMARKS = "**/benchmark-*.spec.ts";
/** Play the finished build, with software graphics too slow for every browser. */
const DEMO = [
	"**/build-bar-focus.spec.ts",
	"**/demo.spec.ts",
	"**/end-panel.spec.ts",
	"**/file-course.spec.ts",
	"**/folk-determinism.spec.ts",
	"**/folk.spec.ts",
	"**/found-quality.spec.ts",
	"**/graphics.spec.ts",
	"**/guide.spec.ts",
	"**/halted-display.spec.ts",
	"**/houses-determinism.spec.ts",
	"**/houses.spec.ts",
	"**/keyboard-way.spec.ts",
	"**/land.spec.ts",
	"**/letter.spec.ts",
	"**/loading.spec.ts",
	"**/march-determinism.spec.ts",
	"**/memory.spec.ts",
	"**/mood-window.spec.ts",
	"**/pages.spec.ts",
	"**/prove.spec.ts",
	"**/research-bastions-determinism.spec.ts",
	"**/research-bastions.spec.ts",
	"**/research-campaign-determinism.spec.ts",
	"**/research-campaign.spec.ts",
	"**/research-commerce-determinism.spec.ts",
	"**/research-commerce.spec.ts",
	"**/research-determinism.spec.ts",
	"**/research-foe-gate.spec.ts",
	"**/research-fortress-determinism.spec.ts",
	"**/research-fortress.spec.ts",
	"**/research-keep-name.spec.ts",
	"**/research-mouse.spec.ts",
	"**/research.spec.ts",
	"**/research-trade-determinism.spec.ts",
	"**/research-trade.spec.ts",
	"**/research-war-determinism.spec.ts",
	"**/research-war.spec.ts",
	"**/rights-determinism.spec.ts",
	"**/rights.spec.ts",
	"**/saves-page-end.spec.ts",
	"**/saves.spec.ts",
	"**/settings-tabs.spec.ts",
	"**/settings.spec.ts",
	"**/siege-determinism.spec.ts",
	"**/siege.spec.ts",
	"**/sound-hidden.spec.ts",
	"**/sound-music.spec.ts",
	"**/sound.spec.ts",
	"**/steward.spec.ts",
	"**/town-determinism.spec.ts",
	"**/trade-bar.spec.ts",
	"**/trade-determinism.spec.ts",
	"**/trade.spec.ts",
	"**/way-field.spec.ts",
	"**/walls-determinism.spec.ts",
	"**/walls.spec.ts",
	"**/war-determinism.spec.ts",
	"**/war-pause.spec.ts",
	"**/war.spec.ts",
	"**/ways-determinism.spec.ts",
	"**/ways.spec.ts",
];
/** The same match in every browser. */
const DETERMINISM = "**/determinism.spec.ts";
const PORT = process.env.E2E_PORT ?? "4179";
const DEMO_URL = `http://127.0.0.1:${PORT}`;
/** Folder of a build that is already finished; without it the tests build first. */
const finished = process.env.E2E_DIST;
const preview = `npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`;
const benchmark = { channel: "chrome", headless: true };

/** The benchmarks bring their own server; nothing else may run beside a measurement. */
const chosen = [...process.argv.join(" ").matchAll(/--project[= ](\S+)/g)];
const onlyBenchmarks =
	chosen.length > 0 && chosen.every(([, name]) => name?.startsWith("bench"));

/** E2E_SHARD=2/4 plays the second of four parts, as the machines of GitHub do side by side. */
function shardOf(setting: string | undefined) {
	if (!setting) return null;
	const [, current = 0, total = 0] =
		/^(\d+)\/(\d+)$/.exec(setting)?.map(Number) ?? [];
	if (current < 1 || current > total) {
		throw new Error(`E2E_SHARD is "${setting}", expected for example 2/4`);
	}
	return { current, total };
}

export default defineConfig<object, { gpu: string }>({
	testDir: "tests/e2e",
	shard: shardOf(process.env.E2E_SHARD),
	// Drawing in software takes all cores; side by side the tests would run into their limits.
	workers: process.env.E2E_SOFTWARE ? 1 : undefined,
	webServer: onlyBenchmarks
		? undefined
		: {
				command: finished
					? `${preview} --outDir "${finished}"`
					: `npm run build && ${preview}`,
				url: DEMO_URL,
				timeout: 180_000,
			},
	projects: [
		{
			name: "chromium",
			testIgnore: BENCHMARKS,
			use: {
				...devices["Desktop Chrome"],
				baseURL: DEMO_URL,
				// E2E_CHANNEL=chrome takes the installed Chrome instead of the downloaded browser.
				channel: process.env.E2E_CHANNEL,
				screenshot: "only-on-failure",
				// E2E_SOFTWARE=1 draws without a GPU, as on the machines of GitHub. Fewer pixels
				// make an image 2.3 times as fast there; layout and mouse positions stay the same.
				...(process.env.E2E_SOFTWARE && { deviceScaleFactor: 0.25 }),
				launchOptions: {
					args: process.env.E2E_SOFTWARE
						? ["--use-angle=swiftshader", "--disable-gpu"]
						: [],
				},
			},
		},
		{
			name: "firefox",
			testIgnore: [BENCHMARKS, ...DEMO],
			use: { ...devices["Desktop Firefox"], baseURL: DEMO_URL },
		},
		{
			name: "webkit",
			testIgnore: [BENCHMARKS, ...DEMO],
			use: { ...devices["Desktop Safari"], baseURL: DEMO_URL },
		},
		{
			name: "mobile",
			// The same engine as `chromium`.
			testIgnore: [BENCHMARKS, ...DEMO, DETERMINISM],
			use: { ...devices["Pixel 7 landscape"] },
		},
		{
			name: "benchmark-uhd",
			testMatch: BENCHMARKS,
			use: { ...benchmark, gpu: "Intel" },
		},
		{
			name: "benchmark-rtx",
			testMatch: BENCHMARKS,
			use: { ...benchmark, gpu: "NVIDIA" },
		},
	],
});
