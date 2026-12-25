/**
 * Market places of new lands: trodden ground with a market cross and stalls. Decoration only;
 * the simulation knows the middle tile and keeps the ground around it open.
 */

import { type Ground, MARGIN } from "./ground";
import type { Spot } from "./meadows";
import { createRandom, smoothstep } from "./noise";

export interface Markets {
	/** One per market, in the order of `GameMap.markets`. */
	crosses: Spot[];
	stalls: Spot[];
}

/** Tiles from the middle of a market to its rim. */
export const MARKET_REACH = 3.2;
/** Stalls stand in a ring around the cross and leave gaps for the ways. */
const RING = 2.1;
const STALLS = 5;
/** Radius of the bare ground, in tiles. */
const BARE = 3.1;

export function layOutMarkets({ map }: Ground): Markets {
	const markets: Markets = { crosses: [], stalls: [] };
	const random = createRandom((map.seed ?? 1) + 77);
	for (const { x, y } of map.markets ?? []) {
		const [middleX, middleY] = [x + 0.5, y + 0.5];
		markets.crosses.push({
			x: middleX,
			y: middleY,
			yaw: random() * 0.4 - 0.2,
			scale: 1,
		});
		const turn = random() * 2 * Math.PI;
		for (let i = 0; i < STALLS; i++) {
			const angle = turn + ((i + 0.3 * random()) / STALLS) * 2 * Math.PI;
			const away = RING + 0.25 * random();
			markets.stalls.push({
				x: middleX + Math.sin(angle) * away,
				y: middleY + Math.cos(angle) * away,
				// The counter looks to the cross.
				yaw: angle + Math.PI + (random() - 0.5) * 0.3,
				scale: 0.95 + 0.1 * random(),
			});
		}
	}
	return markets;
}

export function isOnMarket(
	{ map }: Ground,
	x: number,
	y: number,
	gap = 0,
): boolean {
	const reach = MARKET_REACH + gap;
	return (map.markets ?? []).some(
		(market) =>
			Math.abs(market.x + 0.5 - x) < reach &&
			Math.abs(market.y + 0.5 - y) < reach,
	);
}

/** Adds the bare places to the picture of `paintWear`. */
export function paintMarkets(pixels: Uint8Array, { map }: Ground): void {
	const side = Math.sqrt(pixels.length / 4);
	const scaleX = side / (map.width + 2 * MARGIN);
	const scaleY = side / (map.height + 2 * MARGIN);
	const random = createRandom((map.seed ?? 1) + 78);
	for (const { x, y } of map.markets ?? []) {
		const [middleX, middleY] = [x + 0.5, y + 0.5];
		// A round place with a wavy rim.
		const waves = [2, 3, 5].map((count) => ({
			count,
			at: random() * 2 * Math.PI,
			size: (0.5 * random()) / Math.sqrt(count),
		}));
		const top = Math.floor((middleY - BARE - 1 + MARGIN) * scaleY);
		const bottom = Math.ceil((middleY + BARE + 1 + MARGIN) * scaleY);
		const left = Math.floor((middleX - BARE - 1 + MARGIN) * scaleX);
		const right = Math.ceil((middleX + BARE + 1 + MARGIN) * scaleX);
		for (let row = top; row <= bottom; row++) {
			for (let column = left; column <= right; column++) {
				const dx = (column + 0.5) / scaleX - MARGIN - middleX;
				const dy = (row + 0.5) / scaleY - MARGIN - middleY;
				const angle = Math.atan2(dy, dx);
				let rim = BARE;
				for (const { count, at, size } of waves) {
					rim += size * Math.sin(angle * count + at);
				}
				const value = 235 * smoothstep(rim, rim - 1.3, Math.hypot(dx, dy));
				const at = (row * side + column) * 4;
				pixels[at] = Math.max(pixels[at] as number, value);
			}
		}
	}
}
