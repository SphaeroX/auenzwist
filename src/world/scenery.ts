/**
 * Boats, a ship mill and carts that bring life into the land. Decoration only: the
 * simulation does not know them, they cannot be chosen and stand in nobody's way.
 * Where somebody builds or fights they disappear.
 */

import {
	FIGURE,
	type Snapshot,
	type StandingBuilding,
	UNITS_PER_TILE,
} from "../sim/protocol";
import type { Ground } from "./ground";
import { mix, smoothstep } from "./noise";
import type { River } from "./river";
import type { Way, WayPoint } from "./ways";
import type { SizeOf } from "./wear";

/** Something that floats. Tiles; the bow points to (sin, cos). */
export interface Vessel {
	x: number;
	y: number;
	sin: number;
	cos: number;
	halfLength: number;
	halfWidth: number;
}

/** Closed way without corners. */
export interface Loop {
	/** Tiles. */
	length: number;
	at(distance: number): WayPoint;
}

export interface Boats {
	mill: Vessel | null;
	barge: Vessel | null;
	/** Empty rowing boats, moored. */
	rowboats: readonly Vessel[];
	/** Course of a fisherman in his boat. */
	course: Loop | null;
}

/** Half lengths and half widths in tiles, somewhat larger than the models. */
const MILL = [1.3, 1.02] as const;
const BARGE = [1.65, 0.48] as const;
const ROWBOAT = [0.6, 0.24] as const;
/** The river bed lies at least this deep under every keel, in metres. */
const DRAUGHT = 0.42;
/** Tiles between a vessel and the next bridge or ford. */
const CROSSING_CLEAR = 3.5;
/** Tiles between vessels. */
const APART = 5;
/** Tiles between the two lanes of the fisherman and the middle of the river. */
const ROW_LANE = 0.6;
/** Tiles between a vessel and the nearest building. */
const BUILDING_GAP = 1;

/** Tiles between two points of a course that cannot follow each other. */
const LEAP = 3;

interface Water extends WayPoint {
	sin: number;
	cos: number;
	along: number;
	/** 0 amid the river and larger towards the banks. */
	offMiddle: number;
}

export function layOutBoats(ground: Ground, river: River): Boats {
	const { map } = ground;
	const crossings: WayPoint[] = [];
	for (let y = 0; y < map.height; y++) {
		for (let x = 0; x < map.width; x++) {
			const kind = ground.terrainAt(x, y);
			if (kind === "ford" || kind === "bridge") crossings.push({ x, y });
		}
	}
	const spots: Water[] = [];
	for (let y = 2; y < map.height - 2; y += 0.5) {
		for (let x = 2; x < map.width - 2; x += 0.5) {
			if (!isDeep(ground, x, y)) continue;
			// Upstream, the way moored boats lie.
			const dx = river.along(x - 1, y) - river.along(x + 1, y);
			const dy = river.along(x, y - 1) - river.along(x, y + 1);
			const steep = Math.hypot(dx, dy);
			if (steep < 0.2) continue;
			spots.push({
				x,
				y,
				sin: dx / steep,
				cos: dy / steep,
				along: river.along(x, y),
				offMiddle: river.offMiddle(x, y),
			});
		}
	}
	const taken: Vessel[] = [];
	const isFree = (
		{ x, y }: WayPoint,
		halfLength: number,
		apart: number,
	): boolean =>
		taken.every(
			(other) =>
				Math.hypot(other.x - x, other.y - y) >
				other.halfLength + halfLength + apart,
		) &&
		crossings.every(
			(tile) =>
				Math.hypot(tile.x + 0.5 - x, tile.y + 0.5 - y) >
				halfLength + CROSSING_CLEAR,
		);
	const moor = (
		[halfLength, halfWidth]: readonly [number, number],
		castle: WayPoint | undefined,
	): Vessel | null => {
		if (!castle) return null;
		let best: Vessel | null = null;
		let nearest = Number.POSITIVE_INFINITY;
		for (const spot of spots) {
			const away = Math.hypot(spot.x - castle.x - 4, spot.y - castle.y - 4);
			if (away >= nearest || !isFree(spot, halfLength, APART)) continue;
			const { x, y, sin, cos } = spot;
			const vessel = { x, y, sin, cos, halfLength, halfWidth };
			if (!floats(ground, vessel)) continue;
			nearest = away;
			best = vessel;
		}
		if (best) taken.push(best);
		return best;
	};
	const [own, other] = map.castles;
	const mill = moor(MILL, own);
	const barge = moor(BARGE, own);
	const rowboat = moor(ROWBOAT, other);
	return {
		mill,
		barge,
		rowboats: rowboat ? [rowboat] : [],
		course: rowingCourse(ground, spots, (point) => isFree(point, 0.6, 1.2)),
	};
}

