/** Trees, rocks and reeds. Leaves are real polygons, so shadows need no alpha test. */

import {
	cross,
	ModelBuilder,
	type ModelMesh,
	minus,
	type Surface,
	unit,
	type Vec3,
} from "./model-builder";
import { createRandom } from "./noise";

const BARK: Surface = { layer: "oak", color: [0.62, 0.66, 0.68] };
const LEAVES: Surface = { layer: "leaves", house: true };
const NEEDLES: Surface = { layer: "needles", house: true };
const BLADES: Surface = { layer: "plain", house: true };

/** Spruce of 10 m: drooping boughs in uneven tiers, ragged at the tips. */
export function coniferModel(detailed: boolean): ModelMesh {
	const b = new ModelBuilder(false);
	const random = createRandom(11);
	const height = 10;
	b.round([0, -0.5, 0], height * 0.7, 0.2, 0.06, detailed ? 6 : 4, BARK, null);
	const layers = detailed ? 16 : 6;
	const points = detailed ? 11 : 7;
	for (let layer = 0; layer < layers; layer++) {
		const share = layer / (layers - 1);
		const y = 1.25 + share * (height - 2.1);
		const radius =
			(2.15 * (1 - share) ** 0.85 + 0.2) * (0.88 + 0.24 * random());
		const rise = detailed ? 1 : 2;
		const turn = random() * 6;
		const shade = 0.66 + 0.5 * share;
		for (let i = 0; i < points; i++) {
			const angle = turn + ((i + 0.4 * random()) / points) * 2 * Math.PI;
			const reach = radius * (0.7 + 0.5 * random());
			const wide = (Math.PI / points) * 1.1;
			const at = (a: number, r: number, drop: number): Vec3 => [
				Math.sin(a) * r,
				y - drop,
				Math.cos(a) * r,
			];
			const top: Vec3 = [0, y + rise, 0];
			const tip = at(angle, reach, 0.12 + 0.3 * radius);
			const left = at(angle - wide, reach * 0.66, 0.05);
			const right = at(angle + wide, reach * 0.66, 0.05);
			const normal: Vec3 = [Math.sin(angle), 0.75, Math.cos(angle)];
			// The twigs of the texture run from the trunk to the tip.
			const u = random();
			b.card(
				[top, left, tip],
				normal,
				NEEDLES,
				shade * (0.8 + 0.25 * random()),
				[
					[u, reach],
					[u - 0.35, 0.5],
					[u, 0],
				],
			);
			b.card(
				[top, tip, right],
				normal,
				NEEDLES,
				shade * (0.92 + 0.25 * random()),
				[
					[u, reach],
					[u, 0],
					[u + 0.35, 0.5],
				],
			);
		}
	}
	return b.build();
}

/** Clumps of the crown: middle and radius. Together an uneven dome. */
const CROWN: readonly (readonly [number, number, number, number])[] = [
	[0.1, 6.0, 0, 1.45],
	[1.35, 5.15, 0.5, 1.3],
	[-1.25, 5.3, 0.55, 1.25],
	[0.25, 5.0, -1.4, 1.3],
	[-0.45, 4.5, 1.5, 1.2],
	[1.6, 3.95, -0.75, 1.05],
	[-1.7, 4.05, -0.6, 1.1],
	[1.05, 3.75, 1.45, 0.95],
];
const CROWN_FOOT = 2.8;
const CROWN_TOP = 7.4;

