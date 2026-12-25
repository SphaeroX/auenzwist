/** Strip fields around the castles. Decoration only; the simulation knows meadow. */

import type { Ground } from "./ground";
import { isOnMarket } from "./markets";
import { createRandom, fractalNoise, smoothstep } from "./noise";
import { layOutWays, type WayPoint } from "./ways";

export type Crop = "wheat" | "green" | "furrow";

interface Strip {
	/** Edges across the field and ends along it, in tiles from the middle. */
	from: number;
	to: number;
	start: number;
	end: number;
	crop: Crop;
}

export interface Field {
	/** Middle in tiles. */
	x: number;
	y: number;
	sin: number;
	cos: number;
	halfLength: number;
	halfWidth: number;
	/** Sideways bow at the ends: the plough never runs quite straight. */
	bend: number;
	strips: readonly Strip[];
}

export interface CropSpot {
	/** 0 at the edge, 1 amid the strip. */
	share: number;
	crop: Crop;
	/** Tiles across the field, for the furrows. */
	across: number;
}

const FIELDS_PER_CASTLE = 4;
/** Tiles between the walls and the middle of the nearest field. */
const NEAREST = 8.5;
const SPREAD = 14;
/** Tiles over which a strip fades into the meadow. */
const SOFT = 0.34;
const ROTATION: readonly Crop[] = [
	"wheat",
	"green",
	"wheat",
	"furrow",
	"wheat",
	"green",
];
/** Fields lie higher than this above the river, in metres. */
const DRY = 0.75;
/** Tiles between a field and the middle of a trodden way. */
const BESIDE_WAY = 0.6;

export function layOutFields(ground: Ground, castleSize = 4): Field[] {
	const { map } = ground;
	const random = createRandom(
		map.width * 31 + map.castles.length + (map.seed ?? 0),
	);
	const ways = layOutWays(ground, castleSize).flat();
	const fields: Field[] = [];
	for (const castle of map.castles) {
		const middle = castleSize / 2;
		let found = 0;
		for (let attempt = 0; attempt < 260 && found < FIELDS_PER_CASTLE; ) {
			attempt++;
			const angle = random() * 2 * Math.PI;
			const distance = middle + NEAREST + random() * SPREAD;
			const field = drawField(
				castle.x + middle + Math.cos(angle) * distance,
				castle.y + middle + Math.sin(angle) * distance,
				random,
			);
			const reach = Math.hypot(field.halfLength, field.halfWidth);
			const apart = fields.every(
				(other) =>
					Math.hypot(other.x - field.x, other.y - field.y) >
					reach + Math.hypot(other.halfLength, other.halfWidth) * 0.75,
			);
			const clear = map.castles.every(
				({ x, y }) =>
					Math.hypot(x + middle - field.x, y + middle - field.y) >
					middle * 1.42 + 2.9 + reach,
			);
			if (!apart || !clear || !isMeadow(ground, field)) continue;
			if (ways.some((point) => isCrossedAt(field, point))) continue;
			fields.push(field);
			found++;
		}
	}
	return fields;
}

function drawField(x: number, y: number, random: () => number): Field {
	const turn =
		Math.floor(random() * 2) * (Math.PI / 2) + (random() - 0.5) * 0.5;
	const halfLength = 3.2 + random() * 1.7;
	const halfWidth = 1.9 + random() * 1.1;
	const strips: Strip[] = [];
	const first = Math.floor(random() * ROTATION.length);
	for (let from = -halfWidth; from < halfWidth - 0.4; ) {
		const to = Math.min(halfWidth, from + 0.75 + random() * 0.45);
		strips.push({
			from,
			to,
			start: -halfLength + random() * 0.9,
			end: halfLength - random() * 0.9,
			crop: ROTATION[(first + strips.length) % ROTATION.length] as Crop,
		});
		from = to;
	}
	return {
		x,
		y,
		sin: Math.sin(turn),
		cos: Math.cos(turn),
		halfLength,
		halfWidth,
		bend: (random() - 0.5) * 0.6,
		strips,
	};
}

function isCrossedAt(field: Field, { x, y }: WayPoint): boolean {
	const dx = x - field.x;
	const dy = y - field.y;
	return (
		Math.abs(dx * field.cos + dy * field.sin) < field.halfLength + BESIDE_WAY &&
		Math.abs(dy * field.cos - dx * field.sin) <
			field.halfWidth + Math.abs(field.bend) + BESIDE_WAY
	);
}

/** Only on dry, open meadow within the map. */
function isMeadow(ground: Ground, field: Field): boolean {
	const { map } = ground;
	const along = field.halfLength + 0.7;
	const across = field.halfWidth + 0.7;
	for (let a = -along; a <= along; a += 0.7) {
		for (let c = -across; c <= across; c += 0.7) {
			const x = field.x + field.cos * a - field.sin * c;
			const y = field.y + field.sin * a + field.cos * c;
			if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
			if (ground.terrainAt(x, y) !== "grass") return false;
			if (ground.bedAt(x, y) < DRY) return false;
			if (isOnMarket(ground, x, y)) return false;
		}
	}
	return true;
}

/** What grows at a point in tiles, or `null` beside the field. */
export function cropAt(field: Field, x: number, y: number): CropSpot | null {
	const dx = x - field.x;
	const dy = y - field.y;
	const reach = field.halfLength + field.halfWidth;
	if (Math.abs(dx) > reach || Math.abs(dy) > reach) return null;
	const wobble = fractalNoise(x * 1.7 + 13, y * 1.7 + 29, 2) - 0.5;
	const along = dx * field.cos + dy * field.sin + wobble * 0.5;
	const bow = field.bend * (along / field.halfLength) ** 2;
	const across = dy * field.cos - dx * field.sin + wobble * 0.28 - bow;
	for (const { from, to, start, end, crop } of field.strips) {
		if (across < from || across >= to) continue;
		const share =
			smoothstep(0, SOFT, Math.min(along - start, end - along)) *
			smoothstep(0, SOFT * 0.5, Math.min(across - from, to - across));
		return share > 0 ? { share, crop, across } : null;
	}
	return null;
}
