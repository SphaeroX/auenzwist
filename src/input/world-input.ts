/** Connects mouse, touch and keyboard with the match and the camera. */
import type { Match } from "../ui/match";
import { zoomForScale } from "../world/camera-rig";
import type { WorldView } from "../world/view";
import { heldKey, keyAction } from "./keys";
import { PointerGestures, type WorldGesture } from "./pointer";
import { Momentum, Steering } from "./steering";
import { type TouchGesture, TouchGestures } from "./touch";

const ZOOM_PER_WHEEL_PIXEL = 0.0007;
const TURN_PER_PIXEL = 0.006;
/** Tiles per second. */
const AIM_SPEED = 13;
/** Pixels between a place that is chosen and the build bar. */
const BAR_GAP = 40;
/** The preview goes tile by tile. */
const PREVIEW_STEP_MS = 110;
/** Share of the picture at its edge where the crosshair takes the camera along. */
const EDGE = 0.15;

/** Seconds for which a key counts that was pressed between two images. */
const ONE_IMAGE = 1 / 60;

/** The mouse has to rest this long before the world explains itself. */
const REST_MS = 600;

/** Keys that belong to a focused control instead of the world. */
const CONTROL_KEYS = /^(Enter|Space|Tab|Arrow)/;

export class WorldInput {
	private readonly steering = new Steering();
	private readonly momentum = new Momentum();
	private readonly lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
	private rest: ReturnType<typeof setTimeout> | undefined;
	private readonly listeners = new AbortController();
	private readonly cancelGestures: () => void;
	private nextPreviewStep = 0;
	private byKeys = false;
	private shownPiece: unknown = null;

