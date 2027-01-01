/** Field camp: three tents around a fire and the banner of the house. Front to +z. */

import type { Architect } from "./building-models";
import * as part from "./building-parts";
import type { ModelBuilder, Surface, Vec3 } from "./model-builder";

const { HOUSE_CLOTH, LINEN, OAK, OAK_DARK } = part;

const ROPE: Surface = { layer: "plain", color: [0.66, 0.57, 0.4] };
const FLAME: Surface = { layer: "plain", color: [1.5, 0.72, 0.2] };
const ASH: Surface = { layer: "earth", color: [0.3, 0.27, 0.24] };

/** Share of the height that carries the colour of the house. */
const BAND = 0.26;

interface Tent {
	/** Half the width at the ground, half the length of the ridge, height. */
	half: number;
	long: number;
	high: number;
}

/** Ridge along z, open to +z. */
function tent(b: ModelBuilder, { half, long, high }: Tent): void {
	const steep = Math.hypot(half, high);
	for (const side of [-1, 1]) {
		const at = (share: number, z: number): Vec3 => [
			side * half * (1 - share),
			share * high,
			z,
		];
		const strip = (from: number, to: number, surface: Surface) => {
			const points = [
				at(from, long),
				at(from, -long),
				at(to, -long),
				at(to, long),
			];
			const uv = [
				[0, from * steep],
				[2 * long, from * steep],
				[2 * long, to * steep],
				[0, to * steep],
			] as const;
			b.polygon(
				side > 0 ? points : points.toReversed(),
				surface,
				side > 0 ? uv : uv.toReversed(),
			);
		};
		// Slopes leave no gap below.
		strip(-0.12, BAND, HOUSE_CLOTH);
		strip(BAND, 1, LINEN);
		// The flaps are thrown back to both sides.
		const flap: Vec3[] = [
			[side * half, 0, long],
			[0, high, long],
			[side * half * 0.42, 0, long + 0.06],
		];
		b.polygon(side > 0 ? flap : flap.toReversed(), LINEN, [
			[0, 0],
			[half, high],
			[half * 0.6, 0],
		]);
	}
	const gable = (z: number, surface: Surface, turn: number) =>
		b.polygon(
			[
				[-half * turn, 0, z],
				[half * turn, 0, z],
				[0, high, z],
			],
			surface,
			[
				[0, 0],
				[2 * half, 0],
				[half, high],
			],
		);
	gable(-long, LINEN, -1);
	gable(long - 0.05, part.DARK, 1);

	b.bar([0, high, -long - 0.25], [0, high, long + 0.25], 0.06, 5, OAK_DARK);
	b.bar([0, -0.3, long + 0.08], [0, high + 0.2, long + 0.08], 0.06, 5, OAK);
	b.bar([0, -0.3, -long - 0.08], [0, high + 0.2, -long - 0.08], 0.06, 5, OAK);
	for (const side of [-1, 1]) {
		for (const z of [-long * 0.7, long * 0.7]) {
			const peg = side * (half + 0.45);
			b.bar([side * half * 0.5, high * 0.5, z], [peg, 0.05, z], 0.018, 3, ROPE);
			b.bar([peg, -0.2, z], [peg, 0.22, z], 0.035, 4, OAK_DARK);
		}
	}
}

/** Ring of stones with a kettle above the embers. */
function fireplace(b: ModelBuilder): void {
	b.round([0, -0.1, 0], 0.16, 0.5, 0.46, 9, ASH);
	for (let i = 0; i < 9; i++) {
		const angle = (i / 9) * 2 * Math.PI;
		b.box(
			[Math.sin(angle) * 0.56, 0.06, Math.cos(angle) * 0.56],
			[0.26, 0.24, 0.2],
			part.ROCK,
			{ turn: [0, angle, 0], taper: 0.7 },
		);
	}
	for (let i = 0; i < 4; i++) {
		const angle = (i / 4) * 2 * Math.PI + 0.4;
		const [x, z] = [Math.sin(angle) * 0.34, Math.cos(angle) * 0.34];
		b.bar([x, 0.04, z], [-x * 0.15, 0.42, -z * 0.15], 0.05, 5, OAK_DARK);
	}
	b.round([0, 0.06, 0], 0.44, 0.17, 0, 6, FLAME, null);
	for (const side of [-0.85, 0.85]) {
		b.bar([side, -0.2, 0], [side, 1.45, 0], 0.045, 5, OAK);
	}
	b.bar([-1, 1.4, 0], [1, 1.4, 0], 0.04, 5, OAK);
	b.bar([0, 0.95, 0], [0, 1.4, 0], 0.015, 3, part.IRON);
	b.round([0, 0.62, 0], 0.34, 0.16, 0.25, 8, part.IRON);
}

export const camp: Architect = (b, s, extras) => {
	const k = s / 8;
	b.at(-0.2 * k, 0, -1.75 * k, 0.06, () =>
		tent(b, { half: 1.25 * k, long: 1.45 * k, high: 2.9 }),
	);
	b.at(-2.25 * k, 0, 0.85 * k, 0.95, () =>
		tent(b, { half: 0.95 * k, long: 1.15 * k, high: 2.2 }),
	);
	b.at(2.3 * k, 0, 0.45 * k, -0.8, () =>
		tent(b, { half: 0.95 * k, long: 1.15 * k, high: 2.25 }),
	);
	b.at(0.1 * k, 0, 1.95 * k, 0.15, () => fireplace(b));
	extras.smoke.push([0.1 * k, 1, 1.95 * k]);
	for (const [x, y, z] of [
		[-0.2, 2.9, -1.75],
		[-2.25, 2.2, 0.85],
		[2.3, 2.25, 0.45],
	] as const) {
		extras.fires.push([x * k, y, z * k]);
	}
	part.barrel(b, 2.7 * k, -2.5 * k);
	part.crate(b, 1.95 * k, -2.75 * k, 0.6, 0.3);
	part.barrel(b, 2.9 * k, -1.75 * k);
	const [x, z, top] = [1.45 * k, -2.1 * k, 6.2];
	b.bar([x, -0.5, z], [x, top, z], 0.07, 5, OAK_DARK);
	extras.flags.push([x, top - 0.15, z]);
};
