/** Woods, rocks and hay make way for soldiers, calmly and only where they are in the way. */
import { describe, expect, it } from "vitest";
import { METERS_PER_TILE } from "../../src/sim/protocol";
import { CameraRig } from "../../src/world/camera-rig";
import { InstanceList } from "../../src/world/instance-list";
import { cullScatter, Scatter } from "../../src/world/scatter";
import { MakeWay, soldiersOf, viewOf } from "../../src/world/yield";
import { snapshotOf } from "./world-fixtures";

const rig = (() => {
	const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
	rig.setViewport(1600, 900);
	rig.lookAt(48, 48, true);
	return rig;
})();
const view = viewOf(rig.eye);

const scatterAt = (
	radius: number,
	places: readonly (readonly [number, number, number?])[],
) => {
	const scatter = new Scatter(radius);
	for (const [x, y, scale = 1] of places) {
		scatter.add(
			x * METERS_PER_TILE,
			0,
			y * METERS_PER_TILE,
			0,
			scale,
			[1, 1, 1],
		);
	}
	return scatter;
};
const run = (way: MakeWay, seconds: number, step = 0.05) => {
	let changes = 0;
	for (let time = 0; time < seconds - 1e-9; time += step) {
		if (way.advance(step)) changes++;
	}
	return changes;
};

describe("soldiers", () => {
	it("are known from the figures; carriers and workers do not count", () => {
		const men = soldiersOf(
			snapshotOf(1, [
				{ id: 1, x: 5, y: 6, troop: 0 },
				{ id: 2, x: 9, y: 9, troop: -1 },
			]),
		);
		expect(men).toEqual([{ x: 5, y: 6 }]);
	});
});

describe("woods around soldiers", () => {
	// The camera looks north, so trees to the south stand before the men.
	const places = [
		[48, 49.5],
		[48, 45],
		[52, 48],
		[48, 56],
	] as const;

	it("thin out before the men and stay whole behind and beside them", () => {
		const trees = scatterAt(4.4, places);
		const way = new MakeWay(trees, "thin");
		way.watch([{ x: 48, y: 48 }], view);
		run(way, 2);
		expect(trees.away).toEqual([1, 0, 0, 0]);
	});

	it("follow the camera when it turns", () => {
		const turned = new CameraRig(
			{ heightAt: () => 0 },
			{ width: 96, height: 96 },
		);
		turned.setViewport(1600, 900);
		turned.lookAt(48, 48, true);
		turned.rotate(Math.PI);
		const trees = scatterAt(4.4, [
			[48, 50],
			[48, 46.5],
		]);
		const way = new MakeWay(trees, "thin");
		way.watch([{ x: 48, y: 48 }], viewOf(turned.eye));
		run(way, 2);
		expect(trees.away).toEqual([0, 1]);
	});

	it("keep part of their leaves and their place", () => {
		const trees = scatterAt(4.4, places);
		const way = new MakeWay(trees, "thin");
		const list = new InstanceList({ matrix: 16, tint: 4 }, 4);
		const shown = () => {
			list.begin();
			cullScatter(trees, rig.eye, 1e9, list, list);
			return [0, 1, 2, 3].map((i) => ({
				y: list.data.matrix[i * 16 + 13],
				scale: list.data.matrix[i * 16 + 5],
				leaves: list.data.tint[i * 4 + 3] as number,
			}));
		};
		expect(shown().every(({ leaves }) => leaves === 1)).toBe(true);
		way.watch([{ x: 48, y: 48 }], view);
		run(way, 2);
		const thinned = shown().filter(({ leaves }) => leaves < 1);
		expect(thinned).toHaveLength(1);
		expect(thinned[0]).toMatchObject({ y: 0, scale: 1 });
		expect(thinned[0]?.leaves).toBeGreaterThan(0.2);
		expect(thinned[0]?.leaves).toBeLessThan(0.6);
	});
});

describe("rocks and hay around soldiers", () => {
	it("sink where a man stands, the others stay", () => {
		const rocks = scatterAt(1.2, [
			[48, 48],
			[48.4, 48],
			[50, 48],
		]);
		const way = new MakeWay(rocks, "sink");
		way.watch([{ x: 48, y: 48 }], view);
		run(way, 2);
		expect(rocks.away).toEqual([1, 1, 0]);
		const list = new InstanceList({ matrix: 16, tint: 4 }, 4);
		cullScatter(rocks, rig.eye, 1e9, list, list);
		expect(list.count).toBe(1);
	});

	it("leaves pebbles alone, they reach nobody's knee", () => {
		const rocks = scatterAt(1.2, [[48, 48, 0.2]]);
		const way = new MakeWay(rocks, "sink");
		way.watch([{ x: 48, y: 48 }], view);
		run(way, 2);
		expect(rocks.away).toEqual([0]);
	});
});

describe("calm", () => {
	const set = () => {
		const rocks = scatterAt(1.2, [[48, 48]]);
		return { rocks, way: new MakeWay(rocks, "sink") };
	};
	const here = [{ x: 48, y: 48 }];

	it("moves in small steps, never at once", () => {
		const { rocks, way } = set();
		way.watch(here, view);
		let before = 0;
		for (let i = 0; i < 40; i++) {
			way.advance(0.05);
			const now = rocks.away[0] as number;
			expect(now).toBeGreaterThanOrEqual(before);
			expect(now - before).toBeLessThan(0.2);
			before = now;
		}
		expect(before).toBe(1);
	});

	it("does not flash when men step to and fro", () => {
		const { rocks, way } = set();
		way.watch(here, view);
		run(way, 2);
		for (let i = 0; i < 30; i++) {
			way.watch(i % 3 === 0 ? here : [], view);
			run(way, 0.5);
			expect(rocks.away[0]).toBe(1);
		}
	});

	it("returns a while after the last man has gone", () => {
		const { rocks, way } = set();
		way.watch(here, view);
		run(way, 2);
		way.watch([], view);
		run(way, 3);
		expect(rocks.away[0]).toBe(1);
		run(way, 12);
		expect(rocks.away[0]).toBe(0);
	});

	it("reports a change only while something moves, so nothing is sent for nothing", () => {
		const { way } = set();
		way.watch([], view);
		expect(run(way, 1)).toBe(0);
		way.watch(here, view);
		expect(run(way, 2)).toBeGreaterThan(5);
		way.watch(here, view);
		expect(run(way, 2)).toBe(0);
	});
});
