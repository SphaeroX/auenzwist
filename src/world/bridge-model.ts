/** Arched stone bridge along the deck on which the figures walk. Built in world metres. */

import { METERS_PER_TILE } from "../sim/protocol";
import { type Bridge, bridgeEnds, deckHeight, type Ground } from "./ground";
import {
	ModelBuilder,
	type ModelMesh,
	type Surface,
	type Vec3,
} from "./model-builder";
import { clamp } from "./noise";

const SEGMENTS = 32;
const PARAPET_WIDTH = 0.45;
const PARAPET_HEIGHT = 0.95;
/** Deck beyond both banks, so that the ramp runs into the ground. */
const RAMP = 3;
const ARCH_SPAN = 8;
const PIER = 1.7;
const BOTTOM = -2.6;

const STONE: Surface = { layer: "rubble", color: [1.2, 1.18, 1.14] };
const COPING: Surface = { layer: "plain", color: [0.86, 0.82, 0.73] };
const DECK: Surface = { layer: "cobble", color: [1.22, 1.18, 1.1] };

export function bridgeModel(ground: Ground, bridge: Bridge): ModelMesh {
	const { x0, y0, x1, y1, alongX } = bridge;
	const { from, to, length } = bridgeEnds(bridge, ground.bedAt);
	const width = (alongX ? y1 - y0 : x1 - x0) * METERS_PER_TILE - 0.3;
	const half = width / 2;
	const inner = half - PARAPET_WIDTH;
	const b = new ModelBuilder(false);

	/** Metres along the bridge to the height of the deck; ramps run on level. */
	const deck = (s: number): number =>
		s < 0
			? from + (s / RAMP) * 0.35
			: s > length
				? to - ((s - length) / RAMP) * 0.35
				: deckHeight(from, to, length, s / length);
	const arches = Math.max(1, Math.round(length / ARCH_SPAN));
	const field = length / arches;
	/** Lower edge of the wall: open under the arches, down to the bed at the piers. */
	const under = (s: number): number => {
		if (s <= 0 || s >= length) return BOTTOM;
		const u = ((s % field) / field) * 2 - 1;
		const reach = 1 - PIER / field;
		if (Math.abs(u) >= reach) return BOTTOM;
		const crown = deck((Math.floor(s / field) + 0.5) * field) - 0.55;
		return (
			-0.4 + (Math.max(0.5, crown) + 0.4) * Math.sqrt(1 - (u / reach) ** 2)
		);
	};

	// Local frame: s runs along +z, x to the side.
	const yaw = alongX ? Math.PI / 2 : 0;
	const originX = (alongX ? x0 : (x0 + x1) / 2) * METERS_PER_TILE;
	const originZ = (alongX ? (y0 + y1) / 2 : y0) * METERS_PER_TILE;
	b.at(originX, 0, originZ, yaw, () => {
		const stops: number[] = [-RAMP, -RAMP / 2];
		for (let i = 0; i <= SEGMENTS; i++) stops.push((i / SEGMENTS) * length);
		stops.push(length + RAMP / 2, length + RAMP);
		for (let i = 0; i < stops.length - 1; i++) {
			const s0 = stops[i] as number;
			const s1 = stops[i + 1] as number;
			const h0 = deck(s0);
			const h1 = deck(s1);
			const quad = (
				points: readonly [Vec3, Vec3, Vec3, Vec3],
				surface: Surface,
				uv: readonly (readonly [number, number])[],
			) => b.polygon(points, surface, uv);
			quad(
				[
					[-inner, h0, s0],
					[-inner, h1, s1],
					[inner, h1, s1],
					[inner, h0, s0],
				],
				DECK,
				[
					[-inner, s0],
					[-inner, s1],
					[inner, s1],
					[inner, s0],
				],
			);
			// Middle of the piece, so that the arch keeps its opening width.
			const low0 = Math.min(under(s0 + 1e-3), h0 - 0.3);
			const low1 = Math.min(under(s1 - 1e-3), h1 - 0.3);
			const top0 = h0 + PARAPET_HEIGHT;
			const top1 = h1 + PARAPET_HEIGHT;
			for (const side of [-1, 1]) {
				const out = side * half;
				const edge = side * inner;
				const flip = (
					a: Vec3,
					c: Vec3,
					d: Vec3,
					e: Vec3,
				): [Vec3, Vec3, Vec3, Vec3] => (side > 0 ? [a, c, d, e] : [e, d, c, a]);
				const flat = (
					a: [number, number],
					c: [number, number],
					d: [number, number],
					e: [number, number],
				) => (side > 0 ? [a, c, d, e] : [e, d, c, a]);
				quad(
					flip(
						[out, low0, s0],
						[out, top0, s0],
						[out, top1, s1],
						[out, low1, s1],
					),
					STONE,
					flat([s0, low0], [s0, top0], [s1, top1], [s1, low1]),
				);
				quad(
					flip(
						[edge, h1, s1],
						[edge, top1, s1],
						[edge, top0, s0],
						[edge, h0, s0],
					),
					STONE,
					flat([s1, h1], [s1, top1], [s0, top0], [s0, h0]),
				);
				const wide = side * (half + 0.07);
				const slim = side * (inner - 0.07);
				quad(
					flip(
						[slim, top1 + 0.1, s1],
						[wide, top1 + 0.1, s1],
						[wide, top0 + 0.1, s0],
						[slim, top0 + 0.1, s0],
					),
					COPING,
					flat([0, s1], [1, s1], [1, s0], [0, s0]),
				);
				for (const [x, sign] of [
					[wide, side],
					[slim, -side],
				] as const) {
					const face: [Vec3, Vec3, Vec3, Vec3] = [
						[x, top0 - 0.06, s0],
						[x, top0 + 0.1, s0],
						[x, top1 + 0.1, s1],
						[x, top1 - 0.06, s1],
					];
					quad(sign > 0 ? face : (face.reverse() as typeof face), COPING, [
						[s0, 0],
						[s0, 0.2],
						[s1, 0.2],
						[s1, 0],
					]);
				}
			}
			// Vault, seen from below and from the side.
			if (low0 > BOTTOM + 0.1 || low1 > BOTTOM + 0.1) {
				quad(
					[
						[half, low0, s0],
						[half, low1, s1],
						[-half, low1, s1],
						[-half, low0, s0],
					],
					{ layer: "rubble", color: [0.62, 0.6, 0.56] },
					[
						[0, s0],
						[0, s1],
						[width, s1],
						[width, s0],
					],
				);
			}
		}
		// Cutwaters in front of the piers.
		for (let pier = 1; pier < arches; pier++) {
			const s = pier * field;
			const top = clamp(deck(s) - 1.2, 0.6, 1.6);
			for (const side of [-1, 1]) {
				b.round(
					[side * (half - 0.1), BOTTOM, s],
					top - BOTTOM,
					1.05,
					0.95,
					6,
					STONE,
				);
				b.round([side * (half - 0.1), top, s], 0.6, 1.05, 0, 6, COPING);
			}
		}
		for (const s of [-RAMP, length + RAMP]) {
			for (const side of [-1, 1]) {
				b.box(
					[side * (half - PARAPET_WIDTH / 2), deck(s) + 0.1, s],
					[0.75, 2.6, 0.75],
					STONE,
				);
				b.box(
					[side * (half - PARAPET_WIDTH / 2), deck(s) + 1.45, s],
					[0.95, 0.18, 0.95],
					COPING,
				);
			}
		}
	});
	return b.build();
}
