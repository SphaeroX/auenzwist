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
	// Beds are flat: on the mean they would sink into the upper side of the slope.
	const height =
		kind === "garden"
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
	if (kind === "fisher") {
		// The jetty has to reach the water, whatever the order said.
		let most = 0;
		for (let i = 0; i < SIDES.length; i++) {
			const [dx, dy] = SIDES[(rotation + i) % 4] as (typeof SIDES)[number];
			let water = 0;
			for (let step = 0; step < size; step++) {
				const along = step + 0.5;
				const px = dx === 0 ? x + along : x + (dx > 0 ? size + 0.5 : -0.5);
				const py = dy === 0 ? y + along : y + (dy > 0 ? size + 0.5 : -0.5);
				if (ground.terrainAt(px, py) === "water") water++;
			}
			if (water > most) {
				most = water;
				side = (rotation + i) % 4;
			}
		}
	}
	return (side * Math.PI) / 2;
}
