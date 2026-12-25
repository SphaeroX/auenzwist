/** Turns fingers on the world into gestures. Rules: `CONTROLS.md`, section 2.3. */

const DRAG_PIXELS = 12;
const HOLD_MS = 500;
/** Fingers that only spread also turn a little; below this angle it is not meant. */
const TURN_FROM = Math.PI / 12;

interface Point {
	x: number;
	y: number;
}

export type TouchGesture =
	| { type: "tap"; x: number; y: number }
	/** Long press: explains what lies there. */
	| { type: "hold"; x: number; y: number }
	| { type: "pan"; x: number; y: number }
	| {
			type: "frame";
			x0: number;
			y0: number;
			x1: number;
			y1: number;
			done: boolean;
	  }
	| { type: "frameCancelled" }
	/** The preview follows the finger. */
	| { type: "carry"; x: number; y: number }
	| {
			type: "pinch";
			/** Middle between the fingers and its way. */
			x: number;
			y: number;
			panX: number;
			panY: number;
			scale: number;
			/** Radians, clockwise on the screen. */
			turn: number;
	  };

type DragMode = "pan" | "frame" | "carry";

interface Single {
	id: number;
	start: Point;
	last: Point;
	mode: DragMode | null;
}

interface Pair {
	ids: readonly [number, number];
	turned: number;
	isTurning: boolean;
}

export class TouchGestures {
	private readonly fingers = new Map<number, Point>();
	private single: Single | null = null;
	private pair: Pair | null = null;
	private timer: ReturnType<typeof setTimeout> | undefined;

	constructor(
		private readonly report: (gesture: TouchGesture) => void,
		/** What a drag of one finger does that began at this point. */
		private readonly modeAt: (start: Point) => DragMode,
	) {}

	down(id: number, at: Point): void {
		const [other] = this.fingers.keys();
		this.fingers.set(id, at);
		if (other === undefined) {
			this.single = { id, start: at, last: at, mode: null };
			this.timer = setTimeout(() => this.hold(), HOLD_MS);
		} else if (this.fingers.size === 2 && this.single) {
			// The gesture of the first finger ends without a command.
			this.dropSingle();
			this.pair = { ids: [other, id], turned: 0, isTurning: false };
		}
	}

	move(id: number, at: Point): void {
		const before = this.fingers.get(id);
		if (!before) return;
		if (this.pair?.ids.includes(id)) this.pinch(this.pair, id, at);
		this.fingers.set(id, at);
		if (this.single?.id === id) this.drag(this.single, at);
	}

	up(id: number, at: Point): void {
		if (!this.fingers.delete(id)) return;
		if (this.pair?.ids.includes(id)) this.pair = null;
		const { single } = this;
		if (single?.id !== id) return;
		clearTimeout(this.timer);
		this.single = null;
		const { mode, start } = single;
		if (mode === "frame") this.frame(start, at, true);
		else if (!mode) this.report({ type: "tap", x: at.x, y: at.y });
	}

	/** The browser or the page takes the fingers away. */
	cancel(): void {
		this.dropSingle();
		this.pair = null;
		this.fingers.clear();
	}

	private dropSingle(): void {
		clearTimeout(this.timer);
		if (this.single?.mode === "frame") this.report({ type: "frameCancelled" });
		this.single = null;
	}

	private hold(): void {
		if (!this.single || this.single.mode) return;
		const { x, y } = this.single.start;
		// Whatever this finger does now belongs to no gesture any more.
		this.single = null;
		this.report({ type: "hold", x, y });
	}

	private drag(single: Single, at: Point): void {
		const { start, last } = single;
		if (!single.mode) {
			if (Math.hypot(at.x - start.x, at.y - start.y) < DRAG_PIXELS) return;
			clearTimeout(this.timer);
			single.mode = this.modeAt(start);
		}
		single.last = at;
		if (single.mode === "frame") this.frame(start, at, false);
		else if (single.mode === "carry") this.report({ type: "carry", ...at });
		else this.report({ type: "pan", x: at.x - last.x, y: at.y - last.y });
	}

	private frame(from: Point, to: Point, done: boolean): void {
		this.report({
			type: "frame",
			x0: Math.min(from.x, to.x),
			y0: Math.min(from.y, to.y),
			x1: Math.max(from.x, to.x),
			y1: Math.max(from.y, to.y),
			done,
		});
	}

	private pinch(pair: Pair, id: number, at: Point): void {
		const [a, b] = pair.ids.map((finger) => this.fingers.get(finger));
		if (!a || !b) return;
		const isFirst = id === pair.ids[0];
		const before = between(a, b);
		const now = between(isFirst ? at : a, isFirst ? b : at);
		const turn = wrap(now.angle - before.angle);
		const isTurning = pair.isTurning;
		pair.turned += turn;
		pair.isTurning ||= Math.abs(pair.turned) >= TURN_FROM;
		this.report({
			type: "pinch",
			x: now.x,
			y: now.y,
			panX: now.x - before.x,
			panY: now.y - before.y,
			scale: now.length / before.length,
			turn: isTurning ? turn : 0,
		});
	}
}

function between(a: Point, b: Point) {
	return {
		x: (a.x + b.x) / 2,
		y: (a.y + b.y) / 2,
		length: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
		angle: Math.atan2(b.y - a.y, b.x - a.x),
	};
}

/** The shorter way round. */
function wrap(angle: number): number {
	if (angle > Math.PI) return angle - 2 * Math.PI;
	return angle < -Math.PI ? angle + 2 * Math.PI : angle;
}