function isDeep(ground: Ground, x: number, y: number): boolean {
	return ground.terrainAt(x, y) === "water" && ground.bedAt(x, y) < -DRAUGHT;
}

function floats(ground: Ground, vessel: Vessel): boolean {
	const { x, y, sin, cos, halfLength, halfWidth } = vessel;
	for (let a = -4; a <= 4; a++) {
		for (let c = -2; c <= 2; c++) {
			const along = (a / 4) * halfLength;
			const across = (c / 2) * halfWidth;
			if (
				!isDeep(
					ground,
					x + sin * along + cos * across,
					y + cos * along - sin * across,
				)
			) {
				return false;
			}
		}
	}
	return true;
}

/** Up and down the longest free part of the river. */
function rowingCourse(
	ground: Ground,
	spots: readonly Water[],
	isFree: (point: WayPoint) => boolean,
): Loop | null {
	/** The point nearest to the middle of the river, for every tile of its length. */
	const middle: (Water | undefined)[] = [];
	for (const spot of spots) {
		const at = Math.round(spot.along);
		const known = middle[at];
		if (!known || spot.offMiddle < known.offMiddle) {
			middle[at] = spot;
		}
	}
	const line = smoothLine(
		Array.from(middle, (spot, at) => {
			if (!spot) return null;
			// Where the line leaps to another arm of the water it ends.
			const before = middle[at - 1];
			const leap = before && Math.hypot(before.x - spot.x, before.y - spot.y);
			return leap && leap > LEAP ? null : { x: spot.x, y: spot.y };
		}),
	);
	const reach = ROW_LANE + 0.35;
	const isOpen = (point: WayPoint): boolean => {
		for (let i = 0; i < 8; i++) {
			const angle = (i * Math.PI) / 4;
			const x = point.x + Math.sin(angle) * reach;
			const y = point.y + Math.cos(angle) * reach;
			if (!isDeep(ground, x, y)) return false;
		}
		return isFree(point);
	};
	const run = longestRun(line, (point) => point !== null && isOpen(point));
	// One tile at each end for the turn.
	const points = run.slice(1, 25) as WayPoint[];
	return points.length < 6 ? null : loopAlong(points, ROW_LANE, ROW_LANE);
}

function smoothLine(points: readonly (WayPoint | null)[]): (WayPoint | null)[] {
	let line = points;
	for (let round = 0; round < 4; round++) {
		line = line.map((point, i) => {
			const [before, after] = [line[i - 1], line[i + 1]];
			if (!point || !before || !after) return point;
			return {
				x: (before.x + 2 * point.x + after.x) / 4,
				y: (before.y + 2 * point.y + after.y) / 4,
			};
		});
	}
	return [...line];
}

function longestRun<T>(items: readonly T[], fits: (item: T) => boolean): T[] {
	let best: [number, number] = [0, 0];
	let start = 0;
	for (let i = 0; i <= items.length; i++) {
		if (i < items.length && fits(items[i] as T)) continue;
		if (i - start > best[1] - best[0]) best = [start, i];
		start = i + 1;
	}
	return items.slice(...best);
}

/** True if a building stands so near that the vessel has to leave. */
export function isBuiltUp(
	{ x, y, sin, cos, halfLength, halfWidth }: Vessel,
	buildings: readonly StandingBuilding[],
	sizeOf: SizeOf,
): boolean {
	return buildings.some((building) =>
		[-1, -0.5, 0, 0.5, 1].some(
			(share) =>
				distanceTo(
					building,
					sizeOf(building),
					x + sin * share * halfLength,
					y + cos * share * halfLength,
				) <
				halfWidth + BUILDING_GAP,
		),
	);
}

function distanceTo(
	building: StandingBuilding,
	size: number,
	x: number,
	y: number,
): number {
	return Math.hypot(
		Math.max(building.x - x, 0, x - building.x - size),
		Math.max(building.y - y, 0, y - building.y - size),
	);
}

/** Tiles between two stored points of a loop. */
const STEP = 0.2;
/** Tiles before the end of a loop over which the lanes part for the turn. */
const TURN_LEAD = 2.5;

/**
 * Out along the points on one side and back on the other. The lanes lie `lane` tiles from
 * the middle and part to `turn` at the ends, where a half circle joins them.
 */
