/**
 * The distance field of a squad on the ground, for finding mistakes: tinted tiles in bands of
 * ten tiles of grass, darker the farther they are, and arrowheads to the next tile. Players
 * never see it, see `page-options.ts`. It uses the signs that are there anyway.
 */

import { METERS_PER_TILE, type Tile, type WayField } from "../sim/protocol";
import type { Eye } from "./camera-rig";
import type { Ground } from "./ground";
import { clamp } from "./noise";
import { createGroundSigns, type Tone } from "./sign-tools";
import type { SpriteLayer } from "./sprites";
import type { WayPoint } from "./ways";

/** Cost of ten tiles of grass. */
const BAND = 100;
const NEAR: Tone = [0.42, 0.55, 0.24];
const FAR: Tone = [0.557, 0.165, 0.137];
/** From here on the tint stays the same. */
const FARTHEST = 1500;
const WHITE: Tone = [1, 1, 1];
/** Tiles around the middle of the picture. */
const REACH = { least: 12, most: 40 } as const;

export interface WaySign extends WayPoint {
	tone: Tone;
	alpha: number;
	/** Step to the next tile, `null` at the target. */
	towards: Tile | null;
}

/** Signs for all known tiles whose middle lies within `reach` tiles. */
export function wayFieldSigns(
	{ size, wayOf, nextOf }: WayField,
	middle: WayPoint,
	reach: number,
): WaySign[] {
	const signs: WaySign[] = [];
	const from = (at: number) => Math.max(0, Math.floor(at - reach));
	const to = (at: number) => Math.min(size - 1, Math.ceil(at + reach));
	for (let row = from(middle.y); row <= to(middle.y); row++) {
		for (let column = from(middle.x); column <= to(middle.x); column++) {
			const [x, y] = [column + 0.5, row + 0.5];
			if (Math.hypot(x - middle.x, y - middle.y) > reach) continue;
			const tile = row * size + column;
			const way = wayOf(tile);
			if (way === null) continue;
			const next = nextOf(tile);
			const towards =
				next === null
					? null
					: { x: (next % size) - column, y: Math.floor(next / size) - row };
			const share = Math.min(1, way / FARTHEST);
			const mix = (i: 0 | 1 | 2) => NEAR[i] + (FAR[i] - NEAR[i]) * share;
			signs.push({
				x,
				y,
				tone: [mix(0), mix(1), mix(2)],
				alpha: Math.floor(way / BAND) % 2 === 0 ? 0.5 : 0.3,
				towards,
			});
		}
	}
	return signs;
}

export interface WayFieldView {
	update(
		eye: Eye,
		middle: WayPoint,
		field: WayField | undefined,
		layer: SpriteLayer,
	): void;
}

export function createWayFieldView(ground: Ground): WayFieldView {
	const { lay, stroke } = createGroundSigns(ground);
	return {
		update({ distance }, middle, field, layer) {
			if (!field) return;
			const seen = distance / METERS_PER_TILE;
			const reach = clamp(seen, REACH.least, REACH.most);
			const width = Math.max(0.08, distance * 0.0012);
			for (const sign of wayFieldSigns(field, middle, reach)) {
				const { x, y, tone, alpha, towards } = sign;
				lay(layer, "plate", x, y, 1, 1, 0, tone, alpha);
				if (!towards) {
					lay(layer, "ring", x, y, 1, 1, 0, WHITE, 1);
					continue;
				}
				const far = Math.hypot(towards.x, towards.y);
				const [dx, dy] = [towards.x / far, towards.y / far];
				const tip = { x: x + dx * 0.25, y: y + dy * 0.25 };
				for (const side of [-0.22, 0.22]) {
					const end = {
						x: tip.x - dx * 0.4 - dy * side,
						y: tip.y - dy * 0.4 + dx * side,
					};
					stroke(layer, "line", end, tip, width, WHITE, 0.8);
				}
			}
		},
	};
}
