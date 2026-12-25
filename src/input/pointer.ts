/** Turns raw mouse events over the world into gestures. */

const DRAG_PIXELS = 6;
const LEFT = 0;
const MIDDLE = 1;
const RIGHT = 2;

export interface Frame {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

export type WorldGesture =
	| { type: "select"; x: number; y: number; shift: boolean }
	| { type: "order"; x: number; y: number }
	| ({ type: "frame"; done: boolean } & Frame)
	| { type: "frameCancelled" }
	| { type: "pan"; x: number; y: number }
	| { type: "turn"; x: number }
	| { type: "hover"; x: number; y: number };

interface Position {
	x: number;
	y: number;
	shift: boolean;
}

export class PointerGestures {
	private button: number | null = null;
	private start: Position = { x: 0, y: 0, shift: false };
	private last = this.start;
	private dragging = false;

	constructor(private readonly report: (gesture: WorldGesture) => void) {}

	down(button: number, at: Position): void {
		if (this.button !== null) return;
		this.button = button;
		this.start = at;
		this.last = at;
		this.dragging = false;
	}

	move(at: Position): void {
		if (this.button === null) {
			this.report({ type: "hover", x: at.x, y: at.y });
			return;
		}
		if (this.button === MIDDLE) {
			const x = at.x - this.last.x;
			const y = at.y - this.last.y;
			this.last = at;
			this.report(at.shift ? { type: "turn", x } : { type: "pan", x, y });
			return;
		}
		if (this.isFar(at)) this.dragging = true;
		if (this.dragging && this.button === LEFT) this.frame(at, false);
	}

	up(button: number, at: Position): void {
		if (button !== this.button) return;
		this.button = null;
		const dragged = this.dragging || this.isFar(at);
		if (button === LEFT) {
			if (dragged) this.frame(at, true);
			else this.report({ type: "select", x: at.x, y: at.y, shift: at.shift });
		}
		if (button === RIGHT && !dragged) {
			this.report({ type: "order", x: at.x, y: at.y });
		}
	}

	cancel(): void {
		if (this.dragging && this.button === LEFT) {
			this.report({ type: "frameCancelled" });
		}
		this.button = null;
		this.dragging = false;
	}

	private isFar({ x, y }: Position): boolean {
		return Math.hypot(x - this.start.x, y - this.start.y) >= DRAG_PIXELS;
	}

	private frame({ x, y }: Position, done: boolean): void {
		const { start } = this;
		this.report({
			type: "frame",
			x0: Math.min(start.x, x),
			y0: Math.min(start.y, y),
			x1: Math.max(start.x, x),
			y1: Math.max(start.y, y),
			done,
		});
	}
}
