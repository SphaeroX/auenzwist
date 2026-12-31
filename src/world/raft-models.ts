/** Raft with its steersman and what it carries. Metres, bow to +z, water line at height 0. */

import type { Ware } from "../sim/protocol";
import {
	barrel,
	IRON,
	LINEN,
	OAK,
	OAK_DARK,
	PLANKS,
	PLANKS_GREY,
	sack,
} from "./building-parts";
import { ModelBuilder, type ModelMesh, type Surface } from "./model-builder";

/** Top of the boards on which the cargo lies. */
export const DECK = 0.36;
const LOG: Surface = { layer: "oak", color: [1.16, 1.04, 0.88] };
const ROPE: Surface = { layer: "cloth", color: [0.62, 0.54, 0.38] };
const SKIN: Surface = { layer: "plain", color: [0.72, 0.52, 0.4] };
const HOSE: Surface = { layer: "cloth", color: [0.4, 0.33, 0.26] };
const FELT: Surface = { layer: "cloth", color: [0.34, 0.27, 0.2] };
const COAT: Surface = { layer: "cloth", house: true };
const STEEL: Surface = { layer: "plain", color: [0.6, 0.64, 0.68] };

export function raftModel(): ModelMesh {
	const b = new ModelBuilder(false);
	for (let i = 0; i < 8; i++) {
		const x = (i - 3.5) * 0.42;
		const long = 3.6 + ((i * 7) % 5) * 0.09;
		b.bar([x, 0.05, -long], [x, 0.05, long], 0.21, 7, OAK, LOG);
	}
	for (const z of [-2.9, -1, 1, 2.9]) {
		b.bar([-1.75, 0.28, z], [1.75, 0.28, z], 0.07, 5, OAK_DARK);
		for (const x of [-1.5, 0, 1.5]) {
			b.box([x, 0.3, z], [0.12, 0.17, 0.2], ROPE);
		}
	}
	b.box([0, DECK - 0.04, 0.1], [2.7, 0.07, 4.6], PLANKS_GREY);
	// Steering oar over the stern, on its fork.
	b.box([0, 0.6, -3.3], [0.14, 0.7, 0.14], OAK_DARK);
	b.bar([0.1, 1.45, -2.2], [-0.15, 0, -5.4], 0.05, 5, OAK);
	b.box([-0.18, -0.1, -5.7], [0.08, 0.34, 1], PLANKS);
	b.at(0.35, 0.3, -2.45, 0, () => {
		for (const side of [-0.11, 0.11]) {
			b.bar([side * 1.3, 0, 0.03], [side, 0.85, 0], 0.085, 6, HOSE);
		}
		b.round([0, 0.72, 0], 0.3, 0.27, 0.19, 7, COAT, null);
		b.round([0, 1, 0], 0.5, 0.19, 0.22, 7, COAT);
		b.bar([-0.2, 1.42, 0], [-0.26, 1.15, 0.3], 0.06, 5, COAT);
		b.bar([0.2, 1.42, 0], [0.02, 1.18, 0.32], 0.06, 5, COAT);
		b.round([0, 1.5, 0], 0.26, 0.11, 0.1, 7, SKIN);
		b.round([0, 1.7, 0], 0.04, 0.23, 0.21, 8, FELT);
		b.round([0, 1.73, 0], 0.14, 0.13, 0.08, 7, FELT);
	});
	return b.build();
}

/** Bale tied with rope. */
function bale(
	b: ModelBuilder,
	x: number,
	y: number,
	z: number,
	surface: Surface,
): void {
	b.box([x, y + 0.24, z], [0.75, 0.48, 0.6], surface);
	b.box([x, y + 0.24, z], [0.1, 0.5, 0.62], ROPE);
}

function sacks(b: ModelBuilder): void {
	for (const [x, z, y] of [
		[-0.75, -0.55, 0],
		[-0.05, -0.6, 0],
		[0.65, -0.5, 0],
		[-0.7, 0.1, 0],
		[0, 0.05, 0],
		[0.7, 0.15, 0],
		[-0.35, -0.25, 0.5],
		[0.35, -0.2, 0.5],
	] as const) {
		sack(b, x, z, DECK + y);
	}
}