	constructor(
		private readonly canvas: HTMLCanvasElement,
		private readonly match: Match,
		private readonly world: WorldView,
	) {
		const { signal } = this.listeners;
		const gestures = new PointerGestures(
			(gesture) => this.gesture(gesture),
			({ x, y }) => match.zone.type === "line" && match.grab(x, y),
		);
		const touches = new TouchGestures(
			(gesture) => this.touch(gesture),
			(start) => {
				const isLaying = ["preview", "line"].includes(match.zone.type);
				if (isLaying && match.grab(start.x, start.y)) return "carry";
				return match.state === "Z6" ? "frame" : "pan";
			},
		);
		this.cancelGestures = () => {
			gestures.cancel();
			touches.cancel();
			match.letGo();
			match.endAimedFrame(false);
		};
		// A pen points like a finger and has no second button at hand.
		const isMouse = ({ pointerType }: PointerEvent) => pointerType === "mouse";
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
				this.stopRest();
				this.momentum.stop();
				this.useKeys(false);
				if (isMouse(event)) gestures.down(event.button, at(event));
				else if (!this.isBlocked) touches.down(event.pointerId, at(event));
			},
			{ signal },
		);
		canvas.addEventListener(
			"pointermove",
			(event) => {
				this.useKeys(false);
				if (isMouse(event)) gestures.move(at(event), event.buttons);
				else touches.move(event.pointerId, at(event));
			},
			{ signal },
		);
		canvas.addEventListener(
			"pointerup",
			(event) => {
				if (isMouse(event)) gestures.up(event.button, at(event));
				else touches.up(event.pointerId, at(event));
				match.letGo();
				this.momentum.release(performance.now());
			},
			{ signal },
		);
		canvas.addEventListener(
			"pointercancel",
			(event) => {
				if (isMouse(event)) gestures.cancel();
				else touches.cancel();
				match.letGo();
				this.momentum.stop();
			},
			{ signal },
		);
		canvas.addEventListener(
			"pointerleave",
			() => {
				this.stopRest();
				match.leaveWorld();
			},
			{ signal },
		);
		canvas.addEventListener(
			"wheel",
			(event) => {
				event.preventDefault();
				if (this.isBlocked) return;
				this.momentum.stop();
				this.stopRest();
				match.closeExplanation();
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
		// The ring of the keys goes with the focus.
		canvas.addEventListener("focus", () => match.useKeys(this.byKeys), {
			signal,
		});
		canvas.addEventListener("blur", () => match.useKeys(false), { signal });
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
				this.steering.clear();
				this.momentum.stop();
				this.stopRest();
				this.cancelGestures();
			},
			{ signal },
		);
	}

	dispose(): void {
		this.listeners.abort();
		this.stopRest();
	}

	private useKeys(byKeys: boolean): void {
		this.byKeys = byKeys;
		if (this.match.byKeys !== byKeys) this.match.useKeys(byKeys);
	}

	/** Moves what is steered by held keys or runs out after a drag. */
	update(now: number, seconds: number): void {
		if (this.isBlocked) {
			this.steering.clear();
			this.momentum.stop();
			this.cancelGestures();
			return;
		}
		const { world, match } = this;
		const { line } = match;
		this.canvas.classList.toggle("ui-on-grip", line?.isOnGrip === true);
		this.canvas.classList.toggle("ui-holds-grip", line?.isHeld === true);
		// A piece that was just laid has to be in the picture.
		const piece = line?.plan ? `${line.pieces}` : null;
		if (line && piece !== null && piece !== this.shownPiece) {
			this.keepInView(line.activeEnd.x + 0.5, line.activeEnd.y + 0.5);
		}
		this.shownPiece = piece;
		// On the way to a place nothing may run out, or it would end the journey there.
		const calm = this.lessMotion.matches || world.camera().isTravelling;
		const steps = this.steering.step(seconds, match.keys.codes, calm === true);
		const { panX, panY, turn, zoom, aimX, aimY, frame } = steps;
		// A movement without a way would still end a journey of the camera.
		if (panX !== 0 || panY !== 0) world.pan(panX, panY);
		if (turn !== 0) world.rotate(turn);
		if (zoom !== 0) world.zoom(zoom);
		if (panX || panY || turn || zoom) match.closeExplanation();
		if (calm || panX || panY || turn || zoom) this.momentum.stop();
		const run = this.momentum.step(seconds);
		if (run) world.pan(run.x, run.y);
		if (aimX !== 0 || aimY !== 0) this.aim(now, seconds, aimX, aimY, frame);
	}

	private aim(
		now: number,
		seconds: number,
		x: number,
		y: number,
		frame: boolean,
	): void {
		const { zone, siege } = this.match;
		const isPreview =
			zone.type === "preview" || zone.type === "line" || !!siege?.aim;
		if (isPreview && now < this.nextPreviewStep) return;
		this.nextPreviewStep = now + PREVIEW_STEP_MS;
		const step = isPreview ? 1 : AIM_SPEED * seconds;
		const at = this.match.aim(x * step, y * step, frame);
		this.keepInView(at.x, at.y);
	}

	private keepInView(x: number, y: number): void {
		const screen = this.world.toScreen(x, y);
		const { clientWidth: width, clientHeight: height } = this.canvas;
		// The build bar covers the lower part of the picture.
		const bar = this.canvas.parentElement?.querySelector(".azs-game-band");
		const covered = bar ? bar.clientHeight + BAR_GAP : 0;
		const isInside =
			screen &&
			screen.x > width * EDGE &&
			screen.x < width * (1 - EDGE) &&
			screen.y > height * EDGE &&
			screen.y < Math.min(height * (1 - EDGE * 1.6), height - covered);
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
			case "carry":
				this.match.carry(gesture.x, gesture.y);
				break;
			case "pan":
				this.drag(gesture.x, gesture.y);
				break;
			case "turn":
				this.world.rotate(gesture.x * TURN_PER_PIXEL);
				break;
			case "hover":
				this.match.hover(gesture.x, gesture.y);
				this.startRest(gesture.x, gesture.y);
		}
	}

	/** Every intention ends in the same call as with the mouse. */
	private touch(gesture: TouchGesture): void {
		if (this.isBlocked) return;
		const { match, world } = this;
		switch (gesture.type) {
			case "tap":
				match.tap(gesture.x, gesture.y);
				break;
			case "hold":
				match.explainAt(gesture.x, gesture.y, true);
				break;
			case "pan":
				this.drag(gesture.x, gesture.y);
				break;
			case "frame":
				match.frame(gesture, gesture.done);
				break;
			case "frameCancelled":
				match.marquee = null;
				break;
			case "carry":
				match.carry(gesture.x, gesture.y);
				break;
			case "pinch":
				this.momentum.stop();
				match.closeExplanation();
				world.pan(gesture.panX, gesture.panY);
				if (gesture.turn !== 0) this.turnAt(gesture);
				world.zoom(zoomForScale(gesture.scale), gesture.x, gesture.y);
		}
	}

	private drag(x: number, y: number): void {
		this.match.closeExplanation();
		this.world.pan(x, y);
		this.momentum.drag(x, y, performance.now());
	}

	/** The ground between the fingers stays there and turns with them. */
	private turnAt({ x, y, turn }: { x: number; y: number; turn: number }): void {
		const { world } = this;
		const ground = world.groundAt(x, y);
		world.rotate(-turn);
		const moved = ground && world.toScreen(ground.x, ground.y);
		if (moved) world.pan(x - moved.x, y - moved.y);
	}

	private startRest(x: number, y: number): void {
		this.stopRest();
		this.rest = setTimeout(() => {
			const { state } = this.match;
			if (this.isBlocked || state === "Z2" || state === "Z3") return;
			this.match.explainAt(x, y, false);
		}, REST_MS);
	}

	private stopRest(): void {
		clearTimeout(this.rest);
	}

	private keyDown(event: KeyboardEvent): void {
		// The world shows a ring only to those who walk through the page with Tab.
		this.canvas.classList.toggle("ui-tabbed", event.code === "Tab");
		// With these keys the browser is meant.
		if (event.ctrlKey || event.altKey || event.metaKey) return;
		const { code, shiftKey } = event;
		const { target } = event;
		if (target instanceof HTMLInputElement) return;
		this.byKeys = true;
		const isOnControl = target !== this.canvas && target !== document.body;
		if (isOnControl) this.match.byKeys = true;
		else this.useKeys(true);
		if (isOnControl && CONTROL_KEYS.test(code)) return;
		const { codes } = this.match.keys;
		if (heldKey(code, codes)) {
			event.preventDefault();
			if (!this.isBlocked) this.steering.press(code, shiftKey);
			return;
		}
		if (event.repeat) return;
		const action = keyAction(code, shiftKey, this.match.state, codes);
		if (!action) return;
		event.preventDefault();
		if (action === "confirm" || action === "confirmAdd") this.finishAim();
		this.match.act(action);
	}

	/** Enter means the place to which the arrow keys just pointed, even before the next image. */
	private finishAim(): void {
		const { aimX, aimY, frame } = this.steering.takeAim(this.match.keys.codes);
		if (aimX === 0 && aimY === 0) return;
		this.aim(performance.now(), ONE_IMAGE, aimX, aimY, frame);
	}

	private keyUp({ code }: KeyboardEvent): void {
		this.steering.release(code);
		if (!code.startsWith("Shift")) return;
		this.steering.releaseShift();
		this.match.endAimedFrame(true);
	}
}
