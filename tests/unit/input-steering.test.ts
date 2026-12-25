/** Held keys and the short run-out of the camera. */
import { describe, expect, it } from "vitest";
import { DEFAULT_CODES } from "../../src/input/keys";
import { Momentum, Steering } from "../../src/input/steering";

const FRAME = 1 / 60;

describe("held keys", () => {
	const run = (steering: Steering, frames: number, calm = false) =>
		Array.from(
			{ length: frames },
			() => steering.step(FRAME, DEFAULT_CODES, calm).panX,
		);

	it("start and stop gently and then stand still", () => {
		const steering = new Steering();
		steering.press("KeyD", false);
		const start = run(steering, 60);
		expect(Math.abs(start[0] ?? 0)).toBeLessThan(Math.abs(start[20] ?? 0));
		// To the right the ground moves to the left.
		expect(start.at(-1)).toBeCloseTo(-900 * FRAME, 1);
		steering.release("KeyD");
		const end = run(steering, 60);
		expect(end[0]).toBeLessThan(0);
		expect(end.at(-1)).toBe(0);
		const way = end.reduce((a, b) => a + b);
		expect(Math.abs(way)).toBeGreaterThan(10);
		expect(Math.abs(way)).toBeLessThan(150);
	});

	it("start and stop at once for those who want less motion", () => {
		const steering = new Steering();
		steering.press("KeyD", false);
		expect(run(steering, 2, true)[0]).toBeCloseTo(-900 * FRAME);
		steering.release("KeyD");
		expect(run(steering, 1, true)).toEqual([0]);
	});

	it("work even when pressed and released between two images", () => {
		const steering = new Steering();
		steering.press("ArrowRight", false);
		steering.release("ArrowRight");
		expect(steering.step(FRAME, DEFAULT_CODES, true).aimX).toBe(1);
		expect(steering.step(FRAME, DEFAULT_CODES, true).aimX).toBe(0);
	});

	it("stop drawing a frame when shift is released first", () => {
		const steering = new Steering();
		steering.press("ArrowRight", true);
		expect(steering.step(FRAME, DEFAULT_CODES, true).frame).toBe(true);
		steering.releaseShift();
		expect(steering.step(FRAME, DEFAULT_CODES, true)).toMatchObject({
			aimX: 1,
			frame: false,
		});
	});

	it("stand still at once when cleared", () => {
		const steering = new Steering();
		steering.press("KeyD", false);
		steering.press("KeyQ", false);
		run(steering, 20);
		steering.clear();
		expect(steering.step(FRAME, DEFAULT_CODES, false)).toMatchObject({
			panX: 0,
			turn: 0,
		});
	});
});

describe("momentum of a drag", () => {
	const drag = (pause = 0) => {
		const momentum = new Momentum();
		for (let time = 0; time <= 160; time += 16) momentum.drag(10, 0, time);
		momentum.release(160 + pause);
		return momentum;
	};

	it("runs out a little way in the same direction", () => {
		const momentum = drag();
		const steps = Array.from({ length: 120 }, () => momentum.step(FRAME));
		expect(steps[0]?.x).toBeGreaterThan(0);
		expect(steps[0]?.x).toBeLessThanOrEqual(11);
		expect(steps[1]?.x).toBeLessThan(steps[0]?.x ?? 0);
		expect(steps.at(-1)).toBeNull();
		const way = steps.reduce((sum, step) => sum + (step?.x ?? 0), 0);
		expect(way).toBeGreaterThan(20);
		expect(way).toBeLessThan(200);
	});

	it("goes the same way on slow graphics", () => {
		const wayAt = (seconds: number) => {
			const momentum = drag();
			let way = 0;
			for (let t = 0; t < 2; t += seconds)
				way += momentum.step(seconds)?.x ?? 0;
			return way;
		};
		expect(Math.abs(wayAt(0.1) - wayAt(FRAME))).toBeLessThan(8);
	});

	it("does not move on when the hand rested before letting go", () => {
		expect(drag(150).step(FRAME)).toBeNull();
	});

	it("ends when something else moves the camera", () => {
		const momentum = drag();
		momentum.stop();
		expect(momentum.step(FRAME)).toBeNull();
	});
});
