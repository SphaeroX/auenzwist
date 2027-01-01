/** What lies under the pointer. */

import {
	type GearState,
	HUMAN,
	METERS_PER_TILE,
	rulesOf,
	type Siege,
	type Snapshot,
	type StandingBuilding,
	type StandingKind,
	type WallPiece,
	type Walls,
} from "../sim/protocol";
import type { CameraRig, HeightSource } from "./camera-rig";
import { castleSolids, type Solid } from "./castle-model";
import type { Crown } from "./crown";
import type { FigureTracker } from "./figure-tracker";
import { placeSigns, SIGN, SIGN_GAP, SIGN_LIFT } from "./labels";
import type { Pick } from "./view";

export interface PickWorld {
	rig: CameraRig;
	figures: FigureTracker;
	snapshot: Snapshot;
	ground: HeightSource;
	/** Edge length in tiles and height in metres. */
	shapeOf(kind: StandingKind): { size: number; height: number };
	/** Without them nobody stands on a wall. */
	crown?: Crown;
	walls?: Walls | null;
	siege?: Siege | null;
}

/** Radius around a figure in CSS pixels: a target of 44 pixels for a whole man. */
const REACH = 22;
const CHEST = 0.9;

/** Distance along the ray to an upright box, or `null`. */
function hitBox(
	origin: ArrayLike<number>,
	ray: ArrayLike<number>,
	low: readonly number[],
	high: readonly number[],
): number | null {
	let enter = 0;
	let leave = Number.POSITIVE_INFINITY;
	for (let axis = 0; axis < 3; axis++) {
		const from = origin[axis] as number;
		const step = ray[axis] as number;
		const a = ((low[axis] as number) - from) / step;
		const b = ((high[axis] as number) - from) / step;
		if (step === 0) {
			if (from < (low[axis] as number) || from > (high[axis] as number)) {
				return null;
			}
			continue;
		}
		enter = Math.max(enter, Math.min(a, b));
		leave = Math.min(leave, Math.max(a, b));
	}
	return enter <= leave ? enter : null;
}

/** Squad whose sign lies at a point of the screen, or -1. Walls never cover signs. */
function signAt(
	{ rig, snapshot, ground, crown }: PickWorld,
	screenX: number,
	screenY: number,
	passes: (squad: number) => boolean,
): number {
	const signs: { id: number; x: number; y: number }[] = [];
	for (const { id, x, y } of snapshot.squads) {
		const lift = (crown?.ofSquad(id) ?? 0) + SIGN_LIFT;
		const at = rig.toScreen(x, y, ground.heightAt(x, y) + lift);
		// Labels count upwards.
		if (at) signs.push({ id, x: at.x, y: -at.y });
	}
	const places = placeSigns(signs);
	// Later signs are drawn over earlier ones.
	for (let i = signs.length - 1; i >= 0; i--) {
		const { id } = signs[i] as { id: number };
		if (passes(id)) continue;
		const { x, y } = places[i] as { x: number; y: number };
		const above = -screenY - y;
		if (
			Math.abs(screenX - x) <= SIGN.width / 2 &&
			above >= 0 &&
			above <= SIGN_GAP + SIGN.height
		) {
			return id;
		}
	}
	return -1;
}

/** Distance along the ray to a building, or `null`. */
function hitBuilding(
	{ rig, ground, shapeOf }: PickWorld,
	{ kind, x, y, rotation }: StandingBuilding,
	ray: ArrayLike<number>,
): number | null {
	const { size, height } = shapeOf(kind);
	const half = (size * METERS_PER_TILE) / 2;
	const base = ground.heightAt(x + size / 2, y + size / 2);
	const solids: readonly Solid[] = (kind === "castle" &&
		castleSolids(size)) || [
		{ x0: -half, x1: half, z0: -half, z1: half, top: height * 0.8 },
	];
	// Into the frame of the model.
	const sin = Math.sin((rotation * Math.PI) / 2);
	const cos = Math.cos((rotation * Math.PI) / 2);
	const turned = (dx: number, dy: number, dz: number) => [
		cos * dx - sin * dz,
		dy,
		sin * dx + cos * dz,
	];
	const { position } = rig.eye;
	const from = turned(
		(position[0] as number) - x * METERS_PER_TILE - half,
		(position[1] as number) - base,
		(position[2] as number) - y * METERS_PER_TILE - half,
	);
	const along = turned(ray[0] as number, ray[1] as number, ray[2] as number);
	let nearest: number | null = null;
	for (const { x0, x1, z0, z1, top } of solids) {
		const distance = hitBox(from, along, [x0, -1, z0], [x1, top, z1]);
		if (distance !== null && (nearest === null || distance < nearest)) {
			nearest = distance;
		}
	}
	return nearest;
}

/** Parapets stand higher than the walk. */
const PARAPET = 1.4;
/** Building sites are easy to hit as well. */
const SITE = 1;
/** Half the thickness of a wall, in metres. Its tiles are free to walk on beside it. */
const THICK = 1.6;

