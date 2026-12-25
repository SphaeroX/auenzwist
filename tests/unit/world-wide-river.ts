import {
	type BuildingKind,
	type BuildingState,
	type GameMap,
	TERRAINS,
} from "../../src/sim/protocol";

const SIZE = 96;

/** Land as the simulation draws it: a river of six tiles, a bridge, two fords, two castles. */
export function wideRiverMap(): GameMap {
	const terrain = new Uint8Array(SIZE * SIZE);
	const middle = SIZE / 2;
	for (let y = 0; y < SIZE; y++) {
		let kind = TERRAINS.indexOf("water");
		if (y === 47 || y === 48) kind = TERRAINS.indexOf("bridge");
		if ((y >= 12 && y < 16) || (y >= 80 && y < 84)) {
			kind = TERRAINS.indexOf("ford");
		}
		for (let x = middle - 3; x < middle + 3; x++) terrain[y * SIZE + x] = kind;
	}
	const heights = new Float32Array((SIZE + 1) ** 2);
	for (let y = 0; y <= SIZE; y++) {
		for (let x = 0; x <= SIZE; x++) {
			const inside = 3 - Math.abs(x - middle);
			const ford = (y >= 12 && y <= 16) || (y >= 80 && y <= 84);
			const depth = Math.min(2, 0.2 + 0.55 * inside);
			heights[y * (SIZE + 1) + x] =
				inside >= 0
					? -(ford ? Math.min(0.3, depth) : depth)
					: 0.4 + Math.min(1.6, -inside * 0.25);
		}
	}
	return {
		width: SIZE,
		height: SIZE,
		terrain,
		heights,
		castles: [
			{ x: 18, y: 42 },
			{ x: 70, y: 46 },
		],
	};
}

export function buildingAt(
	kind: BuildingKind,
	x: number,
	y: number,
	id = 1,
	owner = 0,
): BuildingState {
	return {
		id,
		kind,
		owner,
		x,
		y,
		rotation: 0,
		hp: 100,
		maxHp: 100,
		progress: 1,
		workers: 0,
		maxWorkers: 0,
		priority: false,
		stall: "none",
		training: null,
		trainingProgress: 0,
		queue: 0,
		output: 0,
	};
}