export function loopAlong(
	points: readonly WayPoint[],
	lane: number,
	turn: number,
): Loop {
	const line = evenly(points, STEP);
	const last = line.length - 1;
	const lead = TURN_LEAD / STEP;
	const side = (i: number, sign: number): WayPoint => {
		const here = line[i] as WayPoint;
		const [dx, dy] = direction(line, i);
		const end = Math.min(i, last - i);
		const away = sign * mix(turn, lane, smoothstep(0, lead, end));
		return { x: here.x - dy * away, y: here.y + dx * away };
	};
	const cap = (i: number, forward: number): WayPoint[] => {
		const middle = line[i] as WayPoint;
		const [dx, dy] = direction(line, i);
		const steps = Math.max(4, Math.round((Math.PI * turn) / STEP));
		return Array.from({ length: steps - 1 }, (_, k) => {
			const angle = ((k + 1) / steps) * Math.PI;
			const along = forward * Math.sin(angle) * turn;
			const across = forward * Math.cos(angle) * turn;
			return {
				x: middle.x + dx * along - dy * across,
				y: middle.y + dy * along + dx * across,
			};
		});
	};
	const out = line.map((_, i) => side(i, 1));
	const back = line.map((_, i) => side(last - i, -1));
	const round = evenly(
		[...out, ...cap(last, 1), ...back, ...cap(0, -1), out[0] as WayPoint],
		STEP,
	);
	// The first point comes again at the end.
	const count = round.length - 1;
	return {
		length: count * STEP,
		at(distance) {
			const share = (((distance / STEP) % count) + count) % count;
			const i = Math.floor(share);
			const a = round[i] as WayPoint;
			const b = round[i + 1] as WayPoint;
			return { x: mix(a.x, b.x, share - i), y: mix(a.y, b.y, share - i) };
		},
	};
}

/** Direction of a line at a point, averaged over about a tile. */
function direction(line: readonly WayPoint[], i: number): [number, number] {
	const a = line[Math.max(0, i - 3)] as WayPoint;
	const b = line[Math.min(line.length - 1, i + 3)] as WayPoint;
	const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
	return [(b.x - a.x) / length, (b.y - a.y) / length];
}

/** The same line with points `step` apart, or a little less, so that they fill it. */
function evenly(points: readonly WayPoint[], step: number): WayPoint[] {
	const lengths = [0];
	for (let i = 1; i < points.length; i++) {
		const [a, b] = [points[i - 1] as WayPoint, points[i] as WayPoint];
		lengths.push((lengths[i - 1] as number) + Math.hypot(b.x - a.x, b.y - a.y));
	}
	const whole = lengths[lengths.length - 1] as number;
	const count = Math.max(1, Math.round(whole / step));
	let i = 1;
	return Array.from({ length: count + 1 }, (_, k) => {
		const at = (k / count) * whole;
		while (i < points.length - 1 && (lengths[i] as number) < at) i++;
		const from = lengths[i - 1] as number;
		const share = (at - from) / ((lengths[i] as number) - from || 1);
		const [a, b] = [points[i - 1] as WayPoint, points[i] as WayPoint];
		return { x: mix(a.x, b.x, share), y: mix(a.y, b.y, share) };
	});
}

/** Tiles from the middle of the way: while driving and when turning. */
const CART_LANE = 0.16;
const CART_TURN = 0.62;
/** Tiles from the middle of the way to the next building. */
const CART_CLEAR = 1.5;
/** Forecourts are full of people. */
const CASTLE_CLEAR = 3;
/** Shortest and longest way of a cart, in tiles. */
const SHORTEST = 8;
const LONGEST = 34;

/**
 * Course of a cart from the castle of `owner` along the longest free part of a way, or
 * `null` if buildings leave no room.
 */
export function cartRoute(
	ground: Ground,
	ways: readonly Way[],
	buildings: readonly StandingBuilding[],
	sizeOf: SizeOf,
	owner: number,
): Loop | null {
	const castle = ground.map.castles[owner];
	if (!castle) return null;
	const isOpen = ({ x, y }: WayPoint): boolean => {
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				// Rocks, water and the crowd before a bridge.
				const kind = ground.terrainAt(x + dx, y + dy);
				if (kind !== "grass" && kind !== "forest") return false;
			}
		}
		if (ground.terrainAt(x, y) !== "grass") return false;
		return buildings.every((building) => {
			const clear = building.kind === "castle" ? CASTLE_CLEAR : CART_CLEAR;
			return distanceTo(building, sizeOf(building), x, y) > clear;
		});
	};
	let best: WayPoint[] = [];
	for (const way of ways) {
		const [first] = way;
		if (!first) continue;
		// Every way starts at the gate of its castle.
		const isOwn = ground.map.castles.every(
			(other) =>
				Math.hypot(first.x - castle.x, first.y - castle.y) <=
				Math.hypot(first.x - other.x, first.y - other.y),
		);
		if (!isOwn) continue;
		const run = longestRun(evenly(way, 0.5), isOpen);
		if (run.length > best.length) best = run;
	}
	// Room for the half circle at both ends.
	const points = best.slice(2, -2).slice(0, LONGEST * 2);
	if (points.length < SHORTEST * 2) return null;
	return loopAlong(points, CART_LANE, CART_TURN);
}

