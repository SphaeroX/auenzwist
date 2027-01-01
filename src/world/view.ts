/**
 * Contract between the user interface and the 3D view. Types only.
 * `src/world/create-view.ts` exports `createWorldView: CreateWorldView`.
 * All positions are in tiles, `x` east and `y` south.
 */

import type {
	AnyLine,
	Definitions,
	GameMap,
	GearKind,
	Houses,
	Siege,
	Snapshot,
	StandingKind,
	ThrownKind,
	Tile,
	TileSpot,
	WallPart,
	Walls,
	Ways,
} from "../sim/protocol";
import type { QualityMemory } from "./quality";

export type Quality = "low" | "medium" | "high";

export interface WorldOptions {
	canvas: HTMLCanvasElement;
	map: GameMap;
	definitions: Definitions;
	/** Whose colours and crests the sides carry. Never left out: others would silently appear. */
	houses: Houses;
	/** `auto` starts by GPU and lowers itself when images take too long. */
	quality: Quality | "auto";
	/** Carries the level that `auto` found from one view to the next. */
	qualityMemory?: QualityMemory;
	/** Trodden ways of the land. Without them the view lays out its own. */
	trails?: Ways["trails"] | undefined;
	/** Forces a path, for tests. Default: WebGPU, on failure or on Intel graphics WebGL2. */
	path?: "webgpu" | "webgl2";
	/** Lost device, shader errors. */
	onError(message: string): void;
}

export type Pick =
	| { type: "squad"; id: number; x: number; y: number }
	| { type: "building"; id: number; x: number; y: number }
	| { type: "wall"; id: number; x: number; y: number }
	/** Siege gear, a site of one as well. */
	| { type: "gear"; id: number; x: number; y: number }
	| { type: "ground"; x: number; y: number };

export interface Preview {
	building: StandingKind;
	/** Tile of the north-west corner. */
	x: number;
	y: number;
	rotation: number;
	allowed: boolean;
	/** Tiles in the way, row by row. Without it all tiles show `allowed`. */
	blockedTiles?: readonly boolean[] | undefined;
	/** Tiles around the plot on which the building would stand too steep. */
	steep?: readonly { x: number; y: number }[] | undefined;
}

/** A grip as it looks: at rest, under the pointer, being dragged, or steered with keys. */
export type GripLook = "rest" | "hover" | "held" | "focus";

export interface LineEnd extends Tile {
	/** The end that follows clicks and arrow keys. */
	isActive: boolean;
	look: GripLook;
}

/** A way, palisade or wall that is only planned. */
export interface LinePreview {
	/** The whole course, empty until the simulation has answered. */
	tiles: readonly TileSpot[];
	isAllowed: boolean;
	/** Without it a way. */
	kind?: AnyLine;
	/** It would lock somebody in, but may be built. */
	isWarned?: boolean;
	ends: readonly [LineEnd, LineEnd];
}

/** A gate or tower over the piece of a wall that it would replace. */
export interface WallPreview extends Tile {
	part: WallPart;
	isAllowed: boolean;
	/** A small gate for the own people only. */
	isPostern?: boolean;
}

/** An outwork that is only planned, by its north-west tile. */
export interface OutworkPreview extends Tile {
	isAllowed: boolean;
}

/** Gear, or the tile that a throw is meant for. */
export interface SiegePreview extends Tile {
	kind: GearKind | ThrownKind;
	isAllowed: boolean;
	/** Of a throw: where it comes from and how far it goes, in tiles. */
	from?: Tile;
	reachTiles?: number;
}

export interface Selection {
	buildings: readonly number[];
	squads: readonly number[];
	/** Id of a stretch of a line. */
	stretch?: number;
	/** Ids of pieces of walls. */
	walls?: readonly number[];
	/** Gear that nobody serves. Otherwise its squad is chosen. */
	gear?: number;
}

/** What lies under the pointer and can be chosen. */
export interface HoverTarget {
	type: "building" | "stretch" | "wall" | "gear";
	id: number;
}

export interface CameraPose {
	/** Point on the ground in the middle of the picture. */
	x: number;
	y: number;
	/** Radians, 0 looks north. */
	angle: number;
	/** 0 far away, 1 near. While it glides, the zoom at which it will arrive. */
	zoom: number;
	/** On its way to a place it was sent to. Views that jump there leave it out. */
	isTravelling?: boolean;
}

/** Slow journey of the camera. Any other movement ends it. */
export interface Ride {
	/** Zoom at which it arrives. */
	zoom: number;
	ms: number;
}

/** Screen coordinates are CSS pixels relative to the canvas. */
export interface WorldView {
	/** New state from the simulation. The view interpolates between the last two. */
	setSnapshot(snapshot: Snapshot, receivedAt: number): void;
	/** Draws one image. The caller owns the loop. */
	render(now: number): void;
	resize(): void;

	setSelection(selection: Selection): void;
	setPreview(preview: Preview | null): void;
	/** Ways of the land. The view shows by itself when a stretch is finished. */
	setWays?(ways: Ways): void;
	setLine?(line: LinePreview | null): void;
	setWalls?(walls: Walls): void;
	setWallPart?(preview: WallPreview | null): void;
	setOutwork?(preview: OutworkPreview | null): void;
	setSiege?(siege: Siege): void;
	setSiegePreview?(preview: SiegePreview | null): void;
	setHover?(target: HoverTarget | null): void;
	/** Short mark on the ground after an order. */
	showOrder(x: number, y: number, kind: "move" | "attack"): void;
	/** Keyboard crosshair, `null` hides it. */
	setCrosshair(position: { x: number; y: number } | null): void;

	/** `passOwn` looks past own squads, for orders. */
	pick(screenX: number, screenY: number, passOwn?: boolean): Pick | null;
	/** Own squads whose center lies in the rectangle. */
	pickSquads(x0: number, y0: number, x1: number, y1: number): number[];
	groundAt(screenX: number, screenY: number): { x: number; y: number } | null;
	/** `null` behind the camera. */
	toScreen(x: number, y: number): { x: number; y: number } | null;

	/** Keeps the ground point under the pointer. */
	pan(deltaX: number, deltaY: number): void;
	rotate(radians: number): void;
	/** Positive goes nearer; the point under the pointer stays if given. */
	zoom(amount: number, screenX?: number, screenY?: number): void;
	/** With a ride it goes there slowly, or at once for players who want less motion. */
	lookAt(x: number, y: number, instant?: boolean, ride?: Ride): void;
	camera(): CameraPose;

	info(): {
		path: "webgpu" | "webgl2";
		gpu: string;
		quality: Quality;
		/** Mean of the last 60 images. */
		frameMs: number;
	};
	dispose(): void;
}

/** Rejects if neither WebGPU nor WebGL2 works. */
export type CreateWorldView = (options: WorldOptions) => Promise<WorldView>;
