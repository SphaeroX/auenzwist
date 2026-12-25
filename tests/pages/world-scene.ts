/** Invented land and states for the probe page: everything the view can show. */

import {
	ACTIVITIES,
	BUILDINGS,
	type BuildingKind,
	type BuildingState,
	type Definitions,
	FIGURE,
	type GameMap,
	type Goods,
	PROJECTILE,
	type Snapshot,
	type SquadState,
	TERRAINS,
	type Terrain,
	TROOPS,
	type TroopKind,
	UNITS_PER_TILE,
} from "../../src/sim/protocol";
import { fractalNoise, smoothstep } from "../../src/world/noise";

const SIZE = 96;
const NOTHING: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
/** Edge length of the castle in tiles; `castle=4` in the address shows that of the rules. */
const CASTLE = Number(new URLSearchParams(location.search).get("castle") ?? 8);
/** A smaller castle stands in the middle of the same place. */
const INSET = Math.floor((8 - CASTLE) / 2);
const SIZES: Partial<Record<BuildingKind, number>> = {
	castle: CASTLE,
	garden: 3,
	storehouse: 3,
	barracks: 3,
};

export const definitions: Definitions = {
	buildings: BUILDINGS.map((kind) => ({
		kind,
		size: SIZES[kind] ?? 2,
		cost: NOTHING,
		buildSeconds: 20,
		workers: 2,
		hp: 400,
		housing: 0,
		storage: 0,
		produces: null,
		perMinute: 0,
	})),
	troops: TROOPS.map((kind) => ({
		kind,
		cost: NOTHING,
		trainSeconds: 20,
		figures: 8,
		hp: 60,
		rangeTiles: 1,
		tilesPerSecond: 1,
	})),
};

const riverAt = (y: number): number =>
	48 + 7 * Math.sin((y - 48) / 12) + 1.2 * Math.sin((y - 48) / 4.3);

export function createMap(): GameMap {
	const terrain = new Uint8Array(SIZE * SIZE);
	const put = (x: number, y: number, kind: Terrain): void => {
		if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) {
			terrain[y * SIZE + x] = TERRAINS.indexOf(kind);
		}
	};
	const patch = (
		cx: number,
		cy: number,
		radius: number,
		kind: Terrain,
	): void => {
		for (let y = -radius; y <= radius; y++) {
			for (let x = -radius; x <= radius; x++) {
				if (x * x + y * y <= radius * radius + 1) put(cx + x, cy + y, kind);
			}
		}
	};
	for (let y = 0; y < SIZE; y++) {
		for (let x = 0; x < SIZE; x++) {
			const away = Math.min(
				Math.hypot(x - 28, y - 40),
				Math.hypot(x - 68, y - 58),
			);
			if (fractalNoise(x * 0.11, y * 0.11, 2) > 0.6 && away > 13)
				put(x, y, "forest");
		}
	}
	patch(17, 30, 3, "forest");
	patch(20, 50, 3, "forest");
	patch(30, 27, 2, "stone");
	patch(15, 41, 2, "iron");
	for (let y = 0; y < SIZE; y++) {
		const middle = riverAt(y);
		for (let x = 0; x < SIZE; x++) {
			if (Math.abs(x + 0.5 - middle) >= 3) continue;
			const ford = (y >= 12 && y < 16) || (y >= 80 && y < 84);
			put(x, y, y === 47 || y === 48 ? "bridge" : ford ? "ford" : "water");
		}
	}
	const wet = (x: number, y: number): boolean => {
		const kind = TERRAINS[terrain[y * SIZE + x] as number];
		return kind === "water" || kind === "ford" || kind === "bridge";
	};
	const heights = new Float32Array((SIZE + 1) ** 2);
	for (let y = 0; y <= SIZE; y++) {
		for (let x = 0; x <= SIZE; x++) {
			let near = 9;
			let deep = 9;
			for (let dy = -6; dy <= 6; dy++) {
				for (let dx = -6; dx <= 6; dx++) {
					const tx = Math.min(SIZE - 1, Math.max(0, x + dx));
					const ty = Math.min(SIZE - 1, Math.max(0, y + dy));
					const far = Math.max(Math.abs(dx + 0.5), Math.abs(dy + 0.5)) - 0.5;
					if (wet(tx, ty)) near = Math.min(near, far);
					else deep = Math.min(deep, far);
				}
			}
			const castle = Math.min(
				Math.hypot(x - 28, y - 40),
				Math.hypot(x - 68, y - 58),
			);
			const hills = fractalNoise(x / 14 + 7, y / 14 + 7, 2) * 6.8;
			heights[y * (SIZE + 1) + x] =
				near === 0
					? -Math.min(2, 0.2 + 0.55 * deep)
					: 0.3 +
						Math.min(1.7, near * 0.22) +
						hills * smoothstep(6, 13, castle) * smoothstep(2, 10, near + 1);
		}
	}
	return {
		width: SIZE,
		height: SIZE,
		terrain,
		heights,
		castles: [
			{ x: 22 + INSET, y: 34 + INSET },
			{ x: 62 + INSET, y: 52 + INSET },
		],
	};
}

