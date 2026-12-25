import {
	FIGURE,
	type GameMap,
	type Snapshot,
	TERRAINS,
	type Terrain,
	UNITS_PER_TILE,
} from "../../src/sim/protocol";

/** Meadow on height 1 m with a river of three tiles along the middle column. */
export function riverMap(size = 24): GameMap {
	const terrain = new Uint8Array(size * size);
	const heights = new Float32Array((size + 1) * (size + 1)).fill(1);
	const middle = size / 2;
	for (let y = 0; y < size; y++) {
		for (let x = middle - 1; x <= middle + 1; x++) {
			let kind: Terrain = "water";
			if (y === 6) kind = "bridge";
			if (y === 16) kind = "ford";
			terrain[y * size + x] = TERRAINS.indexOf(kind);
		}
	}
	for (let y = 0; y <= size; y++) {
		for (let x = middle; x <= middle + 1; x++) {
			heights[y * (size + 1) + x] = -1.5;
		}
	}
	return {
		width: size,
		height: size,
		terrain,
		heights,
		castles: [
			{ x: 1, y: 1 },
			{ x: size - 6, y: size - 6 },
		],
	};
}

export interface FakeFigure {
	id: number;
	x: number;
	y: number;
	owner?: number;
	troop?: number;
	heading?: number;
	activity?: number;
	carries?: number;
	squad?: number;
}

export function snapshotOf(
	tick: number,
	figures: readonly FakeFigure[],
	rest: Partial<Snapshot> = {},
): Snapshot {
	const data = new Int32Array(figures.length * FIGURE.stride);
	for (const [index, figure] of figures.entries()) {
		data.set(
			[
				figure.id,
				figure.owner ?? 0,
				figure.troop ?? 0,
				Math.round(figure.x * UNITS_PER_TILE),
				Math.round(figure.y * UNITS_PER_TILE),
				figure.heading ?? 0,
				figure.activity ?? 0,
				figure.carries ?? -1,
				figure.squad ?? 1,
			],
			index * FIGURE.stride,
		);
	}
	return {
		tick,
		winner: null,
		feudTick: null,
		players: [],
		buildings: [],
		squads: [],
		figures: data,
		figureCount: figures.length,
		projectiles: new Int32Array(0),
		projectileCount: 0,
		events: [],
		...rest,
	};
}