/** Distance along the ray to a piece of a wall, or `null`. */
function hitWall(
	{ rig, ground, walls }: PickWorld,
	piece: WallPiece,
	ray: ArrayLike<number>,
): number | null {
	if (!walls) return null;
	const { x, y, isUp } = piece;
	const half = METERS_PER_TILE / 2;
	const middle = [(x + 0.5) * METERS_PER_TILE, (y + 0.5) * METERS_PER_TILE];
	const [mx, mz] = middle as [number, number];
	const { position } = rig.eye;
	// Far away from the ray: most of several hundred pieces.
	const [px, pz] = [position[0] as number, position[2] as number];
	const [rx, rz] = [ray[0] as number, ray[2] as number];
	const flat = Math.hypot(rx, rz);
	if (flat > 0.01 && Math.abs((mx - px) * rz - (mz - pz) * rx) / flat > 4) {
		return null;
	}
	const has = (dx: number, dy: number) =>
		walls.pieces.some((other) => other.x === x + dx && other.y === y + dy);
	const isAlongX = has(1, 0) || has(-1, 0);
	const isAlongY = has(0, 1) || has(0, -1);
	const [hx, hz] = [
		isAlongY && !isAlongX ? THICK : half,
		isAlongX && !isAlongY ? THICK : half,
	];
	const base = ground.heightAt(x + 0.5, y + 0.5);
	const top = isUp ? rulesOf(walls, piece).heightMeters + PARAPET : SITE;
	return hitBox(
		position,
		ray,
		[mx - hx, base - 1, mz - hz],
		[mx + hx, base + top, mz + hz],
	);
}

/** Half the width of a device in metres, and its height. Ladders are hard to hit exactly. */
const GEAR_BOX: Record<GearState["kind"], readonly [number, number]> = {
	ladder: [1.1, 2],
	ram: [1.9, 3.4],
	sling: [2, 4.2],
	shelter: [2, 3.2],
};
/** A ladder at a wall reaches as high as the wall. */
const LADDER_TOP = 6;

function hitGear(
	{ rig, ground }: PickWorld,
	{ x, y, kind, isStanding }: GearState,
	ray: ArrayLike<number>,
): number | null {
	const [half, height] = GEAR_BOX[kind];
	const [mx, mz] = [x * METERS_PER_TILE, y * METERS_PER_TILE];
	const base = ground.heightAt(x, y);
	return hitBox(
		rig.eye.position,
		ray,
		[mx - half, base - 0.5, mz - half],
		[mx + half, base + (isStanding ? LADDER_TOP : height), mz + half],
	);
}

export function pickAt(
	world: PickWorld,
	screenX: number,
	screenY: number,
	passOwn = false,
): Pick | null {
	const { rig, figures, snapshot, ground, crown, walls } = world;
	const point = rig.groundAt(screenX, screenY);
	const at = point ?? { x: 0, y: 0 };

	const own = new Set(
		snapshot.squads.filter((s) => s.owner === HUMAN).map((s) => s.id),
	);
	const passes = (id: number) => passOwn && own.has(id);
	const signed = signAt(world, screenX, screenY, passes);
	if (signed >= 0) return { type: "squad", id: signed, ...at };

	let squad = -1;
	let closest = REACH * REACH;
	for (let slot = 0; slot < figures.slots; slot++) {
		if (!figures.alive[slot] || (figures.squad[slot] as number) < 0) continue;
		if (passes(figures.squad[slot] as number)) continue;
		const x = figures.x[slot] as number;
		const y = figures.y[slot] as number;
		const height = ground.heightAt(x, y) + (crown?.lift[slot] ?? 0) + CHEST;
		const screen = rig.toScreen(
			x + (crown?.shiftX[slot] ?? 0),
			y + (crown?.shiftY[slot] ?? 0),
			height,
		);
		if (!screen) continue;
		const distance = (screen.x - screenX) ** 2 + (screen.y - screenY) ** 2;
		if (distance < closest) {
			closest = distance;
			squad = figures.squad[slot] as number;
		}
	}
	if (squad >= 0) return { type: "squad", id: squad, ...at };

	const ray = rig.rayThrough(screenX, screenY);
	let nearest = Number.POSITIVE_INFINITY;
	let building = -1;
	for (const state of snapshot.buildings) {
		const distance = hitBuilding(world, state, ray);
		if (distance !== null && distance < nearest) {
			nearest = distance;
			building = state.id;
		}
	}
	let wall = -1;
	for (const piece of walls?.pieces ?? []) {
		const distance = hitWall(world, piece, ray);
		if (distance !== null && distance < nearest) {
			nearest = distance;
			wall = piece.id;
		}
	}
	let gear = -1;
	for (const each of world.siege?.gear ?? []) {
		const distance = hitGear(world, each, ray);
		if (distance !== null && distance < nearest) {
			nearest = distance;
			gear = each.id;
		}
	}
	if (gear >= 0) return { type: "gear", id: gear, ...at };
	if (wall >= 0) return { type: "wall", id: wall, ...at };
	if (building >= 0) return { type: "building", id: building, ...at };
	return point && { type: "ground", ...point };
}

export function pickSquadsIn(
	{
		rig,
		snapshot,
		ground,
		crown,
	}: Omit<PickWorld, "figures" | "shapeOf" | "walls">,
	x0: number,
	y0: number,
	x1: number,
	y1: number,
): number[] {
	return snapshot.squads
		.filter(({ id, owner, x, y }) => {
			if (owner !== HUMAN) return false;
			const lift = (crown?.ofSquad(id) ?? 0) + CHEST;
			const screen = rig.toScreen(x, y, ground.heightAt(x, y) + lift);
			return (
				screen !== null &&
				screen.x >= Math.min(x0, x1) &&
				screen.x <= Math.max(x0, x1) &&
				screen.y >= Math.min(y0, y1) &&
				screen.y <= Math.max(y0, y1)
			);
		})
		.map(({ id }) => id);
}
