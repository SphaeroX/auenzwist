/** How the state of a building shows. */

import type { BuildingKind } from "../sim/protocol";
import type { Ground } from "./ground";

export interface Damage {
	/** Share of the surface that is charred, 0 to 1. */
	burnt: number;
	smokes: boolean;
	burns: boolean;
}

const INTACT: Damage = { burnt: 0, smokes: false, burns: false };
/** Upper limits of the hit points as a share, worst first. */
const STAGES: readonly (readonly [number, Damage])[] = [
	[0.25, { burnt: 0.8, smokes: true, burns: true }],
	[0.5, { burnt: 0.55, smokes: true, burns: false }],
	[0.75, { burnt: 0.3, smokes: false, burns: false }],
];

export function damageOf(hp: number, maxHp: number): Damage {
	const share = hp / maxHp;
	return STAGES.find(([limit]) => share <= limit)?.[1] ?? INTACT;
}

/** Flat beds: on the mean height they would sink into the upper side of a slope. */
const BEDS: ReadonlySet<BuildingKind | null> = new Set([
	"garden",
	"grainField",
	"flaxField",
]);

/** Their jetty, wheel or pier has to reach the water, whatever the order said. */
const TO_WATER: ReadonlySet<BuildingKind> = new Set([
	"fisher",
	"mill",
	"landing",
]);

/** Metres at which a building stands on uneven ground. */
export function baseHeight(
	ground: Ground,
	kind: BuildingKind | null,
	x: number,
	y: number,
	size: number,
): number {
	const heights = [
		[0.5, 0.5],
		[0, 0],
		[1, 0],
		[0, 1],
		[1, 1],
	].map(([u = 0, v = 0]) => ground.bedAt(x + size * u, y + size * v));
	const height = BEDS.has(kind)
		? Math.max(...heights)
		: heights.reduce((a, b) => a + b) / heights.length;
	return Math.max(0.35, height);
}

/** Sides of a plot, in the order of the rotation: south, east, north, west. */
const SIDES = [
	[0, 1],
	[1, 0],
	[0, -1],
	[-1, 0],
] as const;

/** Tiles that a building looks out for water. */
const REACH = 3;

/** Angle of the front in radians, 0 is south, a quarter turn is east. */
export function facing(
	ground: Ground,
	kind: BuildingKind,
	x: number,
	y: number,
	size: number,
	rotation: number,
): number {
	let side = rotation;
	if (TO_WATER.has(kind)) {
		let most = 0;
		for (let i = 0; i < SIDES.length; i++) {
			const [dx, dy] = SIDES[(rotation + i) % 4] as (typeof SIDES)[number];
			let water = 0;
			for (let out = 0; out < REACH; out++) {
				// Right at the plot counts most, open water behind it decides a draw.
				const weight = out === 0 ? size * REACH : 1;
				const far = out + 0.5;
				for (let step = 0; step < size; step++) {
					const along = step + 0.5;
					const px = dx === 0 ? x + along : x + (dx > 0 ? size + far : -far);
					const py = dy === 0 ? y + along : y + (dy > 0 ? size + far : -far);
					if (ground.terrainAt(px, py) === "water") water += weight;
				}
			}
			if (water > most) {
				most = water;
				side = (rotation + i) % 4;
			}
		}
	}
	return (side * Math.PI) / 2;
}
