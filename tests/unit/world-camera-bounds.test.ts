/** Whatever the player does, the middle of the picture stays on the map. */
import { describe, expect, it } from "vitest";
import { CameraRig, zoomForScale } from "../../src/world/camera-rig";

const MAP = { width: 96, height: 96 };
const hills = {
	heightAt: (x: number, y: number) => 3 + 3 * Math.sin(x / 7) * Math.cos(y / 5),
};

function random(seed: number) {
	let state = seed;
	return () => {
		state = (state * 48271) % 2147483647;
		return state / 2147483647;
	};
}

function settle(rig: CameraRig, from = 0): void {
	for (let now = from; now < from + 3000; now += 16) rig.update(now);
}

describe("bounds of the camera", () => {
	it("hold for every mix of moving, turning and zooming", () => {
		for (let seed = 1; seed <= 20; seed++) {
			const next = random(seed);
			const rig = new CameraRig(hills, MAP);
			rig.setViewport(1440, 900);
			for (let i = 0; i < 300; i++) {
				const what = next();
				const screen = [next() * 1440, next() * 900] as const;
				if (what < 0.5) rig.pan((next() - 0.5) * 900, (next() - 0.5) * 900);
				else if (what < 0.65) rig.rotate((next() - 0.5) * 3);
				else if (what < 0.9) rig.zoom((next() - 0.5) * 0.8, ...screen);
				else rig.lookAt(next() * 300 - 100, next() * 300 - 100);
				rig.update(i * 16);
				const { x, y, zoom } = rig.pose();
				for (const value of [x, y]) {
					expect(value).toBeGreaterThanOrEqual(0);
					expect(value).toBeLessThanOrEqual(96);
				}
				expect(zoom).toBeGreaterThanOrEqual(0);
				expect(zoom).toBeLessThanOrEqual(1);
			}
		}
	});

	it("keep more distance from the edge the farther away the eye is", () => {
		const nearest = (zoom: number, angle: number) => {
			const rig = new CameraRig({ heightAt: () => 0 }, MAP);
			rig.setViewport(1440, 900);
			rig.rotate(angle);
			rig.zoom(zoom - rig.pose().zoom);
			settle(rig);
			rig.lookAt(-50, -50, true);
			return rig.pose().x;
		};
		for (const angle of [0, 1, 2.5]) {
			expect(nearest(1, angle)).toBeCloseTo(0, 2);
			expect(nearest(0.45, angle)).toBeCloseTo(0, 2);
			expect(nearest(0.2, angle)).toBeGreaterThan(1);
			expect(nearest(0, angle)).toBeGreaterThan(nearest(0.2, angle));
			expect(nearest(0, angle)).toBeLessThan(10);
		}
	});

	it("still show the corner of the map from everywhere", () => {
		for (const zoom of [0, 0.3, 0.6, 1]) {
			for (let angle = 0; angle < 6.2; angle += 0.4) {
				const rig = new CameraRig({ heightAt: () => 0 }, MAP);
				rig.setViewport(1440, 900);
				rig.rotate(angle);
				rig.zoom(zoom - rig.pose().zoom);
				settle(rig);
				rig.lookAt(0, 0, true);
				const corner = rig.toScreen(0, 0, 0);
				expect(corner?.x).toBeGreaterThan(0);
				expect(corner?.x).toBeLessThan(1440);
				expect(corner?.y).toBeGreaterThan(0);
				expect(corner?.y).toBeLessThan(900);
			}
		}
	});

	it("push the view back gently while it zooms out at the edge", () => {
		const rig = new CameraRig({ heightAt: () => 0 }, MAP);
		rig.setViewport(1440, 900);
		rig.zoom(1);
		settle(rig);
		rig.lookAt(0, 0, true);
		rig.zoom(-1);
		let before = rig.pose().x;
		for (let now = 3000; now < 5000; now += 16) {
			rig.update(now);
			expect(rig.pose().x - before).toBeLessThan(2);
			before = rig.pose().x;
		}
		expect(before).toBeGreaterThan(3);
	});

	it("turns a spread of two fingers into the same nearness", () => {
		const rig = new CameraRig({ heightAt: () => 0 }, MAP);
		rig.setViewport(1440, 900);
		const { distance } = rig.eye;
		rig.zoom(zoomForScale(1.5));
		settle(rig);
		expect(distance / rig.eye.distance).toBeCloseTo(1.5, 2);
	});
});
