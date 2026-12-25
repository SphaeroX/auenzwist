/**
 * What is left of a stormed castle: stumps of the towers, walls with breaches, the shells of
 * keep and hall, heaps of rubble and charred beams. Stands on the same plan as the castle.
 */

import { METERS_PER_TILE } from "../sim/protocol";
import { FOUNDATION, RUBBLE, RUBBLE_DARK } from "./building-parts";
import { TOWER_PLACES, WALLS } from "./castle-model";
import {
	ModelBuilder,
	type ModelMesh,
	type Surface,
	type Vec3,
} from "./model-builder";
import { createRandom, mix } from "./noise";
import { CHARRED, rubbleModel, STONE } from "./site-models";

/** Edge length in metres for which the numbers below hold. */
const FULL = 32;
const LEAST_TILES = 6;
const ASH: Surface = { layer: "plain", color: [0.26, 0.23, 0.2] };
/** Mortar and dust between the stones of a heap. */
const DUST: Surface = { layer: "plain", color: [0.42, 0.38, 0.31] };
const DEBRIS: Surface = { layer: "rubble", color: [0.82, 0.8, 0.76] };

/** Heaps: place, radius and height in metres. The first ones lie in the breaches. */
const HEAPS: readonly (readonly [
	x: number,
	z: number,
	radius: number,
	height: number,
])[] = [
	[-7.6, 13, 3, 1.5],
	[13.6, 6.4, 2.8, 1.4],
	[-12.9, -6, 2.7, 1.3],
	[6.6, -13, 2.6, 1.3],
	[-4.9, -5.6, 3.6, 2.4],
	[-1, -2.6, 2.6, 1.3],
	[5, -6.8, 3.4, 1.5],
	[0.3, 13, 2.8, 1.3],
	[9.4, 5.2, 2.6, 1.1],
	[-9.6, 5, 2.9, 1.1],
	[11.6, -7.6, 2.4, 1.4],
	[7.8, 11, 2.4, 1.2],
];
/** Shape of a heap: share of its radius and of its height. */
const SLOPE = [
	[1, 0],
	[0.78, 0.42],
	[0.45, 0.84],
	[0.16, 1],
] as const;
/** Height of a heap as a share, `inwards` from its foot at 0 to its middle at 1. */
function slopeAt(inwards: number): number {
	for (let i = 1; i < SLOPE.length; i++) {
		const [wide, high] = SLOPE[i] as (typeof SLOPE)[number];
		const [before, low] = SLOPE[i - 1] as (typeof SLOPE)[number];
		if (1 - inwards < wide) continue;
		return mix(low, high, (before - 1 + inwards) / (before - wide));
	}
	return 1;
}
/** Burnt ground where roofs and floors came down. */
const ASHES = [
	[5.4, -6.9, 4.6],
	[-9.4, 5, 3.4],
	[9.4, 5.2, 2.9],
	[1.6, 3.4, 2.6],
] as const;
/** Half of the edge of a beam. */
const BEAM = 0.14;

export interface Beam {
	from: Vec3;
	to: Vec3;
}

/** Every beam lies with one end on the ground and with the other one on a heap. */
export function castleRuinBeams(size: number): Beam[] {
	const k = (size * METERS_PER_TILE) / FULL;
	const random = createRandom(41);
	return HEAPS.flatMap(([x, z, radius, height], heap) =>
		Array.from({ length: 2 + (heap % 2) }, (_, i): Beam => {
			const angle = heap * 1.7 + i * 2.3 + random() * 0.9;
			const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
			const low = radius * (1.04 + random() * 0.25);
			const high = radius * 0.45;
			return {
				from: [(x + dx * low) * k, BEAM, (z + dz * low) * k],
				to: [(x + dx * high) * k, height * 0.84 + BEAM, (z + dz * high) * k],
			};
		}),
	);
}