/** One pile for ten pieces, its middle in the origin. */
export function cargoModel(ware: Ware): ModelMesh {
	const b = new ModelBuilder(false);
	const straw = (color: Surface["color"]): void => {
		const surface: Surface = { layer: "thatch", ...(color && { color }) };
		for (const [x, y] of [
			[-0.8, 0.24],
			[-0.27, 0.24],
			[0.27, 0.24],
			[0.8, 0.24],
			[-0.53, 0.66],
			[0, 0.66],
			[0.53, 0.66],
		] as const) {
			b.bar([x, DECK + y, -0.85], [x, DECK + y, 0.85], 0.25, 7, surface);
			b.bar([x, DECK + y, -0.05], [x, DECK + y, 0.05], 0.27, 7, ROPE);
		}
	};
	const builders: Partial<Record<Ware, () => void>> = {
		wood() {
			for (let row = 0; row < 3; row++) {
				for (let i = 0; i < 5 - row; i++) {
					const x = (i - (4 - row) / 2) * 0.42;
					const y = DECK + 0.2 + row * 0.35;
					b.bar([x, y, -1], [x, y, 1], 0.2, 7, OAK, LOG);
				}
			}
		},
		stone() {
			const block: Surface = { layer: "plain", color: [0.8, 0.75, 0.64] };
			for (const [x, y, z, turn] of [
				[-0.65, 0.22, -0.4, 0.05],
				[0.2, 0.22, -0.45, -0.08],
				[-0.5, 0.22, 0.4, 0.1],
				[0.5, 0.22, 0.35, -0.05],
				[-0.15, 0.66, 0, 0.12],
			] as const) {
				b.box([x, DECK + y, z], [0.78, 0.44, 0.6], block, {
					turn: [0, turn, 0],
				});
			}
		},
		iron() {
			const bars: Surface = { layer: "plain", color: [0.33, 0.34, 0.36] };
			for (let row = 0; row < 3; row++) {
				for (let i = 0; i < 5; i++) {
					const at = (i - 2) * 0.32;
					b.box(
						row % 2 === 0
							? [at, DECK + 0.08 + row * 0.16, 0]
							: [0, DECK + 0.08 + row * 0.16, at],
						row % 2 === 0 ? [0.17, 0.14, 1.7] : [1.7, 0.14, 0.17],
						bars,
					);
				}
			}
		},
		grain: () => straw([1.22, 1.06, 0.62]),
		flour() {
			sacks(b);
			b.box([0, DECK + 0.06, 0.75], [1.6, 0.1, 0.35], LINEN);
		},
		flax: () => straw([0.84, 0.92, 0.7]),
		cloth() {
			const dyes: readonly Surface[] = [
				{ layer: "cloth", color: [0.5, 0.19, 0.15] },
				LINEN,
				{ layer: "cloth", color: [0.24, 0.33, 0.47] },
				{ layer: "cloth", color: [0.66, 0.5, 0.24] },
			];
			for (const [i, [x, y, z]] of (
				[
					[-0.5, 0, -0.4],
					[0.45, 0, -0.38],
					[-0.45, 0, 0.38],
					[0.5, 0, 0.36],
					[0, 0.49, 0],
				] as const
			).entries()) {
				bale(b, x, DECK + y, z, dyes[i % dyes.length] as Surface);
			}
		},
		tools() {
			b.box([-0.45, DECK + 0.3, 0], [0.9, 0.6, 1.3], PLANKS);
			for (const x of [0.35, 0.6, 0.85]) {
				b.bar([x, DECK + 0.06, -0.8], [x, DECK + 0.06, 0.8], 0.04, 5, OAK);
				b.box([x, DECK + 0.09, 0.75], [0.3, 0.13, 0.13], IRON);
			}
			for (const z of [-0.35, 0, 0.35]) {
				b.bar(
					[-0.95, DECK + 0.66, z],
					[0.1, DECK + 0.66, z + 0.1],
					0.04,
					5,
					OAK,
				);
				b.box([0.12, DECK + 0.68, z + 0.1], [0.12, 0.13, 0.3], IRON);
			}
		},
		arms() {
			barrel(b, -0.6, -0.4, DECK);
			for (let i = 0; i < 6; i++) {
				const turn = i * 1.05;
				b.bar(
					[-0.6, DECK + 0.6, -0.4],
					[
						-0.6 + Math.sin(turn) * 0.25,
						DECK + 1.95,
						-0.4 + Math.cos(turn) * 0.25,
					],
					0.025,
					4,
					OAK,
				);
				b.round(
					[
						-0.6 + Math.sin(turn) * 0.25,
						DECK + 1.9,
						-0.4 + Math.cos(turn) * 0.25,
					],
					0.28,
					0.06,
					0,
					4,
					STEEL,
				);
			}
			b.box([0.45, DECK + 0.25, 0], [0.8, 0.5, 1.4], PLANKS);
			for (const z of [-0.35, 0.3]) {
				b.round([0.45, DECK + 0.5, z], 0.08, 0.3, 0.12, 10, STEEL);
			}
		},
	};
	(builders[ware] ?? (() => sacks(b)))();
	return b.build();
}
