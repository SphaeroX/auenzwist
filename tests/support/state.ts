/** Small game states for tests of the interface. */
import {
	BUILDINGS,
	type BuildingDefinition,
	type BuildingKind,
	type BuildingState,
	type Definitions,
	type GameMap,
	type Good,
	type Goods,
	type PlayerState,
	type Snapshot,
	type SquadState,
	TERRAINS,
	TROOPS,
} from "../../src/sim/protocol";

export const goods = (part: Partial<Goods> = {}): Goods => ({
	wood: 0,
	stone: 0,
	iron: 0,
	food: 0,
	coins: 0,
	...part,
});

const COSTS: Record<BuildingKind, Partial<Goods>> = {
	castle: {},
	house: { wood: 40 },
	woodcutter: { wood: 20 },
	quarry: { wood: 40 },
	ironMine: { wood: 60, stone: 20 },
	fisher: { wood: 30 },
	garden: { wood: 25 },
	storehouse: { wood: 60, stone: 30 },
	tavern: { wood: 70, stone: 20 },
	barracks: { wood: 80, stone: 60 },
	tower: { wood: 30, stone: 90 },
	dairy: { wood: 40, stone: 15 },
	well: { wood: 10, stone: 20 },
	green: { wood: 30, coins: 10 },
	grainField: { wood: 20 },
	flaxField: { wood: 20 },
	mill: { wood: 80, stone: 40 },
	bakery: { wood: 40, stone: 20 },
	weaver: { wood: 40, stone: 20 },
	smithy: { wood: 40, stone: 30 },
	market: { wood: 30, stone: 20 },
	landing: { wood: 30, stone: 10 },
};

const PRODUCES: Partial<Record<BuildingKind, Good>> = {
	woodcutter: "wood",
	quarry: "stone",
	ironMine: "iron",
	fisher: "food",
	garden: "food",
};

const definition = (kind: BuildingKind): BuildingDefinition => ({
	kind,
	size: kind === "castle" ? 6 : 2,
	cost: goods(COSTS[kind]),
	buildSeconds: 12,
	workers: PRODUCES[kind] ? 3 : 0,
	hp: 400,
	housing: kind === "house" ? 8 : kind === "castle" ? 12 : 0,
	storage: kind === "storehouse" ? 150 : kind === "castle" ? 300 : 0,
	produces: PRODUCES[kind] ?? null,
	perMinute: PRODUCES[kind] ? 12 : 0,
});

export const definitions: Definitions = {
	buildings: BUILDINGS.map(definition),
	troops: TROOPS.map((kind, i) => ({
		kind,
		cost: goods([{ wood: 20, coins: 20 }, { wood: 40 }, { iron: 40 }][i]),
		trainSeconds: 20,
		figures: 12,
		hp: 100,
		rangeTiles: kind === "archer" ? 7 : 1,
		tilesPerSecond: 1,
	})),
};

export const player = (part: Partial<PlayerState> = {}): PlayerState => ({
	goods: goods({ wood: 200, stone: 100, food: 80, coins: 100 }),
	residents: 12,
	housing: 20,
	freeWorkers: 6,
	mood: 60,
	moodFlags: 0,
	soldiers: 0,
	storage: 300,
	fallen: 0,
	coinsEarned: 0,
	foodUse: 6,
	...part,
});

export const building = (part: Partial<BuildingState> = {}): BuildingState => ({
	id: 10,
	kind: "woodcutter",
	owner: 0,
	x: 20,
	y: 20,
	rotation: 0,
	hp: 400,
	maxHp: 400,
	progress: 1,
	workers: 3,
	maxWorkers: 3,
	priority: false,
	stall: "none",
	training: null,
	trainingProgress: 0,
	queue: 0,
	output: 12,
	...part,
});

export const squad = (part: Partial<SquadState> = {}): SquadState => ({
	id: 50,
	owner: 0,
	kind: "spearman",
	x: 22,
	y: 24,
	figures: 12,
	maxFigures: 12,
	health: 1,
	morale: 80,
	order: "idle",
	targetX: 22,
	targetY: 24,
	formation: "line",
	...part,
});

export const castles = [
	building({ id: 1, kind: "castle", x: 10, y: 60 }),
	building({ id: 2, kind: "castle", owner: 1, x: 80, y: 30 }),
];

export const snapshot = (part: Partial<Snapshot> = {}): Snapshot => ({
	tick: 0,
	winner: null,
	feudTick: null,
	players: [player(), player()],
	buildings: castles,
	squads: [],
	figures: new Int32Array(),
	figureCount: 0,
	projectiles: new Int32Array(),
	projectileCount: 0,
	events: [],
	...part,
});

/** 96 x 96 tiles with a winding river, a bridge, two fords, woods and rocks. */
export function createMap(): GameMap {
	const size = 96;
	const id = (name: (typeof TERRAINS)[number]) => TERRAINS.indexOf(name);
	const terrain = new Uint8Array(size * size);
	for (let y = 0; y < size; y++) {
		const middle = 48 + 7 * Math.sin(y / 13);
		for (let x = 0; x < size; x++) {
			const river = Math.abs(x - middle) < 4;
			const mirrored = x < 48 ? x : 95 - x;
			const wood = Math.hypot(mirrored - 28, (y % 48) - 14) < 8;
			const rock = Math.hypot(mirrored - 10, y - 36) < 4;
			const ore = Math.hypot(mirrored - 22, y - 80) < 3;
			const crossing =
				y === 47 || y === 48
					? id("bridge")
					: Math.abs(y - 14) < 2 || Math.abs(y - 80) < 2
						? id("ford")
						: id("water");
			terrain[y * size + x] = river
				? crossing
				: wood
					? id("forest")
					: rock
						? id("stone")
						: ore
							? id("iron")
							: id("grass");
		}
	}
	return {
		width: size,
		height: size,
		terrain,
		heights: new Float32Array((size + 1) ** 2).fill(1),
		castles: castles.map(({ x, y }) => ({ x, y })),
	};
}
