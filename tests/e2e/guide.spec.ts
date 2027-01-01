/**
 * Follows the introduction from the first goal to the last in the finished build, once with the
 * mouse and once with the finger. No key is pressed: whoever only has one of the two gets there.
 */
import { readFileSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { decodeMap } from "../../src/sim/decode";
import { loadEngine } from "../../src/sim/engine";

const SEED = 7;
/** Faster, the peace would be over before the finger has a squad. */
const TEMPO = 6;
const SIZE = { width: 1280, height: 720 };
/** Where the map jumped to lies in the middle of the picture. */
const MIDDLE = { x: SIZE.width / 2, y: SIZE.height / 2 };
/**
 * Tiles from the middle of the castle of the opponent. In peace nobody may come nearer than 16;
 * the goal is reached at 12 before its wall.
 */
const WAITING = [20, 22, 24];
const NEAR = [13, 14, 11];
/** Beside the way between the castles, on which his men come. */
const SIDES = [Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4];
const TOTAL = 6;

interface Spot {
	x: number;
	y: number;
}

/** Places on the ground, clear of header, guide, and build bar. */
const SPOTS: Spot[] = Array.from({ length: 160 }, (_, i) => ({
	x: 60 + (i % 16) * 60,
	y: 110 + Math.floor(i / 16) * 40,
}));

/** What differs between mouse and finger. */
interface Hand {
	press(target: Locator): Promise<void>;
	/** Shows the preview there. */
	point(spot: Spot): Promise<void>;
	/** Sets the building whose preview stands there. Refused where the place is bad after all. */
	set(name: string, spot: Spot): Promise<void>;
	choose(spot: Spot): Promise<void>;
	/** Chooses all own squads in the frame. */
	frame(from: Spot, to: Spot): Promise<void>;
	/** Sends the chosen squad there. */
	send(spot: Spot): Promise<void>;
	/** Jumps on the overview map. */
	jump(picture: Locator, position: Spot): Promise<void>;
}

const mouse = (page: Page): Hand => ({
	press: (target) => target.click(),
	point: ({ x, y }) => page.mouse.move(x, y),
	set: (_, { x, y }) => page.mouse.click(x, y),
	choose: ({ x, y }) => page.mouse.click(x, y),
	frame: async (from, to) => {
		await page.mouse.move(from.x, from.y);
		await page.mouse.down();
		await page.mouse.move(to.x, to.y, { steps: 4 });
		await page.mouse.up();
	},
	send: ({ x, y }) => page.mouse.click(x, y, { button: "right" }),
	jump: (picture, position) => picture.click({ position }),
});

const finger = (page: Page): Hand => {
	const tap = ({ x, y }: Spot) => page.touchscreen.tap(x, y);
	return {
		press: (target) => target.tap(),
		point: tap,
		set: async (name) => {
			const confirm = page.getByRole("button", { name: `${name} bauen` });
			await confirm.tap({ timeout: 1000 }).catch(() => {});
		},
		choose: tap,
		frame: async (from, to) => {
			await button(page, "Mehrere").tap();
			// Playwright can only tap, a drag needs the protocol of the browser.
			const session = await page.context().newCDPSession(page);
			const touch = (type: "touchStart" | "touchMove", spot: Spot) =>
				session.send("Input.dispatchTouchEvent", { type, touchPoints: [spot] });
			await touch("touchStart", from);
			for (const share of [0.2, 0.6, 1]) {
				await touch("touchMove", {
					x: from.x + (to.x - from.x) * share,
					y: from.y + (to.y - from.y) * share,
				});
			}
			// Resting before the end: after a swipe Chrome swallows the next tap.
			await page.waitForTimeout(300);
			await touch("touchMove", to);
			await session.send("Input.dispatchTouchEvent", {
				type: "touchEnd",
				touchPoints: [],
			});
			await session.detach();
		},
		send: tap,
		jump: (picture, position) => picture.tap({ position }),
	};
};

const button = (page: Page, name: string | RegExp) =>
	page.getByRole("button", { name, exact: typeof name === "string" });
const guide = (page: Page) => page.locator(".ui-guide");
const isAt = (page: Page, step: number, title: string) =>
	test.step(`goal ${step}: ${title}`, async () => {
		await expect(guide(page)).toContainText(
			`Erste Schritte, ${step} von ${TOTAL}`,
			{ timeout: 150_000 },
		);
		await expect(guide(page)).toContainText(title);
	});

/** Halted, so that a slow picture does not cost the match its peace. Orders count once it goes on. */
async function halted<T>(page: Page, hand: Hand, act: () => Promise<T>) {
	await hand.press(button(page, "Pause"));
	await expect(button(page, "Weiter")).toBeVisible();
	const result = await act();
	await hand.press(button(page, "Weiter"));
	return result;
}

async function build(page: Page, hand: Hand, name: string): Promise<Spot> {
	const tile = button(page, new RegExp(`^${name}, `));
	if (!(await tile.isVisible())) await hand.press(button(page, "Bauen"));
	await expect(tile).not.toHaveAttribute("aria-disabled", "true", {
		timeout: 150_000,
	});
	return halted(page, hand, () => setDown(page, hand, name, tile));
}

async function setDown(page: Page, hand: Hand, name: string, tile: Locator) {
	await hand.press(tile);
	const place = page.getByRole("group", { name: `${name} platzieren` });
	const answer = place.getByRole("status");
	for (const spot of SPOTS) {
		await hand.point(spot);
		await expect(answer).not.toHaveText(/Zeig mit der Maus/);
		if ((await answer.textContent()) !== "Guter Platz.") continue;
		await hand.set(name, spot);
		// The text can still belong to the spot before; then the site is refused.
		const isBuilt = await place
			.waitFor({ state: "detached", timeout: 1500 })
			.then(() => true)
			.catch(() => false);
		if (isBuilt) return spot;
	}
	throw new Error(`no place for ${name}`);
}

/** Places around the castle of the opponent on the overview map, as shares of its edge. */
async function around(distances: readonly number[]): Promise<Spot[]> {
	const engine = await loadEngine(
		readFileSync("src/sim/generated/sim.wasm") as never,
	);
	const houses = { own: "binsenfurt", foe: "sturmhut" } as const;
	engine.create(SEED, 0, { size: 128, seats: 2 }, houses);
	const { castles, width } = decodeMap(engine.map(), engine.places());
	// The tile of a castle is its corner.
	const [own, foe] = castles.map(({ x, y }) => ({ x: x + 4, y: y + 4 }));
	if (!own || !foe) throw new Error("no castles");
	const home = Math.atan2(own.y - foe.y, own.x - foe.x);
	return SIDES.flatMap((side) =>
		distances.map((distance) => ({
			x: (foe.x + Math.cos(home + side) * distance) / width,
			y: (foe.y + Math.sin(home + side) * distance) / width,
		})),
	).filter(({ x, y }) => Math.min(x, y) > 0.03 && Math.max(x, y) < 0.97);
}

async function followGuide(page: Page, hand: Hand): Promise<void> {
	const problems: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error") problems.push(message.text());
	});
	page.on("pageerror", (error) => problems.push(error.message));
	const [waiting, near] = [await around(WAITING), await around(NEAR)];

	await page.goto(`/?seed=${SEED}&tempo=${TEMPO}`);
	await hand.press(button(page, /^Partie beginnen/));
	await expect(button(page, /^Holz: /)).toBeVisible({ timeout: 150_000 });

	await isAt(page, 1, "Baue einen Holzfäller");
	await page.screenshot({ path: test.info().outputPath("guide.png") });
	await build(page, hand, "Holzfäller");
	await isAt(page, 2, "Sorge für Nahrung");
	await build(page, hand, "Garten");
	await isAt(page, 3, "Schaffe Wohnraum");
	await build(page, hand, "Wohnhaus");
	await isAt(page, 4, "Baue ein Waffenhaus");
	await build(page, hand, "Steinbruch");
	const barracks = await build(page, hand, "Waffenhaus");
	await isAt(page, 5, "Rüste einen Trupp aus");

	const closeBuild = button(page, "Bauen schließen");
	if (await closeBuild.isVisible()) await hand.press(closeBuild);
	const spearmen = button(page, /^Spießknechte: /);
	await expect(async () => {
		// Somebody may just walk past, or the letter comes in between.
		await hand.choose(barracks);
		await expect(spearmen).toBeVisible({ timeout: 2000 });
	}).toPass({ timeout: 60_000 });
	await expect(spearmen).not.toHaveAttribute("aria-disabled", "true", {
		timeout: 120_000,
	});
	await hand.press(spearmen);

	await test.step("goal 6: before the castle of the opponent", async () => {
		await expect(guide(page)).toContainText(/Rat für die (Fehde|Forschung)/, {
			timeout: 150_000,
		});
		await expect(page.getByText("Kein Auftrag")).toBeVisible({
			timeout: 150_000,
		});
		const deselect = button(page, "Auswahl aufheben");
		await expect(async () => {
			// When the letter lies above, the first press only closes the letter.
			if (await deselect.isVisible()) await hand.press(deselect);
			await expect(deselect).toBeHidden({ timeout: 500 });
		}).toPass();
		await hand.frame({ x: 20, y: 80 }, { x: 960, y: 640 });
		const squad = page.getByRole("region", { name: "Spießknechte" });
		await expect(squad).toBeVisible();

		const picture = page.locator(".ui-map-picture");
		const sendTo = async (place: Spot) => {
			await hand.press(button(page, "Karte"));
			const edge = (await picture.boundingBox())?.width ?? 0;
			await hand.jump(picture, { x: place.x * edge, y: place.y * edge });
			await hand.press(button(page, "Karte schließen"));
			// The camera glides there; before it rests, the order would go elsewhere.
			await page.waitForTimeout(2000);
			await hand.send(MIDDLE);
		};
		// In peace the squad waits where it may, else his men would kill it on the way.
		let tries = 0;
		await expect(async () => {
			await halted(page, hand, () =>
				sendTo(waiting[tries++ % waiting.length] as Spot),
			);
			await expect(page.getByText("Kein Auftrag")).toBeHidden({
				timeout: 1000,
			});
			await expect(squad).toBeVisible();
		}).toPass({ timeout: 60_000 });
		// The markets become free together with the end of the peace.
		await expect(page.locator(".azs-match-tab")).toBeVisible({
			timeout: 120_000,
		});
		tries = 0;
		await expect(async () => {
			await halted(page, hand, () =>
				sendTo(near[tries++ % near.length] as Spot),
			);
			await expect(guide(page)).toBeHidden({ timeout: 8000 });
		}).toPass({ timeout: 60_000 });
		// Halted, because at this tempo a battle warns so often that nothing else is ever told.
		await hand.press(button(page, "Pause"));
		// Not only that the guide is gone: it also goes when the match is lost.
		await expect(
			page.getByText(
				"Die ersten Schritte sind getan. Nun entscheidest du allein.",
			),
		).toBeVisible({ timeout: 60_000 });
	});
	expect(problems).toEqual([]);
}

test.describe("the introduction", () => {
	test.use({ viewport: SIZE });

	test("can be followed to its end with the mouse alone", async ({ page }) => {
		test.setTimeout(480_000);
		await followGuide(page, mouse(page));
	});
});

test.describe("the introduction on a touch screen", () => {
	test.use({ viewport: SIZE, hasTouch: true });

	test("can be followed to its end with the finger alone", async ({ page }) => {
		test.setTimeout(480_000);
		await followGuide(page, finger(page));
	});
});
