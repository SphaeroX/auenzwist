import { describe, expect, it } from "vitest";
import { PointerGestures, type WorldGesture } from "../../src/input/pointer";

function setup() {
	const seen: WorldGesture[] = [];
	return { seen, pointer: new PointerGestures((g) => seen.push(g)) };
}
const at = (x: number, y: number, shift = false) => ({ x, y, shift });

describe("PointerGestures", () => {
	it("reports a click only when the mouse hardly moved", () => {
		const { seen, pointer } = setup();
		pointer.down(0, at(10, 10));
		pointer.move(at(13, 12));
		pointer.up(0, at(13, 12, true));
		expect(seen).toEqual([{ type: "select", x: 13, y: 12, shift: true }]);
	});

	it("turns dragging with the left button into a frame", () => {
		const { seen, pointer } = setup();
		pointer.down(0, at(10, 10));
		pointer.move(at(40, 30));
		pointer.up(0, at(5, 50));
		expect(seen).toEqual([
			{ type: "frame", x0: 10, y0: 10, x1: 40, y1: 30, done: false },
			{ type: "frame", x0: 5, y0: 10, x1: 10, y1: 50, done: true },
		]);
	});

	it("orders with the right button", () => {
		const { seen, pointer } = setup();
		pointer.down(2, at(1, 2));
		pointer.up(2, at(1, 2));
		expect(seen).toEqual([{ type: "order", x: 1, y: 2 }]);
	});

	it("moves and, with shift, turns the camera with the middle button", () => {
		const { seen, pointer } = setup();
		pointer.down(1, at(10, 10));
		pointer.move(at(15, 8));
		pointer.move(at(25, 8, true));
		pointer.up(1, at(25, 8));
		expect(seen).toEqual([
			{ type: "pan", x: 5, y: -2 },
			{ type: "turn", x: 10 },
		]);
	});

	it("reports hovering and drops a gesture on cancel", () => {
		const { seen, pointer } = setup();
		pointer.move(at(3, 4));
		pointer.down(0, at(10, 10));
		pointer.move(at(40, 30));
		pointer.cancel();
		pointer.up(0, at(40, 30));
		expect(seen.map((g) => g.type)).toEqual([
			"hover",
			"frame",
			"frameCancelled",
		]);
	});
});