function building(
	id: number,
	kind: BuildingKind,
	x: number,
	y: number,
	rest: Partial<BuildingState> = {},
): BuildingState {
	return {
		id,
		kind,
		owner: 0,
		x,
		y,
		rotation: 0,
		hp: 400,
		maxHp: 400,
		progress: 1,
		workers: 2,
		maxWorkers: 2,
		priority: false,
		stall: "none",
		training: null,
		trainingProgress: 0,
		queue: 0,
		output: 0,
		...rest,
	};
}

/** Tile west of the river in a row. */
const shore = (y: number, size: number): number =>
	Math.floor(Math.min(riverAt(y), riverAt(y + size))) - 3 - size;

export const buildings: BuildingState[] = [
	building(1, "castle", 22 + INSET, 34 + INSET),
	building(2, "house", 32, 43),
	building(3, "house", 35, 43),
	building(4, "house", 32, 46, { rotation: 1 }),
	building(5, "tavern", 35, 46),
	building(6, "storehouse", 31, 34),
	building(7, "barracks", 21, 42, { training: "archer", queue: 1 }),
	building(8, "garden", 26, 45),
	building(9, "woodcutter", 17, 32),
	building(10, "quarry", 27, 30),
	building(11, "ironMine", 18, 39),
	building(12, "fisher", shore(41, 2), 41),
	building(13, "tower", 38, 49),
	building(14, "house", 38, 43, { progress: 0.35 }),
	building(15, "tower", 36, 38, { progress: 0.7 }),
	building(16, "barracks", 30, 50, { progress: 0.08 }),
	building(17, "castle", 62 + INSET, 52 + INSET, { owner: 1 }),
	building(18, "house", 59, 61, { owner: 1, hp: 280 }),
	building(19, "house", 59, 53, { owner: 1, hp: 180 }),
	building(20, "storehouse", 58, 57, { owner: 1, hp: 80 }),
	building(21, "tower", 57, 50, { owner: 1 }),
	building(22, "barracks", 72, 60, { owner: 1 }),
	building(23, "house", 30, 42, { rotation: 3 }),
];

interface Troop {
	id: number;
	owner: number;
	kind: TroopKind;
	x: number;
	y: number;
	activity: (typeof ACTIVITIES)[number];
	health: number;
	heading: number;
}

const troops: Troop[] = [
	{
		id: 1,
		owner: 0,
		kind: "footKnight",
		x: 40,
		y: 45.5,
		activity: "stand",
		health: 1,
		heading: 160,
	},
	{
		id: 2,
		owner: 0,
		kind: "archer",
		x: 41,
		y: 51.5,
		activity: "shoot",
		health: 0.8,
		heading: 256,
	},
	{
		id: 3,
		owner: 0,
		kind: "spearman",
		x: 53.6,
		y: 47.6,
		activity: "fight",
		health: 0.55,
		heading: 256,
	},
	{
		id: 4,
		owner: 1,
		kind: "spearman",
		x: 55.5,
		y: 47.6,
		activity: "fight",
		health: 0.3,
		heading: 768,
	},
	{
		id: 5,
		owner: 1,
		kind: "archer",
		x: 60,
		y: 48,
		activity: "stand",
		health: 1,
		heading: 768,
	},
	{
		id: 6,
		owner: 1,
		kind: "footKnight",
		x: 63,
		y: 50.5,
		activity: "walk",
		health: 1,
		heading: 768,
	},
];

