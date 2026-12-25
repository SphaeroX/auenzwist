/** Sheep that run from soldiers and graze on at home when all is quiet again. */

import { METERS_PER_TILE } from "../sim/protocol";
import { clamp } from "./noise";
import type { Scatter } from "./scatter";
import type { Man } from "./yield";

/** Tiles to the next soldier: from here on a sheep runs, and here it stops. */
const FEAR = 2.2;
const EASE = 3;
/** Soldiers within this distance of its pasture keep it away. */
const HOME = 4.5;
/** Seconds without soldiers at home before it returns. */
const CALM = 5;
/** Tiles per second. Squads make at most 1.15. */
const RUN = 1.7;
const STROLL = 0.35;
/** Seconds on the way home without getting closer before it stays where it is. */
const PATIENCE = 12;
/** Radians per second. */
const TURN = 7;
/** Ways around an obstacle, as angles beside the straight one. */
const DETOURS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3] as const;
/** Tiles that a sheep looks ahead, and that it keeps to a man and to its like. */
const AHEAD = 0.35;
const MAN_GAP = 0.65;
const SHEEP_GAP = 0.35;
/** Metres and tiles of one bound. */
const HOP = 0.07;
const BOUND = 0.3;

interface Sheep {
	entry: number;
	x: number;
	y: number;
	homeX: number;
	homeY: number;
	yaw: number;
	homeYaw: number;
	/** Direction away from the soldiers while it is afraid. */
	fleeX: number;
	fleeY: number;
	isAfraid: boolean;
	/** Seconds since soldiers were near its pasture. */
	calm: number;
	run: number;
	/** Shortest distance on the way home so far, and the seconds since. */
	closest: number;
	lost: number;
}

export class Flock {
	private readonly sheep: Sheep[];
	private men: readonly Man[] = [];

	constructor(
		private readonly scatter: Scatter,
		/** Where a sheep may set its feet, in tiles. */
		private readonly isOpen: (x: number, y: number) => boolean,
		/** Metres above zero. */
		private readonly heightAt: (x: number, y: number) => number,
	) {
		this.sheep = scatter.x.map((metres, entry) => {
			const x = metres / METERS_PER_TILE;
			const y = (scatter.z[entry] as number) / METERS_PER_TILE;
			const yaw = Math.atan2(
				scatter.sin[entry] as number,
				scatter.cos[entry] as number,
			);
			return {
				entry,
				x,
				y,
				homeX: x,
				homeY: y,
				yaw,
				homeYaw: yaw,
				fleeX: 0,
				fleeY: 0,
				isAfraid: false,
				calm: CALM,
				run: 0,
				closest: Number.POSITIVE_INFINITY,
				lost: 0,
			};
		});
	}

	/** Looks where the soldiers are now. */
	watch(men: readonly Man[]): void {
		this.men = men;
		for (const sheep of this.sheep) {
			let nearest = Number.POSITIVE_INFINITY;
			let [fleeX, fleeY] = [0, 0];
			for (const man of men) {
				const dx = sheep.x - man.x;
				const dy = sheep.y - man.y;
				const away = Math.hypot(dx, dy) || 0.01;
				nearest = Math.min(nearest, away);
				if (away < EASE) {
					fleeX += dx / away ** 3;
					fleeY += dy / away ** 3;
				}
				if (Math.hypot(sheep.homeX - man.x, sheep.homeY - man.y) < HOME) {
					sheep.calm = 0;
				}
			}
			sheep.isAfraid = nearest < (sheep.isAfraid ? EASE : FEAR);
			if (!sheep.isAfraid) continue;
			const length = Math.hypot(fleeX, fleeY) || 1;
			sheep.fleeX = fleeX / length;
			sheep.fleeY = fleeY / length;
		}
	}

	/** Returns true when a sheep moved. */
	advance(seconds: number): boolean {
		let changed = false;
		for (const sheep of this.sheep) {
			if (this.scatter.hidden[sheep.entry]) continue;
			sheep.calm += seconds;
			if (this.move(sheep, seconds)) changed = true;
		}
		return changed;
	}

