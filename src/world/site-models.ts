/** Scaffold around a building site, heap of a destroyed building, arrow in flight. */

import { METERS_PER_TILE } from "../sim/protocol";
import { ModelBuilder, type ModelMesh, type Surface } from "./model-builder";
import { createRandom } from "./noise";

const POLE: Surface = { layer: "oak", color: [1.25, 1.2, 1.1] };
const BOARD: Surface = { layer: "planks", color: [1.2, 1.15, 1.05] };
export const STONE: Surface = { layer: "rubble" };
export const CHARRED: Surface = { layer: "oak", color: [0.4, 0.36, 0.34] };

/** Height of one storey of the scaffold in metres. */
const STOREY = 2.3;

/** Reaches up to `height`; the material shows only what stands already. */
export function scaffoldModel(size: number, height: number): ModelMesh {
	const b = new ModelBuilder(false);
	const half = (size * METERS_PER_TILE) / 2 - 0.35;
	const storeys = Math.max(1, Math.ceil(height / STOREY));
	const top = storeys * STOREY + 0.9;
	const bays = size;
	for (let side = 0; side < 4; side++) {
		b.at(0, 0, 0, (side * Math.PI) / 2, () => {
			for (let i = 0; i < bays; i++) {
				const x = -half + (i / bays) * 2 * half;
				for (const z of [half, half - 0.9]) {
					b.bar([x, -1, z], [x, top, z], 0.07, 5, POLE);
				}
			}
			for (let storey = 1; storey <= storeys; storey++) {
				const y = storey * STOREY;
				b.bar([-half, y - 0.1, half], [half, y - 0.1, half], 0.055, 4, POLE);
				b.box([0, y, half - 0.45], [2 * half, 0.07, 0.85], BOARD);
				b.bar([-half, y + 0.8, half], [half, y + 0.8, half], 0.04, 4, POLE);
			}
			b.bar(
				[-half, 0, half + 0.05],
				[half * 0.3, top * 0.7, half + 0.05],
				0.045,
				4,
				POLE,
			);
		});
	}
	// Building material that lies ready.
	for (let i = 0; i < 5; i++) {
		b.bar(
			[-half + 1.4, 0.15 + (i > 2 ? 0.26 : 0), -half + 1.4 + (i % 3) * 0.3],
			[half * 0.4, 0.15 + (i > 2 ? 0.26 : 0), -half + 1.4 + (i % 3) * 0.3],
			0.14,
			6,
			POLE,
		);
	}
	for (let i = 0; i < 6; i++) {
		b.box(
			[half - 1.6 + (i % 3) * 0.5, 0.2 + (i > 2 ? 0.38 : 0), half - 1.7],
			[0.46, 0.36, 0.5],
			STONE,
		);
	}
	return b.build();
}

export function rubbleModel(size: number): ModelMesh {
	const b = new ModelBuilder(false);
	const random = createRandom(size * 13);
	const half = (size * METERS_PER_TILE) / 2 - 0.8;
	const spot = (): [number, number] => [
		(random() * 2 - 1) * half,
		(random() * 2 - 1) * half,
	];
	for (const side of [-1, 1]) {
		b.box(
			[side * half, 0.2, -0.1 * half],
			[0.6, 1.9 + side * 0.5, half * 1.5],
			STONE,
			{
				taper: 0.9,
			},
		);
		b.box(
			[side * half * 0.2, 0.1, side * half],
			[half * 1.1, 1.5, 0.6],
			STONE,
			{
				taper: 0.9,
			},
		);
	}
	for (let i = 0; i < size * 16; i++) {
		const [x, z] = spot();
		const edge = 0.35 + random() * 0.75;
		b.box([x, edge * 0.2, z], [edge * 1.3, edge, edge], STONE, {
			turn: [random() * 0.8, random() * 3, random() * 0.8],
			taper: 0.75,
		});
	}
	for (let i = 0; i < size * 5; i++) {
		const [x, z] = spot();
		const length = 1.6 + random() * 2.4;
		// One end lies on the ground, the other one on the heap.
		const lean = random() * 0.38;
		b.box(
			[x * 0.7, 0.14 + (Math.sin(lean) * length) / 2, z * 0.7],
			[0.22, 0.24, length],
			CHARRED,
			{ turn: [lean, random() * 6, 0] },
		);
	}
	return b.build();
}

/** Beside a way that is being built. */
export function pegModel(): ModelMesh {
	const b = new ModelBuilder(false);
	b.bar([0, -0.4, 0], [0.03, 1.05, 0.02], 0.1, 5, POLE);
	return b.build();
}

/** From peg to peg: reaches from 0 to 1 along z and hangs down a little. */
export function cordModel(): ModelMesh {
	const b = new ModelBuilder(false);
	const hemp: Surface = { layer: "plain", color: [0.8, 0.7, 0.5] };
	const at = (share: number): [number, number, number] => [
		0,
		0.95 - 0.5 * share * (1 - share),
		share,
	];
	for (let i = 0; i < 4; i++) {
		b.bar(at(i / 4), at((i + 1) / 4), 0.045, 4, hemp);
	}
	return b.build();
}

/** Points to +z, 0.95 m long. The marks enlarge it when the eye is far away. */
export function arrowModel(): ModelMesh {
	const b = new ModelBuilder(false);
	b.box([0, 0, 0], [0.026, 0.026, 0.82], {
		layer: "plain",
		color: [0.62, 0.5, 0.34],
	});
	b.box([0, 0, 0.45], [0.06, 0.03, 0.12], {
		layer: "plain",
		color: [0.35, 0.36, 0.38],
	});
	for (const turn of [0, Math.PI / 2]) {
		b.box(
			[0, 0, -0.34],
			[0.11, 0.008, 0.18],
			{ layer: "plain", color: [0.95, 0.93, 0.88] },
			{ turn: [0, 0, turn] },
		);
	}
	return b.build();
}
