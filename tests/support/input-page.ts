/** The page around `WorldInput` without a browser: canvas, window, events and a clock. */
import { vi } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import { WorldInput } from "../../src/input/world-input";
import { Match } from "../../src/ui/match";
import { CameraRig } from "../../src/world/camera-rig";
import type { Ride } from "../../src/world/view";
import { FakeSim, FakeWorld } from "./fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
	squad,
} from "./state";

const FRAME_MS = 16;

/** The fake world with the real camera on flat ground. */
export class CameraWorld extends FakeWorld {
	readonly rig = new CameraRig(
		{ heightAt: () => 0 },
		{ width: 96, height: 96 },
	);

	constructor() {
		super();
		this.rig.setViewport(1440, 900);
	}
	override groundAt(x: number, y: number) {
		return this.rig.groundAt(x, y) ?? { x: 0, y: 0 };
	}
	override toScreen(x: number, y: number) {
		return this.rig.toScreen(x, y, 0) ?? { x: 0, y: 0 };
	}
	override pan(x: number, y: number) {
		this.rig.pan(x, y);
	}
	override rotate(radians: number) {
		this.rig.rotate(radians);
	}
	override zoom(amount: number, x?: number, y?: number) {
		this.rig.zoom(amount, x, y);
	}
	override lookAt(x: number, y: number, instant?: boolean, ride?: Ride) {
		this.rig.lookAt(x, y, instant, ride);
	}
	override camera() {
		return this.rig.pose();
	}
}

class FakeInput extends EventTarget {}

class FakeCanvas extends EventTarget {
	clientWidth = 1440;
	clientHeight = 900;
	classList = { toggle: () => false };
	setPointerCapture() {}
	focus() {}
	getBoundingClientRect() {
		return { left: 0, top: 0 };
	}
}

type Fields = Record<string, unknown>;
const NO_KEYS = {
	shiftKey: false,
	ctrlKey: false,
	altKey: false,
	metaKey: false,
};

/** Call `vi.useFakeTimers` with `performance` before. */
export function openPage<World extends FakeWorld>(world: World) {
	const page = new EventTarget();
	const canvas = new FakeCanvas();
	const field = new FakeInput();
	vi.stubGlobal("window", page);
	vi.stubGlobal("document", { body: new EventTarget() });
	vi.stubGlobal("HTMLInputElement", FakeInput);
	vi.stubGlobal("WheelEvent", { DOM_DELTA_LINE: 1 });
	vi.stubGlobal("matchMedia", () => ({ matches: false }));
	const sim = new FakeSim();
	const match = new Match({
		sim,
		world,
		map: createMap(),
		definitions,
		guide: false,
		now: () => performance.now(),
		keys: new KeyBindings(),
	});
	sim.send(
		snapshot({
			buildings: [...castles, building({ id: 10 })],
			squads: [
				squad({ id: 50 }),
				squad({ id: 51, x: 26 }),
				squad({ id: 60, owner: 1, x: 70, y: 30 }),
			],
		}),
	);
	const input = new WorldInput(
		canvas as unknown as HTMLCanvasElement,
		match,
		world,
	);
	const send = (to: EventTarget, type: string, fields: Fields) => {
		const event = new Event(type, { cancelable: true });
		for (const [name, value] of Object.entries({ ...NO_KEYS, ...fields })) {
			Object.defineProperty(event, name, { value });
		}
		to.dispatchEvent(event);
		return event;
	};
	const pointer = (
		type: "down" | "move" | "up" | "cancel",
		x: number,
		y: number,
		fields: Fields = {},
	) =>
		send(canvas, `pointer${type}`, {
			pointerType: "mouse",
			pointerId: 1,
			button: type === "move" ? -1 : 0,
			buttons: 0,
			clientX: x,
			clientY: y,
			...fields,
		});
	const key = (type: "down" | "up", code: string, fields: Fields = {}) =>
		send(page, `key${type}`, {
			code,
			repeat: false,
			target: canvas,
			...fields,
		});
	/** Images that follow each other, as in the match. */
	const run = (ms: number) => {
		for (let passed = 0; passed < ms; passed += FRAME_MS) {
			vi.advanceTimersByTime(FRAME_MS);
			input.update(performance.now(), FRAME_MS / 1000);
			if (world instanceof CameraWorld) world.rig.update(performance.now());
		}
	};
	const blur = () => send(page, "blur", {});
	return {
		sim,
		world,
		match,
		input,
		field,
		pointer,
		key,
		run,
		blur,
		send,
		canvas,
	};
}
