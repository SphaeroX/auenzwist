import { beforeEach, describe, expect, it } from "vitest";
import { CameraRig, sphereInView } from "../../src/world/camera-rig";

const flat = { heightAt: () => 0 };

describe("camera rig", () => {
	let rig: CameraRig;
	beforeEach(() => {
		rig = new CameraRig(flat, { width: 96, height: 96 });
		rig.setViewport(1600, 900);
		rig.lookAt(40, 50, true);
	});

	it("shows the target in the middle of the picture", () => {
		const point = rig.toScreen(40, 50, 0);
		expect(point?.x).toBeCloseTo(800, 3);
		expect(point?.y).toBeCloseTo(450, 3);
	});

	it("looks north at angle 0 and east at a quarter turn", () => {
		expect(rig.toScreen(40, 45, 0)?.y).toBeLessThan(450);
		expect(rig.toScreen(45, 50, 0)?.x).toBeGreaterThan(800);
		rig.rotate(Math.PI / 2);
		expect(rig.toScreen(45, 50, 0)?.y).toBeLessThan(450);
	});

	it("finds the ground point again that it projects", () => {
		rig.rotate(0.7);
		const screen = rig.toScreen(43, 47, 0);
		const ground = rig.groundAt(screen?.x ?? 0, screen?.y ?? 0);
		expect(ground?.x).toBeCloseTo(43, 2);
		expect(ground?.y).toBeCloseTo(47, 2);
	});

	it("keeps the ground under the pointer while panning", () => {
		const before = rig.groundAt(800, 450);
		rig.pan(60, 30);
		const after = rig.groundAt(860, 480);
		expect(after?.x).toBeCloseTo(before?.x ?? 0, 2);
		expect(after?.y).toBeCloseTo(before?.y ?? 0, 2);
	});

	it("keeps the ground under the pointer while zooming", () => {
		const before = rig.groundAt(1200, 300);
		rig.zoom(0.2, 1200, 300);
		for (let now = 0; now < 3000; now += 16) rig.update(now);
		const after = rig.groundAt(1200, 300);
		expect(after?.x).toBeCloseTo(before?.x ?? 0, 1);
		expect(after?.y).toBeCloseTo(before?.y ?? 0, 1);
	});

	it("limits zoom and target", () => {
		rig.zoom(9);
		for (let now = 0; now < 3000; now += 16) rig.update(now);
		expect(rig.pose().zoom).toBeCloseTo(1, 3);
		rig.lookAt(500, -500, true);
		expect(rig.pose()).toMatchObject({ x: 96, y: 0 });
	});

	it("glides to a point unless told to jump", () => {
		rig.update(0);
		rig.lookAt(60, 50);
		rig.update(16);
		expect(rig.pose().x).toBeGreaterThan(40);
		expect(rig.pose().x).toBeLessThan(60);
		for (let now = 32; now < 3000; now += 16) rig.update(now);
		expect(rig.pose().x).toBeCloseTo(60, 2);
	});

	it("returns null for points behind the camera and for the sky", () => {
		expect(rig.toScreen(40, 500, 0)).toBeNull();
	});

	it("tells spheres in view from spheres outside", () => {
		expect(sphereInView(rig.eye, 160, 0, 200, 1)).toBe(true);
		expect(sphereInView(rig.eye, -900, 0, 200, 1)).toBe(false);
	});
});
