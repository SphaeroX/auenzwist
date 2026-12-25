/** The finished build in a subfolder, as on the project page of GitHub. */
import { expect, test } from "@playwright/test";
import { setFirstBuilding, startMatch } from "../support/first-building";
import { type PagesServer, servePages } from "../support/pages-server";

const PORT = Number(process.env.E2E_PAGES_PORT ?? 4180);
const LIMIT = 25_000_000;
let server: PagesServer;

test.beforeAll(async () => {
	server = await servePages(process.env.E2E_DIST ?? "dist", "spiel", PORT);
});
test.afterAll(() => server?.close());

test("the game runs in a subfolder without a failed or foreign request", async ({
	page,
}) => {
	test.setTimeout(240_000);
	const problems: string[] = [];
	const own = new URL(server.url).origin;
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));
	page.on("requestfailed", (request) =>
		problems.push(`failed: ${request.url()} ${request.failure()?.errorText}`),
	);
	page.on("request", (request) => {
		const { protocol, origin } = new URL(request.url());
		if (/^(https?|wss?):$/.test(protocol) && origin !== own) {
			problems.push(`foreign: ${request.url()}`);
		}
	});

	await page.goto(`${server.url}?seed=7`);
	await startMatch(page);
	await setFirstBuilding(page);

	const broken = await page.locator("img").evaluateAll((images) =>
		images
			.filter((image) => image instanceof HTMLImageElement)
			.filter((image) => image.complete && image.naturalWidth === 0)
			.map((image) => image.src),
	);
	expect(broken).toEqual([]);
	expect(server.missing).toEqual([]);
	expect(problems).toEqual([]);
	// Everything up to the first building, fonts and pictures included.
	expect(server.sent()).toBeGreaterThan(1_000_000);
	expect(server.sent()).toBeLessThan(LIMIT);
	test.info().annotations.push({
		type: "first download",
		description: `${(server.sent() / 1e6).toFixed(2)} MB`,
	});

	for (const name of ["BabylonJS-LICENSE.txt", "Alegreya-OFL.txt"]) {
		const answer = await page.request.get(`${server.url}licenses/${name}`);
		expect(answer.status(), name).toBe(200);
	}
});
