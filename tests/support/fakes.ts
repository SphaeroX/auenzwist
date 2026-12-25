/** Stand-ins for simulation and 3D view: records orders, looks straight down, 10 px per tile. */
import type {
	Command,
	Reason,
	SimClient,
	Snapshot,
	Speed,
} from "../../src/sim/protocol";
import type { Pick, Preview, Selection, WorldView } from "../../src/world/view";
import { createMap, definitions } from "./state";

export const PIXELS_PER_TILE = 10;

export class FakeSim implements SimClient {
	commands: Command[] = [];
	speeds: Speed[] = [];
	placeRequests: string[] = [];
	answer: (command: Command) => Reason = () => "ok";
	placeAnswer: Reason = "ok";
	private listener: ((snapshot: Snapshot) => void) | null = null;
	private failure: ((message: string) => void) | null = null;

	start = async () => ({ map: createMap(), definitions });
	setSpeed(speed: Speed) {
		this.speeds.push(speed);
	}
	async command(command: Command) {
		this.commands.push(command);
		return this.answer(command);
	}
	async canPlace(...args: Parameters<SimClient["canPlace"]>) {
		this.placeRequests.push(args.join(" "));
		return this.placeAnswer;
	}
	onSnapshot(listener: (snapshot: Snapshot) => void) {
		this.listener = listener;
		return () => {
			this.listener = null;
		};
	}
	onFailure(listener: (message: string) => void) {
		this.failure = listener;
		return () => {
			this.failure = null;
		};
	}
	dispose() {}

	send(snapshot: Snapshot) {
		this.listener?.(snapshot);
	}
	fail(message: string) {
		this.failure?.(message);
	}
}

export class FakeWorld implements WorldView {
	selection: Selection = { buildings: [], squads: [] };
	preview: Preview | null = null;
	crosshair: { x: number; y: number } | null = null;
	orders: string[] = [];
	looks: [number, number][] = [];
	moves: string[] = [];
	under: Pick | null = null;
	inFrame: number[] = [];

	setSnapshot() {}
	render() {}
	resize() {}
	setSelection(selection: Selection) {
		this.selection = selection;
	}
	setPreview(preview: Preview | null) {
		this.preview = preview;
	}
	showOrder(x: number, y: number, kind: string) {
		this.orders.push(`${kind} ${x} ${y}`);
	}
	setCrosshair(position: { x: number; y: number } | null) {
		this.crosshair = position;
	}
	pick(x: number, y: number, _passOwn?: boolean): Pick | null {
		return this.under ?? { type: "ground", ...this.groundAt(x, y) };
	}
	pickSquads() {
		return this.inFrame;
	}
	groundAt(x: number, y: number) {
		return { x: x / PIXELS_PER_TILE, y: y / PIXELS_PER_TILE };
	}
	toScreen(x: number, y: number) {
		return { x: x * PIXELS_PER_TILE, y: y * PIXELS_PER_TILE };
	}
	pan(x: number, y: number) {
		this.moves.push(`pan ${x} ${y}`);
	}
	rotate(radians: number) {
		this.moves.push(`rotate ${radians}`);
	}
	zoom(amount: number) {
		this.moves.push(`zoom ${amount}`);
	}
	lookAt(x: number, y: number) {
		this.looks.push([x, y]);
	}
	camera() {
		return { x: 12, y: 62, angle: 0, zoom: 0.5 };
	}
	info() {
		return {
			path: "webgl2" as const,
			gpu: "none",
			quality: "low" as const,
			frameMs: 16,
		};
	}
	dispose() {}
}
