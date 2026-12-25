import { describe, expect, it } from "vitest";
import { MAX_STEPS_PER_WAKE, SimClock } from "../../src/sim/clock";

const run = (clock: SimClock, from: number, to: number, every: number) => {
	let steps = 0;
	for (let now = from; now <= to; now += every) steps += clock.advance(now);
	return steps;
};

describe("SimClock", () => {
	it("makes ten steps per second at normal speed, however it is woken", () => {
		for (const every of [7, 16, 50, 130]) {
			const clock = new SimClock();
			clock.advance(0);
			const steps = run(clock, every, 10_000, every);
			expect(Math.abs(steps - 100)).toBeLessThanOrEqual(2);
		}
	});

	it("follows the speed and stands still in the pause", () => {
		const clock = new SimClock();
		clock.advance(0);
		clock.speed = "fast";
		expect(run(clock, 50, 1000, 50)).toBe(20);
		clock.speed = "paused";
		expect(run(clock, 1050, 9000, 50)).toBe(0);
		clock.speed = "slow";
		expect(run(clock, 9050, 11_000, 50)).toBe(10);
	});

	it("does not catch up endlessly after a stall", () => {
		const clock = new SimClock();
		clock.advance(0);
		expect(clock.advance(600_000)).toBe(MAX_STEPS_PER_WAKE);
		expect(clock.advance(600_050)).toBeLessThanOrEqual(1);
	});
});
