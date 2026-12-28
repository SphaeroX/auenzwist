/**
 * Figures between two snapshots. Every figure keeps one slot while it exists. `advance`
 * runs once per image and does not allocate.
 */

import {
	ACTIVITIES,
	FIGURE,
	type Snapshot,
	TICKS_PER_SECOND,
	UNITS_PER_TILE,
} from "../sim/protocol";
import { gaitOf } from "./figure-look";
import type { Gait } from "./horse-skeleton";
import { clamp } from "./noise";

export const GAIT_NAMES: readonly Gait[] = ["walk", "trot", "canter"];

/** Tiles in one step from which on a figure jumps. */
const JUMP = 3;
const TURN = (2 * Math.PI) / 1024;
/** Limits for the measured time between two snapshots, in ms. */
const SHORTEST = 25;
const LONGEST = 400;
/** How long a fallen soldier lies, in ms. */
export const FALLEN_MS = 6000;

const FIGHT = ACTIVITIES.indexOf("fight");

type Floats = Float32Array<ArrayBuffer>;
type Ints = Int32Array<ArrayBuffer>;

export class FigureTracker {
	/** Slots in use are below this number, free ones included. */
	slots = 0;
	/** Time of the simulation at the last `advance`, in ticks. */
	tick = 0;

	alive: Uint8Array<ArrayBuffer>;
	id: Ints;
	owner: Ints;
	troop: Ints;
	activity: Ints;
	carries: Ints;
	squad: Ints;
	/** Position in tiles at the last `advance`. */
	x: Floats;
	y: Floats;
	/** Direction of view at the last `advance`. */
	sin: Floats;
	cos: Floats;
	/** Tiles covered, drives the legs. */
	walked: Floats;
	/** Smoothed speed in tiles per second. */
	pace: Floats;
	/** Index of `GAIT_NAMES`, for horses. */
	gait: Uint8Array<ArrayBuffer>;
	/** Milliseconds since the figure fell, 0 while it stands. */
	fallen: Floats;

	private fromX: Floats;
	private fromY: Floats;
	private toX: Floats;
	private toY: Floats;
	private fromHeading: Floats;
	private toHeading: Floats;
	private heading: Floats;
	private fellAt: Float64Array<ArrayBuffer>;
	private seen: Ints;

	private readonly slotOf = new Map<number, number>();
	private readonly free: number[] = [];
	/** Fallen soldiers of each player so far, and how many corpses are still to come. */
	private readonly fallenOf: number[] = [];
	private readonly corpses: number[] = [];
	private readonly gone: number[] = [];
	private round = 0;
	private receivedAt: number | null = null;
	private interval = 100;
	private fromTick = 0;
	private toTick = 0;

	constructor(capacity = 256) {
		const floats = () => new Float32Array(capacity);
		const ints = () => new Int32Array(capacity);
		this.alive = new Uint8Array(capacity);
		this.id = ints();
		this.owner = ints();
		this.troop = ints();
		this.activity = ints();
		this.carries = ints();
		this.squad = ints();
		this.seen = ints();
		this.x = floats();
		this.y = floats();
		this.sin = floats();
		this.cos = floats();
		this.walked = floats();
		this.pace = floats();
		this.gait = new Uint8Array(capacity);
		this.fallen = floats();
		this.fromX = floats();
		this.fromY = floats();
		this.toX = floats();
		this.toY = floats();
		this.fromHeading = floats();
		this.toHeading = floats();
		this.heading = floats();
		this.fellAt = new Float64Array(capacity);
	}

	private grow(): void {
		const capacity = this.alive.length * 2;
		const larger = <T extends Floats | Ints | Uint8Array | Float64Array>(
			old: T,
		): T => {
			const next = new (old.constructor as new (length: number) => T)(capacity);
			next.set(old);
			return next;
		};
		this.alive = larger(this.alive);
		this.id = larger(this.id);
		this.owner = larger(this.owner);
		this.troop = larger(this.troop);
		this.activity = larger(this.activity);
		this.carries = larger(this.carries);
		this.squad = larger(this.squad);
		this.seen = larger(this.seen);
		this.x = larger(this.x);
		this.y = larger(this.y);
		this.sin = larger(this.sin);
		this.cos = larger(this.cos);
		this.walked = larger(this.walked);
		this.pace = larger(this.pace);
		this.gait = larger(this.gait);
		this.fallen = larger(this.fallen);
		this.fromX = larger(this.fromX);
		this.fromY = larger(this.fromY);
		this.toX = larger(this.toX);
		this.toY = larger(this.toY);
		this.fromHeading = larger(this.fromHeading);
		this.toHeading = larger(this.toHeading);
		this.heading = larger(this.heading);
		this.fellAt = larger(this.fellAt);
	}

	private takeSlot(id: number): number {
		const slot = this.free.pop() ?? this.slots++;
		if (slot >= this.alive.length) this.grow();
		this.slotOf.set(id, slot);
		this.alive[slot] = 1;
		this.id[slot] = id;
		this.walked[slot] = 0;
		this.pace[slot] = 0;
		this.gait[slot] = 0;
		this.fallen[slot] = 0;
		this.fellAt[slot] = 0;
		return slot;
	}

	private release(slot: number): void {
		this.alive[slot] = 0;
		this.free.push(slot);
	}

