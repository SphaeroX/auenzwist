/**
 * A siege in the picture: gear with its crew, stones in the air, pitch, bees, dropped stones and
 * water, plans and the signs above. Boards: `DeskSiegeBuild` to `DeskSiegeSally`.
 */

import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { Material } from "@babylonjs/core/Materials/material";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import type { Scene } from "@babylonjs/core/scene";
import {
	type GearKind,
	type GearState,
	METERS_PER_TILE,
	PROJECTILE,
	type Siege,
	type SiegeRules,
	type Snapshot,
	type Tile,
	UNITS_PER_TILE,
	type WallPiece,
	type Walls,
} from "../sim/protocol";
import { Batch, createMesh } from "./batch";
import { sphereInView } from "./camera-rig";
import type { Crown } from "./crown";
import type { FigureTracker } from "./figure-tracker";
import { WIND } from "./flags";
import type { Ground } from "./ground";
import { clamp, createRandom, mix, smoothstep } from "./noise";
import type { QualitySettings } from "./quality";
import {
	JOINTS,
	type SiegeModelName,
	siegeModel,
	WHEELS,
} from "./siege-models";
import {
	type CrewWork,
	clockOf,
	faceOf,
	footOf,
	ladderTilt,
	ramSwing,
	SLING,
	type Station,
	shadowOf,
	slingArm,
	stationsOf,
	stoneAt,
	TO_WALL,
} from "./siege-motion";
import { createGroundSigns, pixelAt, plate, type Tone } from "./sign-tools";
import type { SpriteName } from "./sprite-atlas";
import { createSurfaceMaterial } from "./surface-material";
import type { SiegePreview } from "./view";
import type { WallInput } from "./wall-view";
import { WARM_SIEGE } from "./warm-up";
import { reachRing } from "./water-reach";

type Look = "done" | "rising" | "ghost";

/** Where a model stands: its origin and its axes. */
interface Frame {
	at: readonly [number, number, number];
	right: readonly [number, number, number];
	up: readonly [number, number, number];
	front: readonly [number, number, number];
}

/** What the picture remembers of a device. */
interface Device {
	state: GearState;
	before: { x: number; y: number; work: number };
	/** Radians, the front to +z at 0. */
	yaw: number;
	/** Shown place in tiles: a ram rolls up until its log reaches the wall. */
	x: number;
	y: number;
	/** Metres the wheels have rolled. */
	rolled: number;
	hasThrown: boolean;
	/** Arrows stick in the roof. */
	isStuck: boolean;
	isMoving: boolean;
	movedAt: number;
}

type Effect = { x: number; y: number; at: number } & (
	| { kind: "impact"; up: number }
	| { kind: "wreck"; yaw: number }
	| { kind: "fall"; side: GearState["side"]; tilt: number }
	| { kind: "drop"; from: Tile; up: number }
	| { kind: "throw"; what: "jug" | "basket"; from: Tile; up: number }
	| { kind: "steam" }
);

const LASTS: Record<Effect["kind"], number> = {
	impact: 3_200,
	wreck: 24_000,
	fall: 9_000,
	drop: 1_300,
	throw: 750,
	steam: 3_500,
};
const WHITE: Tone = [1, 1, 1];
const WOAD: Tone = [0.24, 0.44, 0.9];
const MADDER: Tone = [0.8, 0.27, 0.22];
const HEART: Tone = [1.5, 1.55, 1.9];
const PLAIN: Tone = [0.4, 0.4, 0.4];
const UP = [0, 1, 0] as const;
/** From here on nobody sees rungs and ropes, in metres. */
const FINE_TO = 90;
const REACH = 6;
/** Metres up to which each device grows while it is built. */
const TOP: Record<GearKind, number> = {
	ladder: 1,
	ram: 3.9,
	sling: 5,
	shelter: 3.5,
};
const FOOTING = 0.6;
/** Middle of the ram to the face of the wall when its log hits, in metres. */
const TO_FACE = 3.45;
const HALF_WALL = 1.45;
const CARRIED = 1.25;
/** Flames, puffs and bees for each place. */
const TONGUES = 9;
const PUFFS = 6;
const BEES = 90;
/** Radians per second in which gear turns. */
const TURN = 1.1;
/** The five tiles that pitch covers. */
const CROSS = [
	[0, 0],
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
] as const;
/** Tiles within which the badge of a squad covers a sign, and its height in pixels. */
const BADGE_NEAR = 1.6;
const BADGE_HEIGHT = 84;
const CLOCK_HEIGHT = 56;
/** What is dropped on the same tick for the whole match. */
const DROP_TICKS = 60;

export interface SiegeView {
	preview: SiegePreview | null;
	/** Ids of chosen squads, and of a device that nobody serves. */
	squads: readonly number[];
	selected: number | null;
	hovered: number | null;
	setWalls(walls: Walls): void;
	setSiege(siege: Siege, now: number): void;
	watch(snapshot: Snapshot, now: number): void;
	/** Tiles that nothing may hide. */
	places(): Tile[];
	/** Before the figures are drawn: the crew takes its places. */
	update(input: WallInput, figures: FigureTracker): void;
}

const keyOf = (x: number, y: number): number =>
	Math.floor(y) * 4096 + Math.floor(x);

function frameAt(
	x: number,
	y: number,
	z: number,
	yaw: number,
	tilt = 0,
): Frame {
	const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
	return tilted(
		{ at: [x, y, z], right: [cos, 0, -sin], up: UP, front: [sin, 0, cos] },
		tilt,
	);
}

/** Leans the frame to its front around its own right axis. */
function tilted({ at, right, up, front }: Frame, angle: number): Frame {
	const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
	const axis = (a: Frame["up"], b: Frame["up"], share: number) =>
		[0, 1, 2].map(
			(i) => (a[i] as number) * cos + (b[i] as number) * share,
		) as unknown as Frame["up"];
	return { at, right, up: axis(up, front, sin), front: axis(front, up, -sin) };
}

/** A frame that sits at a point of another one. */
function inside(
	frame: Frame,
	x: number,
	y: number,
	z: number,
	axes: Frame = frame,
): Frame {
	const { at, right, up, front } = frame;
	const point = [0, 1, 2].map(
		(i) =>
			(at[i] as number) +
			(right[i] as number) * x +
			(up[i] as number) * y +
			(front[i] as number) * z,
	) as unknown as Frame["at"];
	return { ...axes, at: point };
}

function turnTo(from: number, to: number, most: number): number {
	const way = Math.atan2(Math.sin(to - from), Math.cos(to - from));
	return from + clamp(way, -most, most);
}