/** Tiles per second. */
const CART_SPEED = 0.22;
const CART_PULL = 0.2;
/** Tiles to the next soldier within which a cart is gone, and to people ahead. */
const SOLDIERS = 2.6;
const AHEAD = 0.9;
const ROOM = 0.7;
/** Seconds: to vanish or appear, without soldiers before it returns, also in full view. */
const FADE = 0.4;
const CALM = 4;
const CALM_IN_VIEW = 12;

/** Drives one cart along its loop. */
export class Carter {
	/** Tiles driven. */
	at = 0;
	/** 0 gone, 1 there. */
	shown = 1;
	private speed = 0;
	private calm = CALM_IN_VIEW;
	private isInDanger = false;
	private isBlocked = false;

	constructor(private loop: Loop | null) {}

	/** Puts the cart on its way, `share` of the loop from its beginning. */
	start(share: number): void {
		if (!this.loop) return;
		this.at = this.loop.length * share;
		this.shown = 1;
	}

	/** Buildings came or went. Whoever stands on a new plot leaves at once. */
	reroute(loop: Loop | null): void {
		const here = this.loop ? this.place() : null;
		this.loop = loop;
		if (!loop) {
			this.shown = 0;
			return;
		}
		let nearest = Number.POSITIVE_INFINITY;
		let at = 0;
		if (here) {
			for (let distance = 0; distance < loop.length; distance += STEP / 2) {
				const { x, y } = loop.at(distance);
				const away = Math.hypot(x - here.x, y - here.y);
				if (away >= nearest) continue;
				nearest = away;
				at = distance;
			}
		}
		this.at = at;
		if (nearest < 0.12) return;
		this.shown = 0;
		this.speed = 0;
		this.calm = 0;
	}

	/** Looks for soldiers and for people on the way. */
	watch({
		figures,
		figureCount,
	}: Pick<Snapshot, "figures" | "figureCount">): void {
		this.isInDanger = this.isBlocked = false;
		if (!this.loop) return;
		const here = this.place();
		const ahead = this.place(AHEAD);
		for (let i = 0; i < figureCount; i++) {
			const at = i * FIGURE.stride;
			const x = (figures[at + FIGURE.x] as number) / UNITS_PER_TILE;
			const y = (figures[at + FIGURE.y] as number) / UNITS_PER_TILE;
			if (Math.abs(x - here.x) > 3 || Math.abs(y - here.y) > 3) continue;
			if ((figures[at + FIGURE.troop] as number) >= 0) {
				if (Math.hypot(x - here.x, y - here.y) < SOLDIERS) {
					this.isInDanger = true;
				}
			} else if (Math.hypot(x - ahead.x, y - ahead.y) < ROOM) {
				this.isBlocked = true;
			}
		}
	}

	/**
	 * `isSeen`: the cart lies in the picture, where nothing should appear suddenly.
	 * `isStill`: it does not drive, but still makes room for soldiers.
	 */
	advance(seconds: number, isSeen: boolean, isStill = false): void {
		if (!this.loop || seconds <= 0) return;
		this.calm = this.isInDanger ? 0 : this.calm + seconds;
		const isThere =
			!this.isInDanger &&
			(this.shown > 0 || this.calm > (isSeen ? CALM_IN_VIEW : CALM));
		const step = seconds / FADE;
		this.shown = Math.min(
			1,
			Math.max(0, this.shown + (isThere ? step : -step)),
		);
		if (isStill) {
			this.speed = 0;
			return;
		}
		const wanted = this.isBlocked || this.shown < 1 ? 0 : CART_SPEED;
		const pull = CART_PULL * seconds;
		this.speed += Math.min(pull, Math.max(-2 * pull, wanted - this.speed));
		this.at += this.speed * seconds;
	}

	/** Place of the ox, or `ahead` tiles before it. */
	place(ahead = 0): WayPoint {
		return this.loop?.at(this.at + ahead) ?? { x: 0, y: 0 };
	}
}
