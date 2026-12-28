/** How gear moves and where its crew stands. Everything follows the ticks of the simulation. */

import {
	ACTIVITIES,
	type GearKind,
	METERS_PER_TILE,
	type Siege,
	TICKS_PER_SECOND,
	type WallSide,
} from "../sim/protocol";
import { clamp, mix, smoothstep } from "./noise";

/** Metres from the middle of the ram to where its log hangs back and hits. */
const SWING = { back: -0.95, hit: 0.75 } as const;

/** Place of the log for a share of the stroke: slowly back, then forward with all weight. */
export function ramSwing(share: number): number {
	const { back, hit } = SWING;
	if (share < 0.18) return mix(hit, -0.2, smoothstep(0, 0.18, share));
	if (share < 0.82) return mix(-0.2, back, smoothstep(0.18, 0.78, share));
	return mix(back, hit, ((share - 0.82) / 0.18) ** 2);
}

/** Radians of the arm from upright towards the back. */
export const SLING = {
	loaded: 2.06,
	released: -0.22,
	/** Ticks of the throw, and from when until when the crew winds the arm down. */
	throwTicks: 5,
	windFrom: 35,
	windTo: 165,
	/** From then on the stone lies ready. */
	laidFrom: 172,
} as const;

export function slingArm(work: number, hasThrown: boolean): number {
	const { loaded, released, throwTicks, windFrom, windTo } = SLING;
	if (hasThrown && work < throwTicks) {
		return mix(loaded, released, (work / throwTicks) ** 1.7);
	}
	if (work < windFrom) {
		const age = (work - throwTicks) / TICKS_PER_SECOND;
		const sway = hasThrown ? 0.3 * Math.sin(age * 5) * Math.exp(-age * 1.3) : 0;
		return released + sway;
	}
	return mix(released, loaded, smoothstep(windFrom, windTo, work));
}

type FlyingStone = Siege["stones"][number];

/** Where a stone is at a tick, in tiles and metres above the water. */
export function stoneAt(
	{ from, to, startTick, landTick }: FlyingStone,
	tick: number,
	startHeight: number,
	endHeight: number,
): { x: number; y: number; up: number; share: number } {
	const ticks = Math.max(1, landTick - startTick);
	const share = clamp((tick - startTick) / ticks, 0, 1);
	const arc = (9.81 * (ticks / TICKS_PER_SECOND) ** 2) / 8;
	return {
		x: mix(from.x, to.x, share),
		y: mix(from.y, to.y, share),
		up: mix(startHeight, endHeight, share) + 4 * arc * share * (1 - share),
		share,
	};
}

/** The place on a wall that a stone from `from` meets: `meters` before its middle. */
export function faceOf(
	wall: { x: number; y: number },
	from: { x: number; y: number },
	meters: number,
): { x: number; y: number } {
	const [dx, dy] = [from.x - wall.x, from.y - wall.y];
	const away = Math.hypot(dx, dy);
	const share = away > 0 ? meters / METERS_PER_TILE / away : 0;
	return { x: wall.x + dx * share, y: wall.y + dy * share };
}

/** Radians by which a ladder leans to the wall. Below 0 it hangs away from it. */
export function ladderTilt({
	raised,
	pushed,
}: {
	raised: number;
	pushed: number;
}): number {
	const leaning = 0.32;
	const up = smoothstep(0, 1, raised);
	return mix(-Math.PI / 2, leaning, up) - 0.42 * pushed ** 2;
}

/** Signs of a clock with minutes and seconds, each begun second counts. */
export function clockOf(ticks: number): string[] {
	const seconds = Math.ceil(Math.max(0, ticks) / TICKS_PER_SECOND);
	const rest = String(seconds % 60).padStart(2, "0");
	return [...`${Math.floor(seconds / 60)}:${rest}`];
}

/** What a crew does: builds, waits, carries or fights with the gear. */
export type CrewWork = "site" | "rest" | "move" | "work";