/** Oak or beech of 7.5 m: ragged leaf clusters on a dome of round clumps. */
export function broadleafModel(detailed: boolean): ModelMesh {
	const b = new ModelBuilder(false);
	const random = createRandom(23);
	b.round([0, -0.5, 0], 4, 0.27, 0.15, detailed ? 7 : 4, BARK, null);
	if (detailed) {
		for (const [x, y, z] of CROWN.slice(1)) {
			b.bar([0, 2.1, 0], [x * 0.8, y - 0.3, z * 0.8], 0.07, 4, BARK);
		}
	}
	const cards = detailed ? 36 : 10;
	const corners = detailed ? 7 : 5;
	const size = detailed ? 0.56 : 0.78;
	// Larger leaves from afar: small ones melt into one flat patch without gaps.
	const grain = detailed ? 1 : 0.42;
	for (const [cx, cy, cz, radius] of CROWN) {
		for (let i = 0; i < cards; i++) {
			// Evenly spread directions, without the underside.
			const up = 1 - (1.7 * (i + 0.5)) / cards;
			const around = i * 2.39996 + cx;
			const flat = Math.sqrt(Math.max(0, 1 - up * up));
			const out = unit([
				flat * Math.sin(around) + (random() - 0.5) * 0.4,
				up,
				flat * Math.cos(around) + (random() - 0.5) * 0.4,
			]);
			const loose = 0.84 + 0.22 * random();
			const center: Vec3 = [
				cx + out[0] * radius * loose,
				cy + out[1] * radius * loose * 0.9,
				cz + out[2] * radius * loose,
			];
			const tilt = unit([
				out[0] + (random() - 0.5) * 1.1,
				out[1] + (random() - 0.5) * 1.1,
				out[2] + (random() - 0.5) * 1.1,
			]);
			const side = unit([tilt[2] + 0.01, 0, -tilt[0]]);
			const over: Vec3 = [
				tilt[1] * side[2],
				tilt[2] * side[0] - tilt[0] * side[2],
				-tilt[1] * side[0],
			];
			const uv: [number, number][] = [];
			const from = random() * 3;
			const points = Array.from({ length: corners }, (_, k): Vec3 => {
				const angle = (k / corners) * 2 * Math.PI;
				const r = size * (k % 2 === 0 ? 1.2 : 0.62) * (0.75 + 0.5 * random());
				const [s, c] = [Math.sin(angle) * r, Math.cos(angle) * r];
				uv.push([from + c * grain, from + s * grain]);
				return [
					center[0] + side[0] * c + over[0] * s,
					center[1] + side[1] * c + over[1] * s,
					center[2] + side[2] * c + over[2] * s,
				];
			});
			// Light falls on the top of the crown and of every clump, the hollows stay dark.
			const height = (center[1] - CROWN_FOOT) / (CROWN_TOP - CROWN_FOOT);
			const shade =
				(0.62 + 0.5 * height) *
				(0.72 + 0.34 * (out[1] * 0.5 + 0.5)) *
				(0.95 + 0.2 * random());
			b.card(
				points,
				[
					out[0] + center[0] * 0.25,
					out[1] + 0.35 + height * 0.3,
					out[2] + center[2] * 0.25,
				],
				LEAVES,
				// Fewer cards hide the lit ones behind them, so the far tree is painted lighter.
				shade * (detailed ? 1.18 : 1.24),
				uv,
			);
		}
	}
	return b.build();
}

/** Low scrub of three uneven lobes, about 1 m high. */
export function bushModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const random = createRandom(31);
	for (const [cx, cz, radius] of [
		[0.1, 0, 0.72],
		[-0.62, 0.3, 0.48],
		[0.55, -0.5, 0.42],
	] as const) {
		for (let i = 0; i < 13; i++) {
			const angle = i * 2.4 + cx * 5;
			const up = (i % 7) / 6;
			const flat = Math.sqrt(1 - up * up * 0.9);
			const loose = radius * (0.8 + 0.4 * random());
			const c: Vec3 = [
				cx + Math.sin(angle) * flat * loose,
				up * loose * 1.05 + 0.08,
				cz + Math.cos(angle) * flat * loose,
			];
			const uv: [number, number][] = [];
			const points = Array.from({ length: 7 }, (_, k): Vec3 => {
				const a = (k / 7) * 2 * Math.PI;
				const r = radius * (k % 2 ? 0.5 : 1) * (0.6 + 0.45 * random());
				uv.push([i + Math.cos(a) * r, Math.sin(a) * r]);
				// The leaves lie on the round shape: upright at the side, flat on top.
				const [side, over] = [Math.cos(a) * r, Math.sin(a) * r];
				return [
					c[0] + side * Math.cos(angle) - over * up * Math.sin(angle),
					c[1] + over * flat,
					c[2] - side * Math.sin(angle) - over * up * Math.cos(angle),
				];
			});
			b.card(
				points,
				[Math.sin(angle) * flat, up + 0.4, Math.cos(angle) * flat],
				LEAVES,
				(0.85 + 0.45 * up) * (0.85 + 0.35 * random()),
				uv,
			);
		}
	}
	return b.build();
}