/** Carriers and workers walk in circles around these places. */
const WALKS = [
	[30.6, 45.4, 1.6, 0],
	[33.8, 41.6, 2.1, -1],
	[25.5, 43.6, 2.4, 3],
	[36.8, 41.8, 1.5, 1],
	[24.5, 36.5, 2.2, 2],
	[34, 48.8, 1.8, 4],
	[30.4, 37.4, 1.8, -1],
	[37.6, 46.4, 1.7, -1],
	[64.8, 55, 1.6, 0],
	[63.6, 59.5, 1.9, 3],
] as const;

/** Extra soldiers for measurements. */
export function createSnapshot(tick: number, crowd = 0): Snapshot {
	const figures: number[] = [];
	const figure = (
		id: number,
		owner: number,
		troop: number,
		x: number,
		y: number,
		heading: number,
		activity: (typeof ACTIVITIES)[number],
		carries = -1,
		squad = -1,
	): void => {
		figures.push(
			id,
			owner,
			troop,
			Math.round(x * UNITS_PER_TILE),
			Math.round(y * UNITS_PER_TILE),
			((Math.round(heading) % 1024) + 1024) % 1024,
			ACTIVITIES.indexOf(activity),
			carries,
			squad,
		);
	};
	const squads: SquadState[] = [];
	for (const { id, owner, kind, x, y, activity, health, heading } of troops) {
		const walked = activity === "walk" ? ((tick * 0.03) % 12) - 6 : 0;
		const angle = (heading / 512) * Math.PI;
		const cx = x + Math.sin(angle) * walked;
		const cy = y + Math.cos(angle) * walked;
		const count = Math.max(3, Math.round(8 * health));
		for (let i = 0; i < count; i++) {
			const across = ((i % 4) - 1.5) * 0.42;
			const back = Math.floor(i / 4) * 0.45;
			figure(
				id * 100 + i,
				owner,
				TROOPS.indexOf(kind),
				cx + Math.cos(angle) * across - Math.sin(angle) * back,
				cy - Math.sin(angle) * across - Math.cos(angle) * back,
				heading,
				activity,
				-1,
				id,
			);
		}
		squads.push({
			id,
			owner,
			kind,
			x: cx,
			y: cy,
			figures: count,
			maxFigures: 8,
			health,
			morale: 80,
			order: "idle",
			targetX: x,
			targetY: y,
			formation: "line",
		});
	}
	for (const [index, [x, y, radius, good]] of WALKS.entries()) {
		for (let i = 0; i < 2; i++) {
			const angle = (tick * 0.055) / radius + index + i * Math.PI;
			figure(
				2000 + index * 2 + i,
				x > 48 ? 1 : 0,
				-1,
				x + Math.sin(angle) * radius,
				y + Math.cos(angle) * radius,
				(angle / Math.PI) * 512 + 256,
				"walk",
				i === 0 ? good : -1,
			);
		}
	}
	for (const [index, [x, y]] of [
		[27.2, 32.4],
		[28.6, 32.5],
		[22.4, 35.5],
		[37.7, 45.3],
		[39.2, 45.3],
		[27.1, 48.3],
		[28.4, 48.2],
	].entries() as IterableIterator<[number, [number, number]]>) {
		figure(3000 + index, 0, -1, x, y, 512 + index * 40, "work");
	}
	for (let i = 0; i < crowd; i++) {
		const side = i % 2;
		figure(
			5000 + i,
			side,
			Math.floor(i / 2) % 3,
			(side ? 58 : 30) + (Math.floor(i / 2) % 20) * 0.5,
			53 + Math.floor(i / 40) * 0.6 - (side ? 9 : 0),
			side ? 768 : 256,
			"walk",
			-1,
			-1,
		);
	}
	const projectiles: number[] = [];
	for (let i = 0; i < 6; i++) {
		const progress = (tick * 0.06 + i / 6) % 1;
		const round = Math.floor(tick * 0.06 + i / 6);
		projectiles.push(
			i + round * 10,
			(41.4 + (i % 3) * 0.3) * UNITS_PER_TILE,
			(50.8 + i * 0.25) * UNITS_PER_TILE,
			55.5 * UNITS_PER_TILE,
			(47 + i * 0.25) * UNITS_PER_TILE,
			Math.round(progress * 1000),
		);
	}
	return {
		tick,
		winner: null,
		feudTick: null,
		players: [],
		buildings,
		squads,
		figures: Int32Array.from(figures),
		figureCount: figures.length / FIGURE.stride,
		projectiles: Int32Array.from(projectiles),
		projectileCount: projectiles.length / PROJECTILE.stride,
		events: [],
	};
}
