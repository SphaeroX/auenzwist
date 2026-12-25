/** What the size of a land changes: pictures of the ground, plants, ways, markets, camera. */
import { describe, expect, it } from "vitest";
import {
	type BuildingState,
	METERS_PER_TILE,
	TERRAINS,
} from "../../src/sim/protocol";
import { CameraRig, sphereInView } from "../../src/world/camera-rig";
import { createGround, MARGIN } from "../../src/world/ground";
import { groundPixelsFor } from "../../src/world/ground-paint";
import { InstanceList } from "../../src/world/instance-list";
import { layOutMarkets } from "../../src/world/markets";
import { clearPlots, plantNature } from "../../src/world/nature";
import { createRandom } from "../../src/world/noise";
import { QUALITY_SETTINGS } from "../../src/world/quality";
import { cullScatter, Scatter } from "../../src/world/scatter";
import { marketCrossModel, stallModel } from "../../src/world/scenery-models";
import { distanceToWays, layOutWays } from "../../src/world/ways";
import { paintWear, WEAR_SIZE, wearSizeFor } from "../../src/world/wear";
import { newLand } from "../support/new-land";
import { buildingAt } from "./world-wide-river";

const CASTLE = 8;
const small = await newLand(1);
const large = await newLand(3, 256, 4);
const grounds = [small, large].map((map) => createGround(map, CASTLE));
const list = () => new InstanceList({ matrix: 16, tint: 4 }, 64);

function rigAt(x: number, y: number, size = 128): CameraRig {
	const rig = new CameraRig(
		{ heightAt: () => 0 },
		{ width: size, height: size },
	);
	rig.setViewport(1440, 900);
	rig.lookAt(x, y, true);
	return rig;
}

describe("the pictures of the ground", () => {
	it("stay as sharp as on the first land, at most a quarter coarser", () => {
		const first = groundPixelsFor({ width: 96 }, QUALITY_SETTINGS.high);
		expect(first).toBe(2048);
		const sharpness = (width: number) =>
			groundPixelsFor({ width }, QUALITY_SETTINGS.high) / (width + 2 * MARGIN);
		expect(sharpness(128)).toBeGreaterThan(sharpness(96) * 0.75);
		expect(sharpness(256)).toBeGreaterThan(sharpness(96) * 0.75);
		// More is not sure to work with WebGL2.
		expect(
			groundPixelsFor({ width: 256 }, QUALITY_SETTINGS.high),
		).toBeLessThanOrEqual(4096);
	});

	it("save memory where graphics are weak", () => {
		expect(groundPixelsFor({ width: 256 }, QUALITY_SETTINGS.low)).toBeLessThan(
			groundPixelsFor({ width: 256 }, QUALITY_SETTINGS.high),
		);
	});

	it("show trodden ground at its true size on every land", () => {
		expect(wearSizeFor({ width: 96, height: 96 })).toBe(WEAR_SIZE);
		const bareTiles = (width: number): number => {
			const map = { ...small, width, height: width };
			const size = wearSizeFor(map);
			const pixels = new Uint8Array(size * size * 4);
			paintWear(pixels, map, [buildingAt("house", 40, 40)]);
			let bare = 0;
			for (let i = 0; i < pixels.length; i += 4) {
				if ((pixels[i] as number) > 128) bare++;
			}
			return bare * ((width + 2 * MARGIN) / size) ** 2;
		};
		const first = bareTiles(96);
		for (const width of [128, 256]) {
			expect(bareTiles(width) / first).toBeGreaterThan(0.85);
			expect(bareTiles(width) / first).toBeLessThan(1.15);
		}
	});
});

describe("plants in large numbers", () => {
	const random = createRandom(5);
	const many = new Scatter(1);
	for (let i = 0; i < 90_000; i++) {
		many.add(random() * 1024, random() * 8, random() * 1024, 0, 1, [1, 1, i]);
	}

	it("are drawn exactly where they are in view, near ones first", () => {
		for (const [x, y] of [
			[128, 128],
			[250, 250],
			[3, 100],
		] as const) {
			const { eye } = rigAt(x, y, 256);
			const [near, far] = [list(), list()];
			cullScatter(many, eye, 100, near, far);
			const drawn = [near, far].flatMap(({ count, data }) =>
				Array.from({ length: count }, (_, i) => data.tint[i * 4 + 2] as number),
			);
			const wanted: number[] = [];
			for (let i = 0; i < many.count; i++) {
				const [px = 0, py = 0, pz = 0] = [many.x[i], many.y[i], many.z[i]];
				if (sphereInView(eye, px, py + 0.8, pz, 1)) wanted.push(i);
			}
			expect(wanted.length).toBeGreaterThan(200);
			const sorted = (values: number[]) => values.toSorted((a, b) => a - b);
			expect(sorted(drawn)).toEqual(wanted);
			const [ex = 0, ey = 0, ez = 0] = eye.position;
			const away = drawn.map((i) =>
				Math.hypot(
					(many.x[i] as number) - ex,
					(many.y[i] as number) - ey,
					(many.z[i] as number) - ez,
				),
			);
			for (let i = 1; i < away.length; i++) {
				expect(away[i]).toBeGreaterThan((away[i - 1] as number) - 0.1);
			}
		}
	});

	it("cost only what is near the picture", () => {
		const { eye } = rigAt(128, 128, 256);
		expect(many.candidates(eye, 0).length).toBeLessThan(many.count * 0.35);
	});

	it("are found again after they moved", () => {
		const flock = new Scatter(1);
		for (let i = 0; i < 3000; i++) flock.add(5, 0, 5, 0, 1, [1, 1, 1]);
		const { eye } = rigAt(200, 200, 256);
		const drawn = () => {
			const near = list();
			cullScatter(flock, eye, 1000, near, near);
			return near.count;
		};
		expect(drawn()).toBe(0);
		flock.x[7] = 200 * METERS_PER_TILE;
		flock.z[7] = 200 * METERS_PER_TILE;
		flock.moved();
		expect(drawn()).toBe(1);
	});
});

