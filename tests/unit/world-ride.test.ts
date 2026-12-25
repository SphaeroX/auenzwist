/** The slow ride of the camera to a place that matters. */
import { beforeEach, describe, expect, it } from "vitest";
import { CameraRig } from "../../src/world/camera-rig";

describe("ride of the camera", () => {
	let rig: CameraRig;
	const ride = { zoom: 0.2, ms: 1800 };
	const to = (from: number, until: number) => {
		for (let now = from; now <= until; now += 16) rig.update(now);
	};
	beforeEach(() => {
		rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
		rig.setViewport(1600, 900);
		rig.lookAt(20, 60, true);
		rig.update(0);
	});

	it("starts and ends gently and arrives in time", () => {
		rig.lookAt(70, 30, false, ride);
		const steps: number[] = [];
		let before = rig.pose();
		for (let now = 16; now <= 2000; now += 16) {
			rig.update(now);
			const pose = rig.pose();
			steps.push(Math.hypot(pose.x - before.x, pose.y - before.y));
			before = pose;
		}
		expect(rig.pose().x).toBeCloseTo(70, 3);
		expect(rig.pose().y).toBeCloseTo(30, 3);
		expect(rig.pose().zoom).toBeCloseTo(0.2, 5);
		// 58 tiles in 1.8 s: about half a tile per image on average.
		expect(Math.max(...steps)).toBeLessThan(1.2);
		expect(steps[0]).toBeLessThan(0.05);
		const halfway = steps.slice(0, 56).reduce((a, b) => a + b);
		expect(halfway).toBeGreaterThan(20);
		expect(halfway).toBeLessThan(40);
	});

	it("moves the distance along with the place", () => {
		const start = rig.eye.distance;
		rig.lookAt(70, 30, false, ride);
		to(16, 900);
		const middle = rig.eye.distance;
		to(916, 2000);
		expect(middle).toBeGreaterThan(start);
		expect(rig.eye.distance).toBeGreaterThan(middle);
	});

	it("jumps for those who want less motion", () => {
		rig.lookAt(70, 30, true, ride);
		expect(rig.pose()).toMatchObject({ x: 70, y: 30, zoom: 0.2 });
		const { distance } = rig.eye;
		to(16, 400);
		expect(rig.eye.distance).toBeCloseTo(distance, 6);
	});

	it("gives way to the hand of the player", () => {
		rig.lookAt(70, 30, false, ride);
		to(16, 600);
		rig.pan(0, 0);
		const { x, y } = rig.pose();
		to(616, 3000);
		expect(rig.pose().x).toBeCloseTo(x, 3);
		expect(rig.pose().y).toBeCloseTo(y, 3);
	});

	it("lasts as long on slow graphics", () => {
		rig.lookAt(70, 30, false, ride);
		for (let now = 90; now <= 2000; now += 90) rig.update(now);
		expect(rig.pose().x).toBeCloseTo(70, 3);
	});
});
