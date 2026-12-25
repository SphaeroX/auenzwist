/** What stands on open meadows: pastures, flocks, haystacks, field stones and flowers. */

import { cropAt, type Field } from "./fields";
import type { Ground } from "./ground";
import { isOnMarket } from "./markets";
import { createRandom, mix } from "./noise";
import { distanceToWays, type Way } from "./ways";

export interface Spot {
	/** Tiles. */
	x: number;
	y: number;
	/** Radians, 0 looks south, a quarter turn east. */
	yaw: number;
	scale: number;
}

export interface Meadows {
	sheep: Spot[];
	haystacks: Spot[];
	/** Lengths of `FENCE_LENGTH` metres along their x axis. */
	fences: Spot[];
	bushes: Spot[];
	rocks: Spot[];
	flowers: (Spot & { kind: number })[];
}

/** Metres that one length of fence covers at scale 1. */
export const FENCE_LENGTH = 3.2;

/** Everything here lies higher than this above the river, in metres. */
const DRY = 0.8;
/** Tiles between the middle of a pasture and the middle of its castle. */
const PASTURE_FROM = 12;
const PASTURE_TO = 26;
/** Half axes of a pasture in tiles. */
const PASTURE = [2.5, 1.9] as const;
const PENNED = 6;
const FREE_FLOCK = 5;
const STACKS_PER_FIELD = 2;
/** Groups of field stones and patches of flowers on a land of 96 x 96 tiles. */
const STONES = 16;
const FLOWER_PATCHES = 26;