export interface Grip {
	/** Metres beside and before the middle of the gear. */
	x: number;
	z: number;
	/** Radians from the front of the gear. */
	yaw: number;
	activity: number;
}

/** A place in the world where a man is shown, in tiles. */
export interface Station {
	x: number;
	y: number;
	yaw: number;
	activity: number;
}

const [STAND, WALK, WORK] = ["stand", "walk", "work"].map((name) =>
	ACTIVITIES.indexOf(name as (typeof ACTIVITIES)[number]),
) as [number, number, number];

const both = (rows: readonly number[], x: number, yaw = 0) =>
	rows.flatMap((z) => [-1, 1].map((side) => ({ x: side * x, z, yaw })));

const PLACES: Record<
	GearKind,
	readonly { x: number; z: number; yaw: number }[]
> = {
	ram: both([-1.9, -0.65, 0.6, 1.7], 0.72),
	shelter: both([-1.5, -0.5, 0.5, 1.5], 0.52),
	ladder: both([-2.3, -0.8, 0.8, 2.3], 0.42),
	// At the windlass, at the stones and beside the trough.
	sling: [
		{ x: -1.5, z: -3.1, yaw: 0.5 },
		{ x: 1.5, z: -3.1, yaw: -0.5 },
		{ x: -0.5, z: -3.6, yaw: 0 },
		{ x: 0.5, z: -3.6, yaw: 0 },
		{ x: 2.7, z: -1.6, yaw: -1.57 },
		{ x: -1.6, z: -1.3, yaw: 1.57 },
		{ x: -2.4, z: 1, yaw: 0.2 },
		{ x: 2.4, z: 1.1, yaw: -0.2 },
	],
};
const SITE = [
	...both([-1.8, -0.6, 0.6, 1.8], 1.75, 0).map((place) => ({
		...place,
		yaw: -Math.sign(place.x) * (Math.PI / 2),
	})),
];

/** Every man of the crew gets the grip that is his in the order of the ids. */
export function stationsOf(
	kind: GearKind,
	work: CrewWork,
	men: readonly { id: number }[],
): Map<number, Grip> {
	const places = work === "site" ? SITE : PLACES[kind];
	const ids = men.map(({ id }) => id).sort((a, b) => a - b);
	const activity = work === "move" ? WALK : work === "rest" ? STAND : WORK;
	const grips = new Map<number, Grip>();
	for (const [i, place] of places.entries()) {
		const id = ids[i];
		if (id !== undefined) grips.set(id, { ...place, activity });
	}
	return grips;
}

/** From the foot of a ladder to the wall, in tiles. */
export const TO_WALL: Record<WallSide, readonly [number, number]> = {
	south: [0, -1],
	east: [-1, 0],
	north: [0, 1],
	west: [1, 0],
};

/** Where a ladder will stand that is carried to a piece of wall, in tiles. */
export function footOf(
	piece: { x: number; y: number },
	from: { x: number; y: number },
): { x: number; y: number; side: WallSide } {
	const feet = Object.entries(TO_WALL).map(([side, [dx, dy]]) => ({
		x: piece.x + 0.5 - dx,
		y: piece.y + 0.5 - dy,
		side: side as WallSide,
	}));
	const far = (at: { x: number; y: number }) =>
		Math.hypot(at.x - from.x, at.y - from.y);
	return feet.reduce((best, foot) => (far(foot) < far(best) ? foot : best));
}

/** From here on, in metres to the camera, a dark spot is enough on simple graphics. */
const SPOT_FROM = 110;

/**
 * The shadow map costs one drawing more for each part of the gear. From afar that made every
 * second image late on the Intel UHD, and there the shadow is only a few pixels wide.
 */
export function shadowOf(
	fineDetail: boolean,
	distance: number,
): "cast" | "blot" {
	return fineDetail || distance < SPOT_FROM ? "cast" : "blot";
}