describe("ways on a new land", () => {
	it("lead from every castle to every market", () => {
		for (const ground of grounds) {
			const { map } = ground;
			const ways = layOutWays(ground, CASTLE);
			for (const market of map.markets ?? []) {
				expect(
					distanceToWays(ways, market.x + 0.5, market.y + 0.5, 4),
				).toBeLessThan(3.5);
			}
			for (const { x, y } of map.castles) {
				expect(distanceToWays(ways, x + 4.5, y + CASTLE + 0.5, 2)).toBeLessThan(
					1,
				);
			}
			expect(ways.length).toBeLessThanOrEqual(map.castles.length * 6);
		}
	});
});

describe("market places", () => {
	const kindAt = (map: typeof small, x: number, y: number) =>
		TERRAINS[map.terrain[Math.floor(y) * map.width + Math.floor(x)] ?? 0];

	it("have a cross, stalls and room to walk, all on their open ground", () => {
		for (const ground of grounds) {
			const markets = layOutMarkets(ground);
			expect(markets.crosses).toHaveLength(3);
			expect(markets.stalls.length).toBeGreaterThanOrEqual(9);
			for (const { x, y } of [...markets.crosses, ...markets.stalls]) {
				expect(kindAt(ground.map, x, y)).toBe("grass");
				const nearest = Math.min(
					...(ground.map.markets ?? []).map((market) =>
						Math.max(
							Math.abs(market.x + 0.5 - x),
							Math.abs(market.y + 0.5 - y),
						),
					),
				);
				expect(nearest).toBeLessThan(3.5);
			}
			for (const [i, a] of markets.stalls.entries()) {
				for (const b of markets.stalls.slice(i + 1)) {
					expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1);
				}
			}
		}
	});

	it("do not exist on the first land", () => {
		const { markets: _, ...first } = small;
		expect(layOutMarkets(createGround(first)).stalls).toEqual([]);
	});

	it("make room for buildings, and nothing grows on them", () => {
		const [ground] = grounds as [(typeof grounds)[number]];
		const nature = plantNature(ground, CASTLE);
		const [market] = small.markets as { x: number; y: number }[];
		if (!market) throw new Error("no market");
		for (const trees of [nature.conifers, nature.broadleaves, nature.bushes]) {
			for (let i = 0; i < trees.count; i++) {
				const away = Math.max(
					Math.abs((trees.x[i] as number) / 4 - market.x - 0.5),
					Math.abs((trees.z[i] as number) / 4 - market.y - 0.5),
				);
				expect(away).toBeGreaterThan(3);
			}
		}
		expect(nature.crosses.hidden).toEqual([0, 0, 0]);
		const house: BuildingState = buildingAt("house", market.x, market.y);
		clearPlots(nature, [house]);
		expect(nature.crosses.hidden).toEqual([1, 0, 0]);
	});

	it("cost few triangles", () => {
		expect(stallModel().indices.length / 3).toBeLessThan(420);
		expect(marketCrossModel().indices.length / 3).toBeLessThan(260);
	});
});

describe("the camera on a large land", () => {
	it("reaches every corner and never leaves the land", () => {
		const rig = rigAt(400, -20, 256);
		expect(rig.pose()).toMatchObject({ x: 256, y: 0 });
		rig.lookAt(0, 256, true);
		expect(rig.pose()).toMatchObject({ x: 0, y: 256 });
		rig.zoom(-1);
		for (let now = 0; now < 3000; now += 16) rig.update(now);
		const { x, y } = rig.pose();
		expect(x).toBeGreaterThan(0);
		expect(x).toBeLessThan(12);
		expect(y).toBeGreaterThan(244);
	});
});