/** Boulder of about 1 m radius. */
export function rockModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const random = createRandom(3);
	const segments = 7;
	const rows = 3;
	const points = Array.from({ length: rows }, (_, j) =>
		Array.from({ length: segments }, (_, i): Vec3 => {
			const up = -0.35 + j * 0.55;
			const angle = ((i + (j % 2) * 0.5) / segments) * 2 * Math.PI;
			const r = 0.85 + 0.3 * random();
			return [
				Math.cos(up) * Math.sin(angle) * r,
				Math.sin(up) * r * 0.9,
				Math.cos(up) * Math.cos(angle) * r * 0.85,
			];
		}),
	);
	const top: Vec3 = [0.1, 0.86, -0.05];
	const at = (j: number, i: number): Vec3 =>
		(points[j] as Vec3[])[i % segments] as Vec3;
	const face = (p: Vec3, q: Vec3, r: Vec3): void => {
		const normal = cross(minus(q, p), minus(r, p));
		const outward =
			normal[0] * p[0] + normal[1] * (p[1] + 0.3) + normal[2] * p[2];
		b.polygon(outward > 0 ? [p, q, r] : [p, r, q], BLADES, [
			[p[0], p[2]],
			[q[0], q[2]],
			[r[0], r[2]],
		]);
	};
	for (let i = 0; i < segments; i++) {
		for (let j = 0; j < rows - 1; j++) {
			const shift = j % 2;
			face(at(j, i), at(j, i + 1), at(j + 1, i + shift));
			face(at(j + 1, i), at(j + 1, i + 1), at(j, i + 1 - shift));
		}
		face(at(rows - 1, i), at(rows - 1, i + 1), top);
	}
	return b.build();
}

/** Upright blades on a round or square spot, thin triangles that wave outwards. */
function blades(
	b: ModelBuilder,
	seed: number,
	count: number,
	place: (random: () => number) => readonly [x: number, z: number],
	height: readonly [number, number],
	width: number,
	lean: number,
): void {
	const random = createRandom(seed);
	for (let i = 0; i < count; i++) {
		const [x, z] = place(random);
		const angle = random() * 2 * Math.PI;
		const tall = height[0] + random() * (height[1] - height[0]);
		const bend = lean * random();
		const turn = (random() - 0.5) * 2;
		const [wx, wz] = [Math.cos(turn) * width, Math.sin(turn) * width];
		b.card(
			[
				[x - wx, -0.3, z - wz],
				[x + wx, -0.3, z + wz],
				[x + Math.sin(angle) * bend, tall, z + Math.cos(angle) * bend],
			],
			[0, 1, 0.25],
			BLADES,
			0.72 + 0.5 * random(),
		);
	}
}

/** Tuft of reed, up to 2 m high. */
export function reedModel(): ModelMesh {
	const b = new ModelBuilder(false);
	blades(
		b,
		8,
		22,
		(random) => {
			const angle = random() * 2 * Math.PI;
			const r = Math.sqrt(random()) * 0.75;
			return [Math.sin(angle) * r, Math.cos(angle) * r];
		},
		[0.9, 2],
		0.055,
		0.35,
	);
	return b.build();
}

/** Standing corn on a square metre, in two rows along x. */
export function cropModel(): ModelMesh {
	const b = new ModelBuilder(false);
	let index = 0;
	blades(
		b,
		5,
		18,
		(random) => {
			const row = index++ % 3;
			return [(random() - 0.5) * 1.3, (row - 1) * 0.38 + random() * 0.12];
		},
		[0.45, 0.8],
		0.11,
		0.2,
	);
	return b.build();
}