	private move(sheep: Sheep, seconds: number): boolean {
		if (sheep.isAfraid) {
			this.setOut(sheep);
			this.go(sheep, sheep.fleeX, sheep.fleeY, RUN * seconds, seconds);
			return true;
		}
		const dx = sheep.homeX - sheep.x;
		const dy = sheep.homeY - sheep.y;
		const left = Math.hypot(dx, dy);
		const step = STROLL * seconds;
		if (left > step) {
			if (sheep.calm < CALM) {
				this.setOut(sheep);
				return false;
			}
			if (this.isLost(sheep, left, seconds)) {
				this.settle(sheep);
				return false;
			}
			return this.go(sheep, dx / left, dy / left, step, seconds);
		}
		if (left === 0 && sheep.yaw === sheep.homeYaw) return false;
		sheep.x = sheep.homeX;
		sheep.y = sheep.homeY;
		sheep.run = 0;
		this.turn(sheep, sheep.homeYaw, (TURN / 4) * seconds);
		this.write(sheep);
		return true;
	}

	private setOut(sheep: Sheep): void {
		sheep.closest = Number.POSITIVE_INFINITY;
		sheep.lost = 0;
	}

	/** Its pasture is built over, or it finds no way there. */
	private isLost(sheep: Sheep, left: number, seconds: number): boolean {
		if (!this.isOpen(sheep.homeX, sheep.homeY)) return true;
		if (left < sheep.closest - SHEEP_GAP) {
			sheep.closest = left;
			sheep.lost = 0;
		} else sheep.lost += seconds;
		return sheep.lost > PATIENCE;
	}

	/** From now on it belongs where it stands. */
	private settle(sheep: Sheep): void {
		sheep.homeX = sheep.x;
		sheep.homeY = sheep.y;
		sheep.homeYaw = sheep.yaw;
		this.setOut(sheep);
	}

	/** One step in the direction or beside it, if there is room. */
	private go(
		sheep: Sheep,
		dirX: number,
		dirY: number,
		step: number,
		seconds: number,
	): boolean {
		const straight = Math.atan2(dirX, dirY);
		for (const detour of DETOURS) {
			const yaw = straight + detour;
			const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
			if (!this.isFree(sheep, sin, cos)) continue;
			sheep.x += sin * step;
			sheep.y += cos * step;
			sheep.run += step;
			this.turn(sheep, yaw, TURN * seconds);
			this.write(sheep);
			return true;
		}
		return false;
	}

	private isFree(sheep: Sheep, sin: number, cos: number): boolean {
		const x = sheep.x + sin * AHEAD;
		const y = sheep.y + cos * AHEAD;
		if (!this.isOpen(x, y)) return false;
		/** Whoever stands too close already may still go farther away. */
		const blocks = (other: Man, gap: number): boolean => {
			const away = Math.hypot(other.x - x, other.y - y);
			return (
				away < gap && away < Math.hypot(other.x - sheep.x, other.y - sheep.y)
			);
		};
		return !(
			this.men.some((man) => blocks(man, MAN_GAP)) ||
			this.sheep.some((other) => other !== sheep && blocks(other, SHEEP_GAP))
		);
	}

	private turn(sheep: Sheep, yaw: number, most: number): void {
		const difference = yaw - sheep.yaw;
		const short = Math.atan2(Math.sin(difference), Math.cos(difference));
		sheep.yaw =
			Math.abs(short) <= most ? yaw : sheep.yaw + clamp(short, -most, most);
	}

	private write({ entry, x, y, yaw, run }: Sheep): void {
		const { scatter } = this;
		scatter.x[entry] = x * METERS_PER_TILE;
		scatter.y[entry] =
			this.heightAt(x, y) + HOP * Math.abs(Math.sin((run / BOUND) * Math.PI));
		scatter.z[entry] = y * METERS_PER_TILE;
		scatter.sin[entry] = Math.sin(yaw);
		scatter.cos[entry] = Math.cos(yaw);
		scatter.moved();
	}
}