export function createSiegeView(
	scene: Scene,
	ground: Ground,
	surfaces: RawTexture2DArray,
	matt: StandardMaterial,
	shadows: ShadowGenerator,
	/** Middles of the castles by owner, in tiles. */
	homes: readonly Tile[],
	crown: Crown,
	rules: SiegeRules | undefined,
	{ fineDetail }: QualitySettings,
): SiegeView {
	const rising = createSurfaceMaterial(
		"siege rising",
		scene,
		surfaces,
		"rising",
	).material;
	rising.backFaceCulling = false;
	const ghost = createSurfaceMaterial(
		"siege ghost",
		scene,
		surfaces,
		"ghost",
	).material;
	ghost.alpha = 0.74;
	ghost.transparencyMode = Material.MATERIAL_ALPHABLEND;
	ghost.needDepthPrePass = true;
	const materials: Record<Look, StandardMaterial> = {
		done: matt,
		rising,
		ghost,
	};
	const { stroke, lay } = createGroundSigns(ground);

	const batches = new Map<string, Batch<"tint">>();
	const batchOf = (
		model: SiegeModelName,
		look: Look,
		isFine: boolean,
		shadow: "cast" | "blot" = "cast",
	) => {
		const isBlot = look === "done" && shadow === "blot";
		const name = `${model} ${look}${isFine ? " fine" : ""}${isBlot ? " far" : ""}`;
		const known = batches.get(name);
		if (known) return known;
		const source = siegeModel(model, isFine);
		const mesh = createMesh(name, source, materials[look], scene);
		mesh.receiveShadows = look !== "ghost";
		if (look === "ghost") mesh.alphaIndex = 1;
		const batch = new Batch<"tint">(mesh, { tint: 4 }, 8);
		if (look === "done" && !isBlot) batch.castShadows(shadows);
		batches.set(name, batch);
		return batch;
	};
	for (const model of WARM_SIEGE) {
		batchOf(model, "done", false);
		if (fineDetail) batchOf(model, "done", true);
		else batchOf(model, "done", false, "blot");
	}
	for (const look of ["rising", "ghost"] as const) {
		for (const model of ["ram", "sling", "shelter", "ladder"] as const) {
			batchOf(model, look, fineDetail);
		}
	}

	let siege: Siege | null = null;
	let pieces: readonly WallPiece[] = [];
	const pieceAt = new Map<number, WallPiece>();
	const devices = new Map<number, Device>();
	let effects: Effect[] = [];
	let snapshot: Snapshot | null = null;
	let tick = 0;
	let siegeTick = 0;
	let receivedAt = 0;
	let interval = 100;
	let drawnAt = 0;
	/** When fire and bees came, so that they begin after the jug has landed. */
	const since = new Map<string, number>();
	let lastPlan: SiegePreview | null = null;

	const nearestWall = (
		{ owner, x, y, goal }: GearState,
		reach: number,
	): WallPiece | undefined => {
		let best: WallPiece | undefined;
		let nearest = reach;
		for (const piece of pieces) {
			if (piece.owner === owner || !piece.isUp) continue;
			const way = Math.hypot(piece.x + 0.5 - x, piece.y + 0.5 - y);
			if (way > nearest || (best && best.id === goal)) continue;
			if (piece.id === goal || way < nearest) [best, nearest] = [piece, way];
		}
		return best;
	};

	/** Where a device looks when it does not move. */
	const facing = (state: GearState): number | null => {
		if (state.isStanding) {
			const [dx, dy] = TO_WALL[state.side];
			return Math.atan2(dx, dy);
		}
		const goal = pieces.find(({ id }) => id === state.goal);
		const other = siege?.gear.find(({ id }) => id === state.goal);
		const foe = snapshot?.squads.find(({ id }) => id === state.goal);
		const wall = goal && { x: goal.x + 0.5, y: goal.y + 0.5 };
		const near = nearestWall(state, 16);
		const at =
			wall ??
			other ??
			foe ??
			(near && { x: near.x + 0.5, y: near.y + 0.5 }) ??
			homes[1 - state.owner];
		return at ? Math.atan2(at.x - state.x, at.y - state.y) : null;
	};

	const manNear = (at: Tile, reach: number, owner?: number): Tile | null => {
		const { squads = [] } = snapshot ?? {};
		let best: Tile | null = null;
		let nearest = reach;
		for (const { x, y, owner: side } of squads) {
			if (owner !== undefined && side !== owner) continue;
			const way = Math.hypot(x - at.x, y - at.y);
			if (way < nearest) [best, nearest] = [{ x, y }, way];
		}
		return best;
	};

	/** The simulation lights a place at once; the picture shows how the jar gets there. */
	const thrown = (what: "jug" | "basket", at: Tile, now: number): void => {
		const isOwn =
			lastPlan &&
			Math.hypot(lastPlan.x + 0.5 - at.x, lastPlan.y + 0.5 - at.y) < 1;
		const from = (isOwn && lastPlan?.from) || manNear(at, 7.5, 1);
		if (!from) return;
		const up = crown.topAt(from.x, from.y) ?? ground.heightAt(from.x, from.y);
		effects.push({ kind: "throw", what, ...at, from, up: up + 1.6, at: now });
	};

	const fireKey = (x: number, y: number) => `fire ${x} ${y}`;
	const beesKey = (x: number, y: number) => `bees ${x} ${y}`;

	/** What came and went since the last state. */
	const compare = (next: Siege, now: number): void => {
		const isFirst = siege === null;
		const alive = new Set(next.gear.map(({ id }) => id));
		for (const [id, { state, yaw, x, y }] of devices) {
			if (alive.has(id)) continue;
			devices.delete(id);
			if (state.workLeft > 0) continue;
			if (state.isStanding) {
				const tilt = ladderTilt({ raised: 1, pushed: 1 });
				effects.push({ kind: "fall", x, y, side: state.side, tilt, at: now });
			} else effects.push({ kind: "wreck", x, y, yaw, at: now });
		}
		const flying = new Set(next.stones.map(({ id }) => id));
		for (const { id, from, to } of siege?.stones ?? []) {
			if (flying.has(id)) continue;
			const place = struck(from, to);
			const up = heightOfGoal(to) - ground.heightAt(place.x, place.y);
			effects.push({ kind: "impact", ...place, up, at: now });
		}
		const places = new Map<string, () => void>();
		for (const { x, y, ticksLeft } of next.fires) {
			if (ticksLeft <= 0) continue;
			const at = { x: x + 0.5, y: y + 0.5 };
			places.set(fireKey(x, y), () => thrown("jug", at, now));
		}
		for (const { x, y, ticksLeft } of next.swarms) {
			if (ticksLeft <= 0) continue;
			places.set(beesKey(x, y), () => thrown("basket", { x, y }, now));
		}
		for (const [key, begin] of places) {
			if (since.has(key)) continue;
			since.set(key, isFirst ? Number.NEGATIVE_INFINITY : now);
			if (!isFirst) begin();
		}
		for (const key of [...since.keys()]) {
			if (places.has(key)) continue;
			since.delete(key);
		}
		// Water puts out before the time is up.
		for (const { x, y, ticksLeft } of siege?.fires ?? []) {
			if (ticksLeft < 5 || places.has(fireKey(x, y))) continue;
			effects.push({ kind: "steam", x: x + 0.5, y: y + 0.5, at: now });
		}
	};

	/** Stones of a sling come down on the top of a wall or on the grass. */
	const heightOfGoal = ({ x, y }: Tile): number =>
		ground.heightAt(x, y) + (pieceAt.get(keyOf(x, y))?.isUp ? 3.4 : 0.3);

	/** A wall is hit on the face towards the sling, not in its middle. */
	const struck = (from: Tile, to: Tile): Tile => {
		if (!pieceAt.get(keyOf(to.x, to.y))?.isUp) return { x: to.x, y: to.y };
		return faceOf(to, from, HALF_WALL + 0.3);
	};

	const adopt = (next: Siege, now: number): void => {
		for (const state of next.gear) {
			const known = devices.get(state.id);
			if (!known) {
				const { x, y, work } = state;
				devices.set(state.id, {
					state,
					before: { x, y, work },
					yaw: facing(state) ?? 0,
					x,
					y,
					rolled: 0,
					hasThrown: false,
					isStuck: false,
					isMoving: false,
					movedAt: Number.NEGATIVE_INFINITY,
				});
				continue;
			}
			const { x, y, work } = known.state;
			// A stroke that begins anew does not run backwards.
			known.before = { x, y, work: work > state.work ? 0 : work };
			if (state.kind === "sling" && work > state.work) known.hasThrown = true;
			if (Math.hypot(state.x - x, state.y - y) > 0.004) known.movedAt = now;
			known.isMoving = now - known.movedAt < 350;
			known.state = state;
		}
	};

	const show = (
		model: SiegeModelName,
		{ at, right, up, front }: Frame,
		input: WallInput,
		look: Look = "done",
		tint: Tone = PLAIN,
		/** Brightness, or the height up to which it stands already. */
		tone = 1,
		stretch = 1,
	): void => {
		const { eye } = input;
		const far = Math.hypot(
			at[0] - (eye.position[0] as number),
			at[1] - (eye.position[1] as number),
			at[2] - (eye.position[2] as number),
		);
		const isFine = input.settings.fineDetail && far < FINE_TO;
		const shadow = shadowOf(input.settings.fineDetail, eye.distance);
		const { list } = batchOf(model, look, isFine, shadow);
		const slot = list.add();
		const { matrix, tint: tints } = list.data;
		matrix.set(
			[
				...[right[0], right[1], right[2], 0],
				...[up[0] * stretch, up[1] * stretch, up[2] * stretch, 0],
				...[front[0], front[1], front[2], 0],
				...[at[0], at[1], at[2], 1],
			],
			slot * 16,
		);
		tints.set([tint[0], tint[1], tint[2], tone], slot * 4);
	};

	/** Draws one device in any state, also as a plan. */
	const drawGear = (
		kind: GearKind,
		frame: Frame,
		input: WallInput,
		look: Look,
		tint: Tone,
		tone: number,
		{
			swing = 0,
			arm = SLING.loaded as number,
			isLaid = false,
			rolled = 0,
		}: { swing?: number; arm?: number; isLaid?: boolean; rolled?: number } = {},
	): void => {
		const part = (model: SiegeModelName, at: Frame, stretch = 1) =>
			show(model, at, input, look, tint, tone, stretch);
		if (kind === "ladder") {
			part("ladder", frame);
			return;
		}
		part(kind, frame);
		// What moves is fitted last.
		const isWhole = look !== "rising";
		if (kind === "ram" || kind === "shelter") {
			const { x, z } = WHEELS[kind];
			for (const [sx, sz] of [
				[-1, -1],
				[1, -1],
				[-1, 1],
				[1, 1],
			] as const) {
				const hub = inside(frame, sx * x, JOINTS.wheel, sz * z);
				part("wheel", tilted(hub, rolled / JOINTS.wheel));
			}
		}
		if (!isWhole) return;
		if (kind === "ram") {
			const hook = inside(frame, 0, JOINTS.ridge, 0);
			// The ropes lean, the log stays level.
			const lean = -swing / JOINTS.drop;
			const up = [0, 1, 2].map(
				(i) => (hook.up[i] as number) + (hook.front[i] as number) * lean,
			) as unknown as Frame["up"];
			part("ramLog", { ...hook, up });
		}
		if (kind === "sling") {
			const axle = inside(frame, 0, JOINTS.axle, 0);
			const beam = tilted(axle, -arm);
			part("slingArm", beam);
			part("slingWeight", inside(beam, 0, -JOINTS.short, 0, frame));
			const tip = inside(beam, 0, JOINTS.arm, 0);
			// Drawn out along the trough, else it dangles.
			const goal = isLaid
				? inside(frame, 0, 0.55, -1.6).at
				: ([tip.at[0], tip.at[1] - 2, tip.at[2]] as const);
			const way = goal.map((value, i) => value - (tip.at[i] as number));
			const length = Math.hypot(...way);
			const along = way.map((value) => value / length);
			const { right } = frame;
			const [a, b, c] = along as [number, number, number];
			const across = [
				right[1] * c - right[2] * b,
				right[2] * a - right[0] * c,
				right[0] * b - right[1] * a,
			] as const;
			part(
				"slingRope",
				{ at: tip.at, right, up: [a, b, c], front: across },
				length,
			);
			if (isLaid) part("boulder", { ...frame, at: goal });
		}
	};

	/** Rolls and turns the device, and says where it stands. */
	const settle = (device: Device, share: number, seconds: number): Frame => {
		const { state, before } = device;
		const x = mix(before.x, state.x, share);
		const y = mix(before.y, state.y, share);
		let goal = facing(state);
		if (device.isMoving && state.kind !== "sling") {
			goal = Math.atan2(state.x - before.x, state.y - before.y);
			if (state.x === before.x && state.y === before.y) goal = device.yaw;
		}
		let [toX, toY] = [x, y];
		if (state.kind === "ram" && state.work > 0 && !device.isMoving) {
			const wall = nearestWall(state, 1.7);
			if (wall) {
				const [dx, dy] = [wall.x + 0.5 - x, wall.y + 0.5 - y];
				const far = Math.hypot(dx, dy) || 1;
				const near = (TO_FACE + HALF_WALL) / METERS_PER_TILE;
				toX = wall.x + 0.5 - (dx / far) * near;
				toY = wall.y + 0.5 - (dy / far) * near;
				goal = Math.atan2(dx, dy);
			}
		}
		const isRaised =
			state.kind === "ladder" && state.work > 0 && !state.isStanding;
		if (isRaised) {
			const wall = nearestWall(state, 4);
			if (wall) {
				const foot = footOf(wall, device);
				const [dx, dy] = TO_WALL[foot.side];
				[toX, toY] = [foot.x, foot.y];
				goal = Math.atan2(dx, dy);
			}
		}
		if (goal !== null) device.yaw = turnTo(device.yaw, goal, TURN * seconds);
		const pace = device.isMoving ? 3 : isRaised ? 1.3 : 0.5;
		const most = pace * seconds;
		const step = (from: number, to: number) => clamp(to - from, -most, most);
		const [sx, sy] = [step(device.x, toX), step(device.y, toY)];
		device.x += sx;
		device.y += sy;
		const [sin, cos] = [Math.sin(device.yaw), Math.cos(device.yaw)];
		device.rolled += (sx * sin + sy * cos) * METERS_PER_TILE;
		const slope =
			(ground.heightAt(device.x + sin * 0.4, device.y + cos * 0.4) -
				ground.heightAt(device.x - sin * 0.4, device.y - cos * 0.4)) /
			(0.8 * METERS_PER_TILE);
		return frameAt(
			device.x * METERS_PER_TILE,
			ground.heightAt(device.x, device.y),
			device.y * METERS_PER_TILE,
			device.yaw,
			-Math.atan(slope),
		);
	};

	const workOf = ({ state, isMoving }: Device): CrewWork => {
		if (state.workLeft > 0) return "site";
		if (isMoving) return "move";
		const isRaised = state.kind === "ladder" && state.work > 0;
		const isBusy = state.kind === "ram" || state.kind === "sling" || isRaised;
		return isBusy && state.work > 0 && state.crew > 0 ? "work" : "rest";
	};

	/** Men of the crew by squad, each at his grip. */
	const callCrews = (figures: FigureTracker): void => {
		const stations = new Map<number, Station>();
		const crews = new Map<number, { id: number }[]>();
		const served = new Set<number>();
		for (const { state } of devices.values()) {
			if (state.squad !== null && !state.isStung && !state.isStanding) {
				served.add(state.squad);
			}
		}
		if (served.size > 0) {
			for (let slot = 0; slot < figures.slots; slot++) {
				const squad = figures.squad[slot] as number;
				if (!figures.alive[slot] || !served.has(squad)) continue;
				if ((figures.fallen[slot] as number) > 0) continue;
				const [x, y] = [figures.x[slot] as number, figures.y[slot] as number];
				const device = [...devices.values()].find(
					({ state }) => state.squad === squad,
				);
				if (!device || Math.hypot(x - device.x, y - device.y) > 2.6) continue;
				const men = crews.get(squad) ?? [];
				men.push({ id: figures.id[slot] as number });
				crews.set(squad, men);
			}
		}
		for (const device of devices.values()) {
			const { state, yaw, x, y } = device;
			const men = state.squad !== null ? crews.get(state.squad) : undefined;
			if (!men || state.isStanding) continue;
			const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
			for (const [id, grip] of stationsOf(state.kind, workOf(device), men)) {
				stations.set(id, {
					x: x + (cos * grip.x + sin * grip.z) / METERS_PER_TILE,
					y: y + (-sin * grip.x + cos * grip.z) / METERS_PER_TILE,
					yaw: yaw + grip.yaw,
					activity: grip.activity,
				});
			}
		}
		crown.stations = stations;
		crown.ladders = [...devices.values()]
			.filter(({ state }) => state.isStanding)
			.map(({ state: { x, y, side, owner } }) => ({ x, y, side, owner }));
	};

	const puff = (
		{ eye, sprites }: WallInput,
		sprite: SpriteName,
		x: number,
		y: number,
		z: number,
		wide: number,
		high: number,
		[r, g, b]: Tone,
		alpha: number,
	): void => {
		sprites.air.add(
			sprite,
			...([x, y, z, eye.right, wide, eye.up, high, r, g, b, alpha] as const),
		);
	};

	/** Flames that lick up from a place, `wide` metres across, with their smoke. */
	const flames = (
		input: WallInput,
		x: number,
		y: number,
		z: number,
		wide: number,
		high: number,
		seed: number,
		strength: number,
		hasSmoke: boolean,
	): void => {
		const { seconds, isStill } = input;
		const time = isStill ? 0 : seconds;
		// Low broad flames around, tall ones in the middle, and a pale heart in front.
		for (let i = 0; i < TONGUES; i++) {
			const own = (i * 0.618 + seed * 0.37) % 1;
			const isHeart = i % 3 === 2;
			const out = isHeart ? 0.14 : 0.1 + 0.3 * own;
			const beat = time * (1.5 + own) + i * 1.9 + seed;
			const flicker = 0.8 + 0.2 * Math.sin(beat * 4.3) * Math.sin(beat * 2.7);
			const tall = isHeart ? 0.55 : 1.15 - 1.5 * out;
			const height = high * tall * flicker * strength;
			const angle = i * 2.4 + seed;
			puff(
				input,
				Math.floor(beat * 2 + own) % 2 === 0 ? "flame" : "flame2",
				x + Math.cos(angle) * wide * out,
				y + height * 0.4,
				z + Math.sin(angle) * wide * out,
				wide * (isHeart ? 0.34 : 0.5) * (0.5 + strength / 2),
				height * 1.1,
				isHeart ? HEART : WHITE,
				(isHeart ? 0.95 : 0.72) * strength,
			);
		}
		if (!hasSmoke) return;
		for (let i = 0; i < PUFFS; i++) {
			const age = (time * 0.17 + i / PUFFS + seed * 0.29) % 1;
			const size = mix(0.9, 3.4, age) * (0.6 + wide * 0.16);
			const drift = age * age * 5;
			const tone = mix(0.34, 0.62, age);
			puff(
				input,
				"smoke",
				x + WIND[0] * drift,
				y + high * 0.6 + age * 7,
				z + WIND[2] * drift,
				size,
				size,
				[tone, tone * 0.97, tone * 0.93],
				0.62 * strength * smoothstep(0, 0.15, age) * (1 - age) ** 0.9,
			);
		}
	};

	/** Burning pitch: flames, embers and black grass. The black stays while the place rests. */
	const drawFire = (
		input: WallInput,
		{ x, y, ticksLeft, restTicks }: Siege["fires"][number],
	): void => {
		const born = since.get(fireKey(x, y));
		const age = born === undefined ? Infinity : input.now - born - 600;
		const middle = { x: x + 0.5, y: y + 0.5 };
		if (
			!sphereInView(
				input.eye,
				middle.x * METERS_PER_TILE,
				ground.heightAt(middle.x, middle.y) + 3,
				middle.y * METERS_PER_TILE,
				10,
			)
		) {
			return;
		}
		if (age < 0) return;
		const isLit = ticksLeft > 0;
		const blaze = Math.min(1, 0.25 + age / 900) * smoothstep(0, 18, ticksLeft);
		const ash = isLit ? Math.min(1, age / 2500) : smoothstep(0, 60, restTicks);
		const layer = input.sprites.ground;
		for (const [i, [dx, dy]] of CROSS.entries()) {
			const [tx, ty] = [middle.x + dx, middle.y + dy];
			const isOnWall = pieceAt.get(keyOf(tx, ty))?.isUp;
			const seed = i * 1.7 + x * 0.31 + y * 0.53;
			if (!isOnWall) {
				lay(
					layer,
					"soft",
					tx,
					ty,
					1.5,
					1.5,
					seed,
					[0.05, 0.04, 0.03],
					0.62 * ash,
				);
			}
			if (!isLit) continue;
			const [wx, wz] = [tx * METERS_PER_TILE, ty * METERS_PER_TILE];
			const base = ground.heightAt(tx, ty) + 0.05;
			for (let j = 0; j < 12 && !isOnWall; j++) {
				const angle = j * 2.4 + seed;
				const far = 0.12 + 0.036 * j;
				const glow = 0.5 + 0.35 * Math.sin(input.seconds * 3 + j * 2 + seed);
				lay(
					layer,
					"soft",
					tx + Math.cos(angle) * far,
					ty + Math.sin(angle) * far,
					0.13,
					0.06,
					angle * 1.7,
					[1, 0.4, 0.1],
					glow * blaze,
				);
			}
			const high = i === 0 ? 2.7 : 2;
			flames(input, wx, base, wz, 2.6, high, seed, blaze, i % 2 === 0);
		}
	};

	/** A small dark swarm that never rests: read by its movement, not by its colour. */
	const drawBees = (
		input: WallInput,
		{ x, y, ticksLeft }: Siege["swarms"][number],
	): void => {
		const born = since.get(beesKey(x, y)) ?? Number.NEGATIVE_INFINITY;
		const age = input.now - born - 700;
		if (ticksLeft <= 0 || age < 0) return;
		const { eye, seconds, isStill } = input;
		const [wx, wz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
		const base = (crown.topAt(x, y) ?? ground.heightAt(x, y)) + 1.5;
		if (!sphereInView(eye, wx, base, wz, 7)) return;
		const wide = smoothstep(0, 1200, age);
		const alpha = smoothstep(0, 15, ticksLeft);
		// Never smaller than about two pixels.
		const size = Math.max(0.1, eye.distance * 0.0021);
		const random = createRandom(keyOf(x, y));
		for (let i = 0; i < BEES; i++) {
			const [a, b, c] = [random(), random(), random()];
			const time = (isStill ? 3 : seconds) * (1.1 + a * 1.6) + b * 40;
			const far = (0.3 + 4.6 * c ** 1.8) * (0.25 + 0.75 * wide);
			const angle = time * (i % 2 ? 1 : -1) + Math.sin(time * 2.3) * 0.7;
			puff(
				input,
				"soft",
				wx + Math.cos(angle) * far,
				base + Math.sin(time * 1.7 + a * 6) * 0.7 + (b - 0.4) * 1.5,
				wz + Math.sin(angle) * far * 0.9,
				size * 1.7,
				size * 1.2,
				i % 3 === 0 ? [0.86, 0.6, 0.12] : [0.07, 0.05, 0.03],
				alpha,
			);
		}
	};

	const dust = (
		input: WallInput,
		x: number,
		y: number,
		z: number,
		age: number,
		size: number,
		tone: Tone,
		strength: number,
		seed: number,
	): void => {
		const random = createRandom(seed);
		for (let i = 0; i < 9; i++) {
			const [angle, far, own] = [random() * 6.3, random(), random()];
			const spread = size * (0.3 + 1.5 * Math.sqrt(age)) * (0.3 + far);
			const wide = size * (0.7 + 1.7 * Math.sqrt(age)) * (0.7 + own * 0.6);
			puff(
				input,
				"smoke",
				x + Math.cos(angle) * spread,
				y + size * age * 1.6 * (0.3 + own),
				z + Math.sin(angle) * spread,
				wide,
				wide,
				tone,
				strength * Math.min(1, age * 12 + 0.3) * (1 - age) ** 1.5,
			);
		}
	};

	/** Stones or splinters that spring from a blow and fall. */
	const chips = (
		input: WallInput,
		x: number,
		y: number,
		z: number,
		seconds: number,
		floor: number,
		seed: number,
	): void => {
		const random = createRandom(seed);
		for (let i = 0; i < 7; i++) {
			const angle = random() * 6.3;
			const pace = 1.5 + random() * 2.5;
			const rise = 2 + random() * 3;
			const up = y + rise * seconds - 4.9 * seconds ** 2;
			const size = 0.3 + random() * 0.35;
			const spin = frameAt(
				x + Math.cos(angle) * pace * seconds,
				Math.max(floor + 0.08, up),
				z + Math.sin(angle) * pace * seconds,
				angle + (up > floor ? seconds * 5 : 0),
			);
			const small = (axis: Frame["up"]) =>
				axis.map((value) => value * size) as unknown as Frame["up"];
			show(
				"boulder",
				{
					at: spin.at,
					right: small(spin.right),
					up: small(spin.up),
					front: small(spin.front),
				},
				input,
			);
		}
	};

	const drawEffect = (input: WallInput, effect: Effect): void => {
		const { x, y } = effect;
		const [wx, wz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
		const base = ground.heightAt(x, y);
		if (!sphereInView(input.eye, wx, base + 3, wz, 14)) return;
		const passed = input.now - effect.at;
		const age = clamp(passed / LASTS[effect.kind], 0, 1);
		const seed = keyOf(x * 7, y * 7);
		switch (effect.kind) {
			case "impact": {
				const up = base + effect.up;
				dust(input, wx, up, wz, age, 1.5, [0.76, 0.72, 0.64], 0.75, seed);
				if (passed < 1_600) chips(input, wx, up, wz, passed / 1000, base, seed);
				return;
			}
			case "wreck": {
				const sunk = smoothstep(0.8, 1, age) * 1.2;
				show("wreck", frameAt(wx, base - sunk, wz, effect.yaw), input);
				if (passed < 2_500) {
					const share = passed / 2_500;
					dust(
						input,
						wx,
						base + 0.6,
						wz,
						share,
						1.6,
						[0.6, 0.54, 0.44],
						0.6,
						seed,
					);
				}
				return;
			}
			case "fall": {
				// Over backwards, faster and faster, with a small rebound.
				const share = Math.min(1, passed / 1_100);
				const tilt = mix(effect.tilt, -Math.PI / 2 + 0.03, share ** 2.2);
				const sunk = smoothstep(0.75, 1, age) * 0.5;
				const [dx, dy] = TO_WALL[effect.side];
				const yaw = Math.atan2(dx, dy);
				show(
					"ladder",
					frameAt(wx + dx * 0.9, base + 0.1 - sunk, wz + dy * 0.9, yaw, tilt),
					input,
				);
				if (share === 1 && passed < 2_600) {
					const cloud = (passed - 1_100) / 1_500;
					dust(
						input,
						wx - dx * 3,
						base + 0.3,
						wz - dy * 3,
						cloud,
						1,
						[0.66, 0.6, 0.48],
						0.4,
						seed,
					);
				}
				return;
			}
			case "drop": {
				const random = createRandom(seed);
				for (let i = 0; i < 4; i++) {
					const seconds = passed / 1000 - i * 0.12;
					if (seconds < 0) continue;
					const fallen = 4.9 * seconds ** 2;
					const from = effect.up + base;
					const up = from - fallen;
					const share = Math.min(1, seconds / Math.sqrt(from / 4.9 || 1));
					const aside = (random() - 0.5) * 0.35;
					const px = mix(effect.from.x, x, 0.35 + 0.65 * share) + aside;
					const py = mix(effect.from.y, y, 0.35 + 0.65 * share) + aside;
					if (up < base + 0.15 && seconds > 1) continue;
					show(
						"boulder",
						frameAt(
							px * METERS_PER_TILE,
							Math.max(base + 0.15, up),
							py * METERS_PER_TILE,
							i + seconds * 4,
						),
						input,
					);
				}
				if (passed > 750) {
					const share = (passed - 750) / 550;
					dust(
						input,
						wx,
						base + 1,
						wz,
						share,
						0.8,
						[0.7, 0.66, 0.58],
						0.5,
						seed,
					);
				}
				return;
			}
			case "throw": {
				const share = age;
				const { from, up } = effect;
				const px = mix(from.x, x, share) * METERS_PER_TILE;
				const pz = mix(from.y, y, share) * METERS_PER_TILE;
				const goal = (crown.topAt(x, y) ?? base) + 0.3;
				const arc = 2 + Math.hypot(x - from.x, y - from.y) * 0.5;
				const py = mix(up, goal, share) + 4 * arc * share * (1 - share);
				const spin = frameAt(px, py, pz, share * 3, share * 7);
				show(effect.what, spin, input);
				if (effect.what === "jug") {
					puff(input, "flame", px, py + 0.4, pz, 0.45, 0.7, WHITE, 0.95);
					puff(
						input,
						"smoke",
						px,
						py + 0.8,
						pz,
						0.7,
						0.7,
						[0.3, 0.29, 0.28],
						0.4,
					);
				}
				return;
			}
			case "steam":
				dust(input, wx, base + 0.5, wz, age, 2, [0.92, 0.93, 0.95], 0.6, seed);
		}
	};

	/** Water from pails, in short arcs from each man to the fire. */
	const drawWater = (input: WallInput, figures: FigureTracker): void => {
		for (const { squad, x, y } of siege?.dousing ?? []) {
			let men = 0;
			for (let slot = 0; slot < figures.slots && men < 5; slot++) {
				if (!figures.alive[slot] || figures.squad[slot] !== squad) continue;
				const [fx, fy] = [figures.x[slot] as number, figures.y[slot] as number];
				const way = Math.hypot(x + 0.5 - fx, y + 0.5 - fy);
				if (way > 3 || way < 0.2) continue;
				men++;
				for (let i = 0; i < 16; i++) {
					const beat = input.seconds * 0.9 + men * 0.37;
					const share = (beat % 1) * 1.7 - i * 0.026;
					if (share < 0 || share > 1) continue;
					const px = mix(fx, x + 0.5, share);
					const py = mix(fy, y + 0.5, share);
					const up =
						mix(1.3, 0.3, share) +
						(crown.lift[slot] as number) * (1 - share) +
						3.2 * share * (1 - share);
					puff(
						input,
						"soft",
						px * METERS_PER_TILE + ((i * 0.37) % 0.3) - 0.15,
						ground.heightAt(px, py) + up,
						py * METERS_PER_TILE + ((i * 0.53) % 0.3) - 0.15,
						0.24,
						0.3,
						[0.78, 0.87, 0.95],
						0.75,
					);
				}
			}
			const [wx, wz] = [
				(x + 0.5) * METERS_PER_TILE,
				(y + 0.5) * METERS_PER_TILE,
			];
			const base = ground.heightAt(x + 0.5, y + 0.5);
			const share = (input.seconds * 0.6) % 1;
			dust(input, wx, base + 0.8, wz, share, 1.1, [0.9, 0.92, 0.94], 0.4, 7);
		}
	};

	/** Pixels by which a sign makes room for the badge of a squad below it. */
	const above = (x: number, z: number): number => {
		const isUnder = (snapshot?.squads ?? []).some(
			(squad) =>
				Math.hypot(
					squad.x - x / METERS_PER_TILE,
					squad.y - z / METERS_PER_TILE,
				) < BADGE_NEAR,
		);
		return isUnder ? BADGE_HEIGHT : 0;
	};

	/** Sign with the time that is left, never the colour alone. */
	const clock = (
		input: WallInput,
		sprite: "clockFire" | "clockBees",
		x: number,
		y: number,
		z: number,
		ticks: number,
		raised = 0,
	): void => {
		const pixel = pixelAt(input, x, y, z);
		const up = above(x, z) + raised;
		plate(input, sprite, x, y, z, pixel, 0, 27 + up, 96, 54, WHITE);
		for (const [i, digit] of clockOf(ticks).entries()) {
			const name = (digit === ":" ? "colon" : `digit${digit}`) as SpriteName;
			const aside = [2, 9.5, 17, 28][i] as number;
			plate(input, name, x, y, z, pixel, aside - 1, 31 + up, 15, 24, WHITE);
		}
	};

	const sign = (
		input: WallInput,
		sprite: SpriteName,
		x: number,
		y: number,
		z: number,
	): void => {
		const pixel = pixelAt(input, x, y, z);
		plate(input, sprite, x, y, z, pixel, 0, 26 + above(x, z), 54, 54, WHITE);
	};

	/** White frame on the ground around a device, turned with it. */
	const outline = (
		{ eye, sprites }: WallInput,
		{ x, y, yaw, state }: Device,
		sprite: SpriteName,
	): void => {
		const [wide, long] =
			state.kind === "sling"
				? [0.75, 0.98]
				: state.kind === "ladder"
					? [0.3, state.isStanding ? 0.3 : 0.9]
					: [0.55, 0.8];
		const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
		const corner = (a: number, b: number) => ({
			x: x + cos * a * wide + sin * b * long,
			y: y - sin * a * wide + cos * b * long,
		});
		const corners = [
			corner(-1, -1),
			corner(1, -1),
			corner(1, 1),
			corner(-1, 1),
		];
		const width = Math.max(0.1, eye.distance * 0.0026);
		for (const [i, from] of corners.entries()) {
			const to = corners[(i + 1) % 4] as Tile;
			stroke(sprites.ground, sprite, from, to, width, WHITE, 1);
		}
	};

	const circle = (
		{ eye, sprites }: WallInput,
		middle: Tile,
		tiles: number,
	): void => {
		const width = Math.max(0.12, eye.distance * 0.0026);
		const ring = reachRing(middle, tiles);
		for (const [i, to] of ring.entries()) {
			const from = ring[i - 1];
			if (from) stroke(sprites.ground, "line", from, to, width, WHITE, 1);
		}
	};

	const drawPlan = (input: WallInput, plan: SiegePreview): void => {
		const { x, y, kind, isAllowed, from, reachTiles } = plan;
		const layer = input.sprites.ground;
		const middle = { x: x + 0.5, y: y + 0.5 };
		const tile = isAllowed ? "planned" : "refused";
		const isThrown = kind === "pitch" || kind === "bees";
		const [wx, wz] = [middle.x * METERS_PER_TILE, middle.y * METERS_PER_TILE];
		const base = ground.heightAt(middle.x, middle.y);
		let top = 2.4;
		if (from && reachTiles) circle(input, from, reachTiles);
		if (kind === "bees") {
			lay(layer, tile, middle.x, middle.y, 1, 1, 0, WHITE, 1);
			circle(input, middle, (rules?.bees.reachMeters ?? 6) / METERS_PER_TILE);
		} else if (kind === "pitch") {
			for (const [dx, dy] of CROSS) {
				lay(layer, tile, middle.x + dx, middle.y + dy, 0.98, 0.98, 0, WHITE, 1);
			}
		}
		if (!isThrown) {
			const wall = nearestWall(
				{ ...middle, owner: 0, goal: null } as GearState,
				16,
			);
			const at = wall ? { x: wall.x + 0.5, y: wall.y + 0.5 } : homes[1];
			const yaw = at ? Math.atan2(at.x - middle.x, at.y - middle.y) : 0;
			// Gear reaches a little beyond its tile.
			lay(layer, tile, middle.x, middle.y, 1.25, 1.65, -yaw, WHITE, 1);
			const breath = input.isStill
				? 1
				: 0.94 + 0.06 * Math.sin(input.seconds * 2.4);
			const tint = (isAllowed ? WOAD : MADDER).map(
				(c) => c * breath,
			) as unknown as Tone;
			const frame =
				kind === "ladder"
					? inside(
							frameAt(wx, base + 0.35, wz, yaw, Math.PI / 2),
							0,
							-JOINTS.ladder / 2,
							0,
						)
					: frameAt(wx, base, wz, yaw);
			drawGear(kind, frame, input, "ghost", tint, 1, { arm: 0.2 });
			top = kind === "ladder" ? 1.5 : TOP[kind] + 0.6;
		}
		const verdict = isAllowed ? "signFree" : "signBlocked";
		sign(input, verdict, wx, base + top, wz);
	};

	const drawDevice = (
		input: WallInput,
		device: Device,
		share: number,
		seconds: number,
	): void => {
		const { state } = device;
		const { kind, workLeft, isStanding } = state;
		const frame = settle(device, share, seconds);
		const [x, y, z] = frame.at;
		if (!sphereInView(input.eye, x, y + 3, z, REACH + 6)) return;
		if (shadowOf(input.settings.fineDetail, input.eye.distance) === "blot") {
			const [wide, long] = kind === "ladder" ? [0.8, 1.6] : [1.8, 2.3];
			lay(
				input.sprites.ground,
				"soft",
				device.x - 0.25,
				device.y + 0.1,
				wide,
				long,
				-device.yaw,
				[0.05, 0.06, 0.05],
				0.55,
			);
		}
		const cloth = PLAIN;
		const work = mix(device.before.work, state.work, share);
		const isManned = state.crew >= (rules?.crewMin ?? 4);
		if (workLeft > 0) {
			const whole = rules?.gear[kind].work ?? workLeft;
			const done = 1 - workLeft / whole;
			const height = FOOTING + TOP[kind] * done;
			const at =
				kind === "ladder"
					? inside(
							tilted(inside(frame, 0, 0.35, 0), Math.PI / 2),
							0,
							-JOINTS.ladder / 2,
							0,
						)
					: frame;
			// A ladder lies on trestles and grows rung by rung.
			if (kind === "ladder") {
				show("ladder", at, input, "rising", cloth, JOINTS.ladder * done + 0.4);
			} else drawGear(kind, at, input, "rising", cloth, height);
			if (done < 0.85) {
				show("timber", inside(frame, -3.1, 0, 0.4), input);
			}
		} else if (kind === "ladder") {
			const isAtWall = isStanding || state.work > 0;
			if (isAtWall) {
				const [dx, dy] = TO_WALL[state.side];
				const yaw = isStanding ? Math.atan2(dx, dy) : device.yaw;
				if (isStanding) device.yaw = yaw;
				const tilt = ladderTilt({
					raised: isStanding ? 1 : work / (rules?.raiseTicks ?? 30),
					pushed: clamp(state.push / Math.max(1, state.pushLimit), 0, 1),
				});
				const ahead = isStanding
					? 0.75
					: (0.75 * work) / (rules?.raiseTicks ?? 30);
				const [px, pz] = [x + Math.sin(yaw) * ahead, z + Math.cos(yaw) * ahead];
				show("ladder", frameAt(px, y, pz, yaw, tilt), input);
			} else {
				const up = isManned && state.squad !== null ? CARRIED : 0.12;
				const lying = tilted(inside(frame, 0, up, 0), Math.PI / 2);
				show("ladder", inside(lying, 0, -JOINTS.ladder / 2, 0), input);
			}
		} else {
			const every = rules?.ram.work ?? 240;
			const isLaid = kind === "sling" && work >= SLING.laidFrom && work <= 200;
			drawGear(kind, frame, input, "done", cloth, 1, {
				swing: kind === "ram" && work > 0 ? ramSwing(work / every) : 0,
				arm: slingArm(work, device.hasThrown),
				isLaid,
				rolled: device.rolled,
			});
			if (kind === "shelter" && device.isStuck) {
				show("shelterArrows", frame, input);
			}
		}
		if (state.burnTicks > 0) {
			for (const [i, [a, b]] of [
				[0, 0.9],
				[-0.7, -1],
				[0.7, -0.2],
			].entries()) {
				const at = inside(frame, a as number, 0.7 + i * 0.3, b as number).at;
				flames(input, ...at, 1.8, 2.4, state.id + i * 2.3, 1, i === 0);
			}
		}
	};

	const drawSigns = (input: WallInput, device: Device): void => {
		const { state } = device;
		const { kind, isStanding, burnTicks } = state;
		const [x, z] = [device.x * METERS_PER_TILE, device.y * METERS_PER_TILE];
		const base = ground.heightAt(device.x, device.y);
		if (!sphereInView(input.eye, x, base + 4, z, 3)) return;
		const isChosen =
			state.id === view.selected ||
			(state.squad !== null && view.squads.includes(state.squad));
		if (isChosen) outline(input, device, "line");
		else if (state.id === view.hovered) outline(input, device, "dash");
		if (isChosen && kind === "sling" && state.workLeft === 0 && rules) {
			// Inside of this line it hits nothing.
			circle(input, device, rules.slingNearMeters / METERS_PER_TILE);
		}
		const top = base + (isStanding ? 7 : TOP[kind] + 0.8);
		if (burnTicks > 0) clock(input, "clockFire", x, top, z, burnTicks);
		else if (isStanding && state.push > 0) {
			sign(input, "signPush", x, top, z);
		} else if (
			effects.some(
				(effect) =>
					effect.kind === "drop" &&
					Math.hypot(effect.x - device.x, effect.y - device.y) < 0.8,
			)
		) {
			sign(input, "signStones", x, top, z);
		} else if (kind === "shelter" && isChosen && state.workLeft === 0) {
			sign(input, "signRoof", x, top, z);
		}
	};

	/** Stones from the wall fall on the same tick everywhere. */
	const dropStones = (now: number, next: Snapshot): void => {
		if (!siege || siege.stoneSquads.size === 0) return;
		for (const squad of next.squads) {
			if (!siege.stoneSquads.has(squad.id)) continue;
			if (crown.ofSquad(squad.id) < 2) continue;
			const isNear = ({ x, y }: Tile) =>
				Math.hypot(x - squad.x, y - squad.y) < 2.6;
			const goal =
				siege.gear.find(
					(gear) =>
						gear.owner !== squad.owner &&
						gear.kind !== "ladder" &&
						isNear(gear),
				) ??
				next.squads.find(
					(other) => other.owner !== squad.owner && isNear(other),
				);
			if (!goal) continue;
			const from = { x: squad.x, y: squad.y };
			effects.push({
				kind: "drop",
				x: goal.x,
				y: goal.y,
				from,
				up: 6,
				at: now,
			});
		}
	};

	const stick = ({ projectiles, projectileCount }: Snapshot): void => {
		const roofs = [...devices.values()].filter(
			({ state, isStuck }) =>
				state.kind === "shelter" && state.workLeft === 0 && !isStuck,
		);
		if (roofs.length === 0) return;
		for (let i = 0; i < projectileCount; i++) {
			const at = i * PROJECTILE.stride;
			const x = (projectiles[at + PROJECTILE.toX] as number) / UNITS_PER_TILE;
			const y = (projectiles[at + PROJECTILE.toY] as number) / UNITS_PER_TILE;
			for (const roof of roofs) {
				if (Math.hypot(x - roof.x, y - roof.y) < 0.8) roof.isStuck = true;
			}
		}
	};

	const view: SiegeView = {
		preview: null,
		squads: [],
		selected: null,
		hovered: null,
		setWalls(next) {
			pieces = next.pieces;
			pieceAt.clear();
			for (const piece of pieces) pieceAt.set(keyOf(piece.x, piece.y), piece);
		},
		setSiege(next, now) {
			if (siege) {
				const passed = Math.min(400, Math.max(25, now - receivedAt));
				interval += (passed - interval) * 0.25;
			}
			compare(next, now);
			siege = next;
			adopt(next, now);
			receivedAt = now;
			siegeTick = tick;
		},
		watch(next, now) {
			const isDropTick =
				Math.floor(next.tick / DROP_TICKS) > Math.floor(tick / DROP_TICKS);
			snapshot = next;
			tick = next.tick;
			if (isDropTick) dropStones(now, next);
			stick(next);
		},
		places() {
			const { preview } = view;
			const plan = preview ? [{ x: preview.x + 0.5, y: preview.y + 0.5 }] : [];
			return [...plan, ...[...devices.values()].map(({ x, y }) => ({ x, y }))];
		},
		update(input, figures) {
			const { now, seconds } = input;
			if (view.preview) lastPlan = view.preview;
			for (const batch of batches.values()) batch.list.begin();
			const passed = Math.min(0.2, Math.max(0, seconds - drawnAt));
			drawnAt = seconds;
			const share = clamp((now - receivedAt) / interval, 0, 1);
			for (const device of devices.values()) {
				drawDevice(input, device, share, passed);
				drawSigns(input, device);
			}
			callCrews(figures);
			const time = Math.max(siegeTick, figures.tick);
			for (const stone of siege?.stones ?? []) {
				const { from, to } = stone;
				const start = ground.heightAt(from.x, from.y) + 9.5;
				const {
					x,
					y,
					up,
					share: flown,
				} = stoneAt(
					{ ...stone, to: struck(from, to) },
					time,
					start,
					heightOfGoal(to),
				);
				// The arm still swings.
				if (time - stone.startTick < SLING.throwTicks - 1) continue;
				const [wx, wz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
				if (sphereInView(input.eye, wx, up, wz, 2)) {
					show("boulder", frameAt(wx, up, wz, flown * 5, flown * 9), input);
				}
			}
			for (const fire of siege?.fires ?? []) {
				drawFire(input, fire);
				if (fire.ticksLeft <= 0) continue;
				const [x, y] = [fire.x + 0.5, fire.y + 0.5];
				const burns = [...devices.values()].some(
					(device) =>
						device.state.burnTicks > 0 &&
						Math.hypot(device.x - x, device.y - y) < 1.6,
				);
				if (burns) continue;
				const [wx, wz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
				const up = ground.heightAt(x, y) + 4.2;
				if (sphereInView(input.eye, wx, up, wz, 3)) {
					clock(input, "clockFire", wx, up, wz, fire.ticksLeft);
				}
			}
			for (const [id] of siege?.burningPieces ?? []) {
				const piece = pieces.find((each) => each.id === id);
				if (!piece) continue;
				const [x, y] = [piece.x + 0.5, piece.y + 0.5];
				const [wx, wz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
				const base = ground.heightAt(x, y);
				if (!sphereInView(input.eye, wx, base + 3, wz, 7)) continue;
				for (const side of [-1, 1]) {
					const at = [wx + side * 0.9, base + 1.2, wz + side * 0.4] as const;
					flames(input, ...at, 2.2, 2.8, id + side, 1, side > 0);
				}
			}
			for (const swarm of siege?.swarms ?? []) {
				drawBees(input, swarm);
				if (swarm.ticksLeft <= 0) continue;
				const { x, y } = swarm;
				const up = (crown.topAt(x, y) ?? ground.heightAt(x, y)) + 4;
				const [wx, wz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
				if (sphereInView(input.eye, wx, up, wz, 3)) {
					const isOverFire = (siege?.fires ?? []).some(
						(fire) =>
							fire.ticksLeft > 0 &&
							Math.hypot(fire.x + 0.5 - x, fire.y + 0.5 - y) < BADGE_NEAR,
					);
					const raised = isOverFire ? CLOCK_HEIGHT : 0;
					clock(input, "clockBees", wx, up, wz, swarm.ticksLeft, raised);
				}
			}
			effects = effects.filter(({ at, kind }) => now - at < LASTS[kind]);
			for (const effect of effects) drawEffect(input, effect);
			drawWater(input, figures);
			if (view.preview) drawPlan(input, view.preview);
			for (const batch of batches.values()) batch.upload();
		},
	};
	return view;
}
