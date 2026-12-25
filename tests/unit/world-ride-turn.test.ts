/** Whoever turns the camera during a ride keeps the place where it is. */
import { expect, it } from "vitest";
import { CameraRig } from "../../src/world/camera-rig";

const riding = () => {
	const rig = new CameraRig({ heightAt: () => 0 }, { width: 96, height: 96 });
	rig.setViewport(1600, 900);
	rig.lookAt(20, 60, true);
	rig.update(0);
	return rig;
};

it("ends the ride when the player turns the camera", () => {
	const rig = riding();
	rig.lookAt(70, 30, false, { zoom: 0.2, ms: 1800 });
	for (let now = 16; now <= 600; now += 16) rig.update(now);
	const { distance } = rig.eye;
	const { x, y } = rig.pose();
	rig.rotate(0.5);
	for (let now = 616; now <= 3000; now += 16) rig.update(now);
	expect(rig.pose().x).toBeCloseTo(x, 3);
	expect(rig.pose().y).toBeCloseTo(y, 3);
	expect(rig.eye.distance).toBeCloseTo(distance, 2);
	expect(rig.pose().angle).toBeCloseTo(0.5, 6);
});

it("turns while it glides without a ride and still arrives", () => {
	const rig = riding();
	rig.lookAt(30, 50);
	rig.update(16);
	rig.rotate(0.5);
	for (let now = 32; now <= 3000; now += 16) rig.update(now);
	expect(rig.pose().x).toBeCloseTo(30, 2);
	expect(rig.pose().y).toBeCloseTo(50, 2);
});
