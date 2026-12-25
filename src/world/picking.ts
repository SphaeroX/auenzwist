/** What lies under the pointer. */

import {
	type BuildingKind,
	type BuildingState,
	HUMAN,
	METERS_PER_TILE,
	type Snapshot,
} from "../sim/protocol";
import type { CameraRig, HeightSource } from "./camera-rig";
import { castleSolids, type Solid } from "./castle-model";
import type { FigureTracker } from "./figure-tracker";
import { placeSigns, SIGN, SIGN_GAP, SIGN_LIFT } from "./labels";
import type { Pick } from "./view";

export interface PickWorld {
	rig: CameraRig;
	figures: FigureTracker;
	snapshot: Snapshot;
	ground: HeightSource;
	/** Edge length in tiles and height in metres. */
	shapeOf(kind: BuildingKind): { size: number; height: number };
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
	{ rig, snapshot, ground }: PickWorld,
	screenX: number,
	screenY: number,
	passes: (squad: number) => boolean,
): number {
	const signs: { id: number; x: number; y: number }[] = [];
	for (const { id, x, y } of snapshot.squads) {
		const at = rig.toScreen(x, y, ground.heightAt(x, y) + SIGN_LIFT);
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
	{ kind, x, y, rotation }: BuildingState,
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

export function pickAt(
	world: PickWorld,
	screenX: number,
	screenY: number,
	passOwn = false,
): Pick | null {
	const { rig, figures, snapshot, ground } = world;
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
		const screen = rig.toScreen(x, y, ground.heightAt(x, y) + CHEST);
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
	if (building >= 0) return { type: "building", id: building, ...at };
	return point && { type: "ground", ...point };
}

export function pickSquadsIn(
	{ rig, snapshot, ground }: Omit<PickWorld, "figures" | "shapeOf">,
	x0: number,
	y0: number,
	x1: number,
	y1: number,
): number[] {
	return snapshot.squads
		.filter(({ owner, x, y }) => {
			if (owner !== HUMAN) return false;
			const screen = rig.toScreen(x, y, ground.heightAt(x, y) + CHEST);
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