export function castleRuinModel(size: number, withBeams = true): ModelMesh {
	if (size < LEAST_TILES) return rubbleModel(size);
	const k = (size * METERS_PER_TILE) / FULL;
	const b = new ModelBuilder();
	const random = createRandom(97);

	/**
	 * Wall along x whose top is broken; `heightAt` gets the share of its length and leaves
	 * a gap with 0.
	 */
	const brokenWall = (
		length: number,
		thickness: number,
		heightAt: (share: number) => number,
	): void => {
		const count = Math.max(2, Math.round(length / 0.95));
		const step = length / count;
		for (let i = 0; i < count; i++) {
			const height = heightAt((i + 0.5) / count);
			if (height <= 0) continue;
			const top = Math.max(0.25, height);
			b.box(
				[-length / 2 + step * (i + 0.5), (top - FOUNDATION) / 2, 0],
				[step + 0.02, top + FOUNDATION, thickness * (0.94 + random() * 0.1)],
				RUBBLE,
				{ open: true },
			);
			// The masonry inside is darker, and stones stick out of the break.
			b.box(
				[
					-length / 2 + step * (i + 0.2 + random() * 0.5),
					top + 0.06,
					(random() - 0.5) * thickness * 0.4,
				],
				[step * 0.55, 0.36, thickness * 0.55],
				RUBBLE_DARK,
				{ turn: [0, random() * 0.7, 0], taper: 0.8 },
			);
		}
	};

	const halfOf = ([x, z]: readonly [number, number]): number =>
		TOWER_PLACES.find(([tx, tz]) => tx === x && tz === z)?.[2] ?? 0;
	for (const [index, [from, to]] of WALLS.entries()) {
		const [[x0, z0], [x1, z1]] = [from, to];
		const length = Math.hypot(x1 - x0, z1 - z0);
		// The walls of the plan run on into the middles of the towers.
		const first = (halfOf(from) - 0.5) / length;
		const last = 1 - (halfOf(to) - 0.5) / length;
		const breach = 0.36 + random() * 0.28;
		const [left, right] = [2.2 + random() * 2.6, 2 + random() * 2.8];
		b.at(
			((x0 + x1) / 2) * k,
			0,
			((z0 + z1) / 2) * k,
			Math.atan2(z0 - z1, x1 - x0),
			() =>
				brokenWall(length * k, 1.5, (share) => {
					if (share < first || share > last) return 0;
					const away = Math.abs(share - breach);
					// Every other wall was breached down to its foot.
					const deep = index % 2 === 1 ? 0.4 : 1.7;
					const whole = share < breach ? left : right;
					return (
						mix(deep, whole, Math.min(1, Math.max(0, away * 5 - 0.35))) +
						random() * 0.7
					);
				}),
		);
	}

	const stumps = [3.4, 2.6, 4.9, 3.7, 5.9, 4.2, 2.4];
	for (const [index, [x, z, half]] of TOWER_PLACES.entries()) {
		const height = stumps[index] as number;
		// Two of the towers are square.
		const isSquare = index >= 5;
		const highest = random() * 2 * Math.PI;
		const rise = 1.9;
		b.at(x * k, 0, z * k, 0, () => {
			const radius = (half - 0.2) * k;
			if (isSquare) {
				const edge = 2 * radius - 0.6;
				for (let side = 0; side < 4; side++) {
					b.at(0, 0, 0, (side * Math.PI) / 2, () =>
						b.at(0, 0, radius - 0.4, 0, () =>
							brokenWall(edge + 0.6, 0.8, (share) => {
								const part = (side + share - 0.5) * (Math.PI / 2);
								return (
									height +
									Math.cos(part - highest) * rise * 0.6 +
									random() * 0.6
								);
							}),
						),
					);
				}
				b.box([0, height / 2 - 1.2, 0], [edge, height, edge], DEBRIS);
				return;
			}
			const base = Math.max(1, height - rise * 0.6);
			b.round(
				[0, -FOUNDATION, 0],
				FOUNDATION + base,
				radius * 1.12,
				radius,
				16,
				RUBBLE,
				DEBRIS,
			);
			const pieces = 14;
			const wide = 2 * radius * Math.tan(Math.PI / pieces) + 0.03;
			for (let i = 0; i < pieces; i++) {
				const angle = (2 * Math.PI * i) / pieces;
				const top =
					height + Math.cos(angle - highest) * rise * 0.6 + random() * 0.7;
				if (top <= base + 0.1) continue;
				b.at(
					Math.sin(angle) * (radius - 0.42),
					0,
					Math.cos(angle) * (radius - 0.42),
					angle,
					() =>
						b.box([0, (base + top) / 2, 0], [wide, top - base, 0.84], RUBBLE, {
							open: true,
						}),
				);
			}
		});
	}

	/** Four walls around a room without a roof. */
	const shell = (
		x: number,
		z: number,
		width: number,
		depth: number,
		heights: readonly [number, number, number, number],
	): void => {
		b.at(x * k, 0, z * k, 0, () => {
			for (const [side, height] of heights.entries()) {
				const across = side % 2 === 0;
				const length = (across ? width : depth) * k;
				const out = ((across ? depth : width) * k) / 2 - 0.45;
				const next = heights[(side + 1) % 4] as number;
				const last = heights[(side + 3) % 4] as number;
				b.at(0, 0, 0, (side * Math.PI) / 2, () =>
					b.at(0, 0, out, 0, () =>
						brokenWall(length, 0.9, (share) => {
							// Corners stand longest.
							const corner = Math.abs(share - 0.5) * 2;
							const beside = (height + (share < 0.5 ? last : next)) / 2;
							return mix(height * 0.72, beside, corner ** 2) + random() * 0.7;
						}),
					),
				);
			}
		});
	};
	shell(-4.9, -5.6, 6.6, 6.6, [2.6, 4.6, 7, 6.2]);
	shell(5.4, -6.9, 9.8, 5.8, [1.6, 3.1, 4.4, 2.8]);

	// Both flanks of the gate still stand, the vault between them fell.
	for (const [side, height] of [
		[-1, 4.6],
		[1, 3],
	] as const) {
		b.at(side * 2.5 * k, 0, 12.7 * k, 0, () => {
			for (const z of [-1.25, 0, 1.25]) {
				b.at(0, 0, z * k, 0, () =>
					brokenWall(1.6 * k, 1.27 * k, () => height + random() * 0.9),
				);
			}
		});
	}

	for (const [x, z, radius] of ASHES) {
		// Thin flakes instead of one even disc.
		for (let i = 0; i < 46; i++) {
			const angle = i * 2.4 + random();
			const out = radius * Math.sqrt((i + random()) / 46);
			const edge = 0.5 + random() * 0.9;
			b.box(
				[
					(x + Math.sin(angle) * out) * k,
					0.02 + random() * 0.05,
					(z + Math.cos(angle) * out) * k,
				],
				[edge * 1.4, 0.1, edge],
				ASH,
				{ turn: [0, random() * 3, 0], taper: 0.7 },
			);
		}
	}
	for (const [index, [x, z, radius, height]] of HEAPS.entries()) {
		b.lathe(
			SLOPE.map(([wide, high]) => ({
				y: high * height,
				x: x * k,
				z: z * k,
				rx: radius * wide * k,
				rz: radius * wide * k,
				surface: DUST,
			})),
			9 + (index % 3),
		);
		const stones = Math.round(radius * radius * 7);
		for (let i = 0; i < stones; i++) {
			// Spread evenly over the heap, a few rolled away from it.
			const angle = i * 2.4 + random();
			const out = radius * 1.18 * Math.sqrt((i + random()) / stones);
			const share = Math.max(0, 1 - out / radius);
			const edge = 0.32 + random() * 0.5;
			b.box(
				[
					(x + Math.sin(angle) * out) * k,
					height * slopeAt(share) + edge * 0.12,
					(z + Math.cos(angle) * out) * k,
				],
				[edge * 1.3, edge, edge],
				STONE,
				{ turn: [random() * 0.7, random() * 3, random() * 0.7], taper: 0.8 },
			);
		}
	}
	if (withBeams) {
		for (const { from, to } of castleRuinBeams(size)) {
			b.bar(from, to, BEAM * 1.2, 4, CHARRED);
		}
	}
	return b.build();
}