export function layOutMeadows(
	ground: Ground,
	castleSize: number,
	fields: readonly Field[],
	ways: readonly Way[],
): Meadows {
	const { map } = ground;
	const random = createRandom(map.width * 13 + castleSize + (map.seed ?? 0));
	const meadows: Meadows = {
		sheep: [],
		haystacks: [],
		fences: [],
		bushes: [],
		rocks: [],
		flowers: [],
	};
	const taken: { x: number; y: number; reach: number }[] = [];
	/** Open, dry meadow on every point within `reach`, `way` tiles beside the ways. */
	const isOpen = (
		x: number,
		y: number,
		reach: number,
		way: number,
	): boolean => {
		if (isOnMarket(ground, x, y, reach)) return false;
		if (distanceToWays(ways, x, y, reach + way) < reach + way) return false;
		const half = castleSize / 2;
		for (const castle of map.castles) {
			const dx = Math.abs(x - castle.x - half) - half;
			const dy = Math.abs(y - castle.y - half) - half;
			if (Math.max(dx, dy) < reach + 2.5) return false;
		}
		if (taken.some((o) => Math.hypot(o.x - x, o.y - y) < o.reach + reach)) {
			return false;
		}
		const rings = Math.max(1, Math.ceil(reach / 0.8));
		for (let ring = 0; ring <= rings; ring++) {
			const steps = ring === 0 ? 1 : 6 * ring;
			for (let i = 0; i < steps; i++) {
				const angle = (i / steps) * 2 * Math.PI;
				const px = x + (Math.sin(angle) * reach * ring) / rings;
				const py = y + (Math.cos(angle) * reach * ring) / rings;
				if (px < 1 || py < 1 || px > map.width - 1 || py > map.height - 1) {
					return false;
				}
				if (ground.terrainAt(px, py) !== "grass") return false;
				if (ground.bedAt(px, py) < DRY) return false;
				if (fields.some((field) => cropAt(field, px, py))) return false;
			}
		}
		return true;
	};
	const find = (
		reach: number,
		way: number,
		propose: () => { x: number; y: number },
		tries = 160,
	): { x: number; y: number } | null => {
		for (let i = 0; i < tries; i++) {
			const place = propose();
			if (!isOpen(place.x, place.y, reach, way)) continue;
			taken.push({ ...place, reach });
			return place;
		}
		return null;
	};
	const anywhere = () => ({
		x: random() * map.width,
		y: random() * map.height,
	});
	const flock = (
		x: number,
		y: number,
		count: number,
		rx: number,
		ry: number,
		turn: number,
	): void => {
		// Sheep graze in one direction, more or less.
		const heading = random() * 2 * Math.PI;
		for (let i = 0; i < count; i++) {
			// The golden angle keeps them from standing inside each other.
			const angle = i * 2.39996 + turn;
			const away = Math.sqrt((i + 0.5) / count) * (0.85 + 0.25 * random());
			const a = Math.cos(angle) * away * rx;
			const c = Math.sin(angle) * away * ry;
			meadows.sheep.push({
				x: x + Math.cos(turn) * a + Math.sin(turn) * c,
				y: y - Math.sin(turn) * a + Math.cos(turn) * c,
				yaw: heading + (random() - 0.5) * 2.2,
				scale: 0.85 + 0.25 * random(),
			});
		}
	};

	for (const castle of map.castles) {
		const around = () => {
			const angle = random() * 2 * Math.PI;
			const away = mix(PASTURE_FROM, PASTURE_TO, random());
			return {
				x: castle.x + castleSize / 2 + Math.cos(angle) * away,
				y: castle.y + castleSize / 2 + Math.sin(angle) * away,
			};
		};
		const [rx, ry] = PASTURE;
		const pasture = find(rx + 0.3, 1.2, around);
		if (pasture) {
			const turn = random() * Math.PI;
			layFence(meadows.fences, pasture, rx, ry, turn, random);
			flock(pasture.x, pasture.y, PENNED, rx * 0.66, ry * 0.62, turn);
		}
		const free = find(1.9, 1.2, around);
		if (free) flock(free.x, free.y, FREE_FLOCK, 1.7, 1.3, random() * 6);
	}

	// Hay is stacked beside the strips.
	for (const field of fields) {
		const reach = field.halfWidth + 1;
		for (let i = 0; i < STACKS_PER_FIELD; i++) {
			const stack = find(
				0.55,
				1,
				() => {
					const side = random() < 0.5 ? -1 : 1;
					const along = (random() - 0.5) * 2 * field.halfLength;
					const across = side * (reach + random() * 0.8);
					return {
						x: field.x + field.cos * along - field.sin * across,
						y: field.y + field.sin * along + field.cos * across,
					};
				},
				24,
			);
			if (!stack) continue;
			meadows.haystacks.push({
				...stack,
				yaw: random() * 6,
				scale: 0.85 + 0.35 * random(),
			});
		}
	}

	const share = (map.width * map.height) / 96 ** 2;
	const [stones, patches] = [STONES * share, FLOWER_PATCHES * share];
	for (let i = 0; i < stones; i++) {
		const place = find(1, 0.6, anywhere, 60);
		if (!place) continue;
		const beside = (away: number, scale: number): Spot => {
			const angle = random() * 2 * Math.PI;
			return {
				x: place.x + Math.sin(angle) * away,
				y: place.y + Math.cos(angle) * away,
				yaw: random() * 6,
				scale,
			};
		};
		meadows.rocks.push(beside(0, 0.6 + 0.45 * random()));
		for (let k = 0; k < 4; k++) {
			meadows.rocks.push(
				beside(0.25 + 0.45 * random(), 0.14 + 0.3 * random() ** 2),
			);
		}
		if (random() < 0.7) {
			meadows.bushes.push(beside(0.42, 0.6 + 0.5 * random()));
		}
	}

	for (let patch = 0; patch < patches; patch++) {
		const place = find(1.1, 0.4, anywhere, 60);
		if (!place) continue;
		const kind = Math.floor(random() * 4);
		for (let i = 0; i < 12; i++) {
			const angle = random() * 2 * Math.PI;
			const away = random() ** 0.7;
			meadows.flowers.push({
				x: place.x + Math.sin(angle) * away,
				y: place.y + Math.cos(angle) * away,
				yaw: random() * 6,
				scale: 0.7 + 0.5 * random(),
				kind: random() < 0.8 ? kind : kind + 1,
			});
		}
	}
	return meadows;
}

/** Crooked ring of fence with a gap for the flock. */
function layFence(
	fences: Spot[],
	{ x, y }: { x: number; y: number },
	rx: number,
	ry: number,
	turn: number,
	random: () => number,
): void {
	const corners = Array.from({ length: 7 }, (_, i) => {
		const angle = ((i + (random() - 0.5) * 0.4) / 7) * 2 * Math.PI;
		const away = 0.88 + 0.14 * random();
		const a = Math.cos(angle) * rx * away;
		const c = Math.sin(angle) * ry * away;
		return {
			x: x + Math.cos(turn) * a + Math.sin(turn) * c,
			y: y - Math.sin(turn) * a + Math.cos(turn) * c,
		};
	});
	const length = FENCE_LENGTH / 4;
	for (const [i, from] of corners.entries()) {
		const to = corners[(i + 1) % corners.length] as typeof from;
		const [dx, dy] = [to.x - from.x, to.y - from.y];
		const whole = Math.hypot(dx, dy);
		const count = Math.max(1, Math.round(whole / length));
		for (let k = 0; k < count; k++) {
			if (i === 0 && k === 0) continue;
			const share = (k + 0.5) / count;
			fences.push({
				x: from.x + dx * share,
				y: from.y + dy * share,
				yaw: Math.atan2(-dy, dx),
				scale: whole / count / length,
			});
		}
	}
}