	update(snapshot: Snapshot, receivedAt: number): void {
		// Start from what is on the screen now, so that nothing jumps.
		this.advance(receivedAt);
		if (this.receivedAt === null) {
			this.tick = snapshot.tick;
		} else {
			const passed = clamp(receivedAt - this.receivedAt, SHORTEST, LONGEST);
			this.interval += (passed - this.interval) * 0.25;
		}
		this.receivedAt = receivedAt;
		const lastTick = this.toTick;
		this.fromTick = this.tick;
		this.toTick = snapshot.tick;
		this.round++;

		const { figures, figureCount } = snapshot;
		for (let i = 0; i < figureCount; i++) {
			const at = i * FIGURE.stride;
			const id = figures[at + FIGURE.id] as number;
			const x = (figures[at + FIGURE.x] as number) / UNITS_PER_TILE;
			const y = (figures[at + FIGURE.y] as number) / UNITS_PER_TILE;
			const heading = (figures[at + FIGURE.heading] as number) * TURN;
			let slot = this.slotOf.get(id);
			const isNew = slot === undefined;
			if (slot === undefined) slot = this.takeSlot(id);
			const far =
				isNew ||
				Math.abs(x - (this.x[slot] as number)) > JUMP ||
				Math.abs(y - (this.y[slot] as number)) > JUMP;
			this.fromX[slot] = far ? x : (this.x[slot] as number);
			this.fromY[slot] = far ? y : (this.y[slot] as number);
			if (!far && snapshot.tick > lastTick) {
				const way = Math.hypot(
					x - (this.toX[slot] as number),
					y - (this.toY[slot] as number),
				);
				const speed = (way * TICKS_PER_SECOND) / (snapshot.tick - lastTick);
				const pace = this.pace[slot] as number;
				this.pace[slot] = pace + (speed - pace) * 0.3;
				const before = GAIT_NAMES[this.gait[slot] as number] ?? "walk";
				const gait = gaitOf(this.pace[slot] as number, before);
				this.gait[slot] = GAIT_NAMES.indexOf(gait);
			}
			this.toX[slot] = x;
			this.toY[slot] = y;
			const from = isNew ? heading : (this.heading[slot] as number);
			const difference = heading - from;
			this.fromHeading[slot] = from;
			this.toHeading[slot] =
				from + Math.atan2(Math.sin(difference), Math.cos(difference));
			if (far) {
				this.x[slot] = x;
				this.y[slot] = y;
			}
			this.owner[slot] = figures[at + FIGURE.owner] as number;
			this.troop[slot] = figures[at + FIGURE.troop] as number;
			this.activity[slot] = figures[at + FIGURE.activity] as number;
			this.carries[slot] = figures[at + FIGURE.carries] as number;
			this.squad[slot] = figures[at + FIGURE.squad] as number;
			this.seen[slot] = this.round;
		}

		for (const [owner, { fallen }] of snapshot.players.entries()) {
			this.corpses[owner] = fallen - (this.fallenOf[owner] ?? fallen);
			this.fallenOf[owner] = fallen;
		}
		this.gone.length = 0;
		for (const [id, slot] of this.slotOf) {
			if (this.seen[slot] === this.round) continue;
			this.slotOf.delete(id);
			if ((this.troop[slot] as number) < 0) this.release(slot);
			else this.gone.push(slot);
		}
		// Whoever was dismissed leaves no corpse; those in a fight come first as fallen.
		for (const fighting of [true, false]) {
			for (const slot of this.gone) {
				if ((this.activity[slot] === FIGHT) !== fighting) continue;
				const owner = this.owner[slot] as number;
				const left = this.corpses[owner] ?? Number.POSITIVE_INFINITY;
				this.corpses[owner] = left - 1;
				if (left > 0) this.fall(slot, receivedAt);
				else this.release(slot);
			}
		}
	}

	private fall(slot: number, now: number): void {
		this.fromX[slot] = this.toX[slot] = this.x[slot] as number;
		this.fromY[slot] = this.toY[slot] = this.y[slot] as number;
		this.fromHeading[slot] = this.toHeading[slot] = this.heading[
			slot
		] as number;
		this.squad[slot] = -1;
		this.fellAt[slot] = now;
		this.fallen[slot] = 1;
	}

	advance(now: number): void {
		if (this.receivedAt === null) return;
		const share = clamp((now - this.receivedAt) / this.interval, 0, 1);
		this.tick = this.fromTick + (this.toTick - this.fromTick) * share;
		for (let slot = 0; slot < this.slots; slot++) {
			if (!this.alive[slot]) continue;
			if ((this.fallen[slot] as number) > 0) {
				const lying = now - (this.fellAt[slot] as number);
				if (lying > FALLEN_MS) this.release(slot);
				else this.fallen[slot] = Math.max(1, lying);
			}
			const fromX = this.fromX[slot] as number;
			const fromY = this.fromY[slot] as number;
			const x = fromX + ((this.toX[slot] as number) - fromX) * share;
			const y = fromY + ((this.toY[slot] as number) - fromY) * share;
			const dx = x - (this.x[slot] as number);
			const dy = y - (this.y[slot] as number);
			this.walked[slot] =
				(this.walked[slot] as number) + Math.sqrt(dx * dx + dy * dy);
			this.x[slot] = x;
			this.y[slot] = y;
			const from = this.fromHeading[slot] as number;
			const heading = from + ((this.toHeading[slot] as number) - from) * share;
			this.heading[slot] = heading;
			this.sin[slot] = Math.sin(heading);
			this.cos[slot] = Math.cos(heading);
		}
	}
}
