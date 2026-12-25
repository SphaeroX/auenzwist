/** One finger, two fingers and long presses are told apart. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type TouchGesture, TouchGestures } from "../../src/input/touch";

let seen: TouchGesture[];
let mode: "pan" | "frame" | "carry";
let touch: TouchGestures;
const types = () => seen.map(({ type }) => type);

beforeEach(() => {
	vi.useFakeTimers();
	seen = [];
	mode = "pan";
	touch = new TouchGestures(
		(gesture) => seen.push(gesture),
		() => mode,
	);
});
afterEach(() => {
	vi.useRealTimers();
});

describe("one finger", () => {
	it("taps when it is short and hardly moves", () => {
		touch.down(1, { x: 10, y: 10 });
		touch.move(1, { x: 18, y: 14 });
		vi.advanceTimersByTime(400);
		touch.up(1, { x: 18, y: 14 });
		vi.advanceTimersByTime(1000);
		expect(seen).toEqual([{ type: "tap", x: 18, y: 14 }]);
	});

	it("moves the map from 12 pixels on and then does not tap", () => {
		touch.down(1, { x: 10, y: 10 });
		touch.move(1, { x: 21, y: 10 });
		expect(seen).toEqual([]);
		touch.move(1, { x: 23, y: 10 });
		touch.move(1, { x: 30, y: 15 });
		touch.up(1, { x: 30, y: 15 });
		expect(seen).toEqual([
			{ type: "pan", x: 13, y: 0 },
			{ type: "pan", x: 7, y: 5 },
		]);
	});

	it("explains on a long press; letting go then does nothing", () => {
		touch.down(1, { x: 10, y: 10 });
		vi.advanceTimersByTime(500);
		touch.move(1, { x: 60, y: 10 });
		touch.up(1, { x: 60, y: 10 });
		expect(seen).toEqual([{ type: "hold", x: 10, y: 10 }]);
	});

	it("draws a frame or carries the preview when asked to", () => {
		mode = "frame";
		touch.down(1, { x: 50, y: 50 });
		touch.move(1, { x: 20, y: 80 });
		touch.up(1, { x: 10, y: 90 });
		expect(seen).toEqual([
			{ type: "frame", x0: 20, y0: 50, x1: 50, y1: 80, done: false },
			{ type: "frame", x0: 10, y0: 50, x1: 50, y1: 90, done: true },
		]);
		seen = [];
		mode = "carry";
		touch.down(1, { x: 50, y: 50 });
		touch.move(1, { x: 70, y: 50 });
		touch.up(1, { x: 70, y: 50 });
		expect(seen).toEqual([{ type: "carry", x: 70, y: 50 }]);
	});
});

describe("two fingers", () => {
	const pinch = () => {
		touch.down(1, { x: 100, y: 100 });
		touch.down(2, { x: 200, y: 100 });
		touch.move(1, { x: 50, y: 100 });
		touch.move(2, { x: 250, y: 100 });
	};

	it("zoom without choosing, ordering or explaining anything", () => {
		pinch();
		vi.advanceTimersByTime(2000);
		touch.up(1, { x: 50, y: 100 });
		touch.move(2, { x: 300, y: 160 });
		touch.up(2, { x: 300, y: 160 });
		vi.advanceTimersByTime(2000);
		expect(new Set(types())).toEqual(new Set(["pinch"]));
		const scale = seen.reduce(
			(all, g) => (g.type === "pinch" ? all * g.scale : all),
			1,
		);
		expect(scale).toBeCloseTo(2);
		const turned = seen.some((g) => g.type === "pinch" && g.turn !== 0);
		expect(turned).toBe(false);
	});

	it("end the gesture of the first finger without a command", () => {
		mode = "frame";
		touch.down(1, { x: 100, y: 100 });
		touch.move(1, { x: 150, y: 150 });
		touch.down(2, { x: 200, y: 100 });
		touch.up(1, { x: 150, y: 150 });
		touch.up(2, { x: 200, y: 100 });
		expect(types()).toEqual(["frame", "frameCancelled"]);
	});

	it("turn the map only from 15 degrees on, without a jump", () => {
		const at = (degrees: number) => ({
			x: 100 + 100 * Math.cos((degrees * Math.PI) / 180),
			y: 100 + 100 * Math.sin((degrees * Math.PI) / 180),
		});
		const turns = () =>
			seen.reduce((sum, g) => (g.type === "pinch" ? sum + g.turn : sum), 0);
		touch.down(1, { x: 100, y: 100 });
		touch.down(2, at(0));
		touch.move(2, at(10));
		expect(turns()).toBe(0);
		touch.move(2, at(16));
		touch.move(2, at(26));
		expect(turns()).toBeCloseTo((10 * Math.PI) / 180, 5);
	});

	it("count anew only when all fingers are gone", () => {
		pinch();
		touch.up(1, { x: 50, y: 100 });
		touch.down(3, { x: 10, y: 10 });
		touch.up(3, { x: 10, y: 10 });
		touch.up(2, { x: 250, y: 100 });
		expect(types()).not.toContain("tap");
		touch.down(4, { x: 10, y: 10 });
		touch.up(4, { x: 10, y: 10 });
		expect(types().at(-1)).toBe("tap");
	});

	it("leave nothing behind when the browser takes them away", () => {
		mode = "frame";
		touch.down(1, { x: 100, y: 100 });
		touch.move(1, { x: 150, y: 150 });
		touch.cancel();
		vi.advanceTimersByTime(1000);
		expect(types()).toEqual(["frame", "frameCancelled"]);
		touch.down(1, { x: 10, y: 10 });
		touch.up(1, { x: 10, y: 10 });
		expect(types().at(-1)).toBe("tap");
	});
});
