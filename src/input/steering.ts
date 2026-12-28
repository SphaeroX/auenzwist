/** Movement of the camera by held keys and the short run-out after a drag. */
import { heldKey, type KeyCodes } from "./keys";

const PAN_PIXELS_PER_SECOND = 900;
const TURN_PER_SECOND = 1.5;
const ZOOM_PER_SECOND = 0.7;
/** Time constants in seconds: keys gain and lose speed, a drag runs out. */
const KEY_GLIDE = 0.08;
const DRAG_GLIDE = 0.15;
/** Share of the full speed below which a movement ends. */
const STILL = 0.01;

export interface Steps {
	/** Pixels by which the ground moves. */
	panX: number;
	panY: number;
	turn: number;
	zoom: number;
	/** Direction of the arrow keys, and whether they draw a frame. */
	aimX: number;
	aimY: number;
	frame: boolean;
}

/** Speed that follows its goal. The way does not depend on the rate of images. */
class Glide {
	private speed = 0;

	constructor(private readonly full: number) {}

	step(direction: number, seconds: number, calm: boolean): number {
		const goal = direction === 0 ? 0 : direction * this.full;
		if (calm) {
			this.speed = goal;
			return goal * seconds;
		}
		const rest = Math.exp(-seconds / KEY_GLIDE);
		const behind = this.speed - goal;
		const way = goal * seconds + behind * KEY_GLIDE * (1 - rest);
		this.speed = goal + behind * rest;
		if (goal === 0 && Math.abs(this.speed) < Math.abs(this.full) * STILL) {
			this.speed = 0;
		}
		return way;
	}

	stop(): void {
		this.speed = 0;
	}
}

export class Steering {
	/** Held codes and whether Shift was down with them. */
	private readonly held = new Map<string, boolean>();
	/** Released before the next image; they still count for one. */
	private readonly released = new Set<string>();
	private readonly fresh = new Set<string>();
	private readonly glides = {
		// To the right the ground moves to the left.
		panX: new Glide(-PAN_PIXELS_PER_SECOND),
		panY: new Glide(-PAN_PIXELS_PER_SECOND),
		turn: new Glide(TURN_PER_SECOND),
		zoom: new Glide(ZOOM_PER_SECOND),
	};

	press(code: string, shift: boolean): void {
		if (!this.held.has(code)) this.fresh.add(code);
		this.released.delete(code);
		this.held.set(code, shift);
	}

	release(code: string): void {
		if (this.fresh.has(code)) this.released.add(code);
		else this.held.delete(code);
	}

	releaseShift(): void {
		for (const code of this.held.keys()) this.held.set(code, false);
	}

	clear(): void {
		this.held.clear();
		this.released.clear();
		this.fresh.clear();
		for (const glide of Object.values(this.glides)) glide.stop();
	}

	/** Arrow keys that no image has seen yet. They count now and not a second time. */
	takeAim(codes: KeyCodes): Pick<Steps, "aimX" | "aimY" | "frame"> {
		const aim = { aimX: 0, aimY: 0, frame: false };
		for (const code of [...this.fresh]) {
			const motion = heldKey(code, codes);
			if (motion?.type !== "aim") continue;
			aim.aimX += motion.x;
			aim.aimY += motion.y;
			aim.frame ||= this.held.get(code) === true;
			this.fresh.delete(code);
			if (this.released.delete(code)) this.held.delete(code);
		}
		return aim;
	}

	/** `calm` leaves out the run-out, for players who want less motion. */
	step(seconds: number, codes: KeyCodes, calm: boolean): Steps {
		const want = { panX: 0, panY: 0, turn: 0, zoom: 0 };
		const aim = { aimX: 0, aimY: 0, frame: false };
		for (const [code, shift] of this.held) {
			const motion = heldKey(code, codes);
			if (motion?.type === "pan") {
				want.panX += motion.x;
				want.panY += motion.y;
			} else if (motion?.type === "rotate") want.turn += motion.by;
			else if (motion?.type === "zoom") want.zoom += motion.by;
			else if (motion) {
				aim.aimX += motion.x;
				aim.aimY += motion.y;
				aim.frame ||= shift;
			}
		}
		this.fresh.clear();
		for (const code of this.released) this.held.delete(code);
		this.released.clear();
		const { panX, panY, turn, zoom } = this.glides;
		return {
			panX: panX.step(want.panX, seconds, calm),
			panY: panY.step(want.panY, seconds, calm),
			turn: turn.step(want.turn, seconds, calm),
			zoom: zoom.step(want.zoom, seconds, calm),
			...aim,
		};
	}
}

/** Only the last part of a drag tells how fast the hand was. */
const RECENT_MS = 100;
/** After a longer rest the hand let go of a map that stood still. */
const REST_MS = 60;
/** Pixels per second. */
const FASTEST = 3000;
const SLOWEST = 20;

/** Lets a dragged map run out a little way. */
export class Momentum {
	private samples: { x: number; y: number; from: number; to: number }[] = [];
	private last: number | null = null;
	private speed: { x: number; y: number } | null = null;

	drag(x: number, y: number, time: number): void {
		this.speed = null;
		this.samples = this.samples.filter(({ to }) => time - to < RECENT_MS);
		if (this.last !== null)
			this.samples.push({ x, y, from: this.last, to: time });
		this.last = time;
	}

	release(time: number): void {
		const [first] = this.samples;
		const isResting = this.last === null || time - this.last > REST_MS;
		const seconds = ((this.last ?? 0) - (first?.from ?? 0)) / 1000;
		const { samples } = this;
		this.stop();
		if (!first || isResting || seconds <= 0) return;
		const x = samples.reduce((sum, sample) => sum + sample.x, 0) / seconds;
		const y = samples.reduce((sum, sample) => sum + sample.y, 0) / seconds;
		const limit = Math.min(1, FASTEST / Math.hypot(x, y));
		this.speed = { x: x * limit, y: y * limit };
	}

	stop(): void {
		this.samples = [];
		this.last = null;
		this.speed = null;
	}

	/** Pixels for the next image, `null` at rest. */
	step(seconds: number): { x: number; y: number } | null {
		const { speed } = this;
		if (!speed) return null;
		if (Math.hypot(speed.x, speed.y) < SLOWEST) {
			this.speed = null;
			return null;
		}
		const rest = Math.exp(-seconds / DRAG_GLIDE);
		const share = DRAG_GLIDE * (1 - rest);
		this.speed = { x: speed.x * rest, y: speed.y * rest };
		return { x: speed.x * share, y: speed.y * share };
	}
}
