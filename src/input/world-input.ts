/** Connects mouse and keyboard with the match and the camera. */
import type { Match } from "../ui/match";
import type { WorldView } from "../world/view";
import { heldKey, keyAction } from "./keys";
import { PointerGestures, type WorldGesture } from "./pointer";

const PAN_PIXELS_PER_SECOND = 900;
const TURN_PER_SECOND = 1.5;
const ZOOM_PER_SECOND = 0.7;
const ZOOM_PER_WHEEL_PIXEL = 0.0007;
const TURN_PER_PIXEL = 0.006;
/** Tiles per second. */
const AIM_SPEED = 13;
/** The preview goes tile by tile. */
const PREVIEW_STEP_MS = 110;
/** Share of the picture at its edge where the crosshair takes the camera along. */
const EDGE = 0.15;

/** Keys that belong to a focused control instead of the world. */
const CONTROL_KEYS = /^(Enter|Space|Tab|Arrow)/;

export class WorldInput {
	private readonly held = new Map<string, boolean>();
	private readonly listeners = new AbortController();
	private nextPreviewStep = 0;

	constructor(
		private readonly canvas: HTMLCanvasElement,
		private readonly match: Match,
		private readonly world: WorldView,
	) {
		const { signal } = this.listeners;
		const gestures = new PointerGestures((gesture) => this.gesture(gesture));
		const at = (event: PointerEvent) => {
			const { left, top } = canvas.getBoundingClientRect();
			return {
				x: event.clientX - left,
				y: event.clientY - top,
				shift: event.shiftKey,
			};
		};
		canvas.addEventListener(
			"pointerdown",
			(event) => {
				canvas.setPointerCapture(event.pointerId);
				canvas.focus();
				event.preventDefault();
				gestures.down(event.button, at(event));
			},
			{ signal },
		);
		canvas.addEventListener(
			"pointermove",
			(event) => gestures.move(at(event)),
			{
				signal,
			},
		);
		canvas.addEventListener(
			"pointerup",
			(event) => gestures.up(event.button, at(event)),
			{ signal },
		);
		canvas.addEventListener("pointercancel", () => gestures.cancel(), {
			signal,
		});
		canvas.addEventListener(
			"wheel",
			(event) => {
				event.preventDefault();
				if (this.isBlocked) return;
				const { left, top } = canvas.getBoundingClientRect();
				const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 33 : 1;
				// Spreading fingers on a touchpad arrives as Ctrl and small steps.
				const pinch = event.ctrlKey ? 8 : 1;
				world.zoom(
					-event.deltaY * lines * pinch * ZOOM_PER_WHEEL_PIXEL,
					event.clientX - left,
					event.clientY - top,
				);
			},
			{ signal, passive: false },
		);
		window.addEventListener("contextmenu", (event) => event.preventDefault(), {
			signal,
		});
		window.addEventListener("keydown", (event) => this.keyDown(event), {
			signal,
		});
		window.addEventListener("keyup", (event) => this.keyUp(event), { signal });
		window.addEventListener(
			"blur",
			() => {
				this.held.clear();
				gestures.cancel();
			},
			{ signal },
		);
	}

	dispose(): void {
		this.listeners.abort();
	}

	/** Moves what is steered by held keys. */
	update(now: number, seconds: number): void {
		if (this.isBlocked) {
			this.held.clear();
			return;
		}
		let aimX = 0;
		let aimY = 0;
		let frame = false;
		for (const [code, shift] of this.held) {
			const motion = heldKey(code);
			if (motion?.type === "pan") {
				const pixels = -PAN_PIXELS_PER_SECOND * seconds;
				this.world.pan(motion.x * pixels, motion.y * pixels);
			} else if (motion?.type === "rotate") {
				this.world.rotate(motion.by * TURN_PER_SECOND * seconds);
			} else if (motion?.type === "zoom") {
				this.world.zoom(motion.by * ZOOM_PER_SECOND * seconds);
			} else if (motion) {
				aimX += motion.x;
				aimY += motion.y;
				frame ||= shift;
			}
		}
		if (aimX !== 0 || aimY !== 0) this.aim(now, seconds, aimX, aimY, frame);
	}

	private aim(
		now: number,
		seconds: number,
		x: number,
		y: number,
		frame: boolean,
	): void {
		const { zone } = this.match;
		const isPreview = zone.type === "preview";
		if (isPreview && now < this.nextPreviewStep) return;
		this.nextPreviewStep = now + PREVIEW_STEP_MS;
		const step = isPreview ? 1 : AIM_SPEED * seconds;
		const at = this.match.aim(x * step, y * step, frame);
		this.keepInView(at.x, at.y);
	}

	private keepInView(x: number, y: number): void {
		const screen = this.world.toScreen(x, y);
		const { clientWidth: width, clientHeight: height } = this.canvas;
		const isInside =
			screen &&
			screen.x > width * EDGE &&
			screen.x < width * (1 - EDGE) &&
			screen.y > height * EDGE &&
			screen.y < height * (1 - EDGE * 1.6);
		if (!isInside) this.world.lookAt(x, y);
	}

	private get isBlocked(): boolean {
		return this.match.state === "Z7" || this.match.state === "Z9";
	}

	private gesture(gesture: WorldGesture): void {
		if (this.isBlocked) return;
		switch (gesture.type) {
			case "select":
				this.match.select(gesture.x, gesture.y, gesture.shift);
				break;
			case "order":
				this.match.order(gesture.x, gesture.y);
				break;
			case "frame":
				this.match.frame(gesture, gesture.done);
				break;
			case "frameCancelled":
				this.match.marquee = null;
				break;
			case "pan":
				this.world.pan(gesture.x, gesture.y);
				break;
			case "turn":
				this.world.rotate(gesture.x * TURN_PER_PIXEL);
				break;
			case "hover":
				this.match.hover(gesture.x, gesture.y);
		}
	}

	private keyDown(event: KeyboardEvent): void {
		// The world shows a ring only to those who walk through the page with Tab.
		this.canvas.classList.toggle("ui-tabbed", event.code === "Tab");
		// With these keys the browser is meant.
		if (event.ctrlKey || event.altKey || event.metaKey) return;
		const { code, shiftKey } = event;
		const { target } = event;
		if (target instanceof HTMLInputElement) return;
		const isOnControl = target !== this.canvas && target !== document.body;
		if (isOnControl && CONTROL_KEYS.test(code)) return;
		if (heldKey(code)) {
			event.preventDefault();
			if (!this.isBlocked) this.held.set(code, shiftKey);
			return;
		}
		if (event.repeat) return;
		const action = keyAction(code, shiftKey, this.match.state);
		if (!action) return;
		event.preventDefault();
		this.match.act(action);
	}

	private keyUp({ code }: KeyboardEvent): void {
		this.held.delete(code);
		if (code.startsWith("Shift")) this.match.endAimedFrame(true);
	}
}
