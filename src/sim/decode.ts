/** Turns the integer buffers of the simulation into objects. Layouts: `protocol.ts`. */

import {
	ADVANCES,
	type Advance,
	type AdvanceRules,
	ALL_BUILDINGS,
	ALL_REASONS,
	ALL_TROOPS,
	ARROW,
	BASTION_REASONS,
	BASTIONS,
	type Bastions,
	BUILDING,
	BUILDING_DEFINITION_STRIDE,
	BUILDINGS,
	type BuildingDefinition,
	CAMPAIGN,
	CASTLE_SIDES,
	CAUSES,
	type Campaign,
	type CartRoute,
	COMMERCE,
	type Commerce,
	DEFINITION_HEADER,
	type Definitions,
	DISHES,
	EVENT,
	EVERY_BUILDING,
	FEUD_ANSWERS,
	FEUD_LETTER,
	type FeudLetter,
	FIELD_CRAFT,
	FIELD_CRAFT_STATES,
	FIGURE,
	type FieldCraft,
	FOLK,
	FOLK_DEFINITIONS,
	FOLK_HEADER,
	FORMATIONS,
	type Folk,
	type FolkState,
	GATE_MODES,
	type GameEvent,
	type GameMap,
	type GateDrop,
	GEAR,
	GEAR_STATE,
	type GearState,
	GOODS,
	type Goods,
	HOME,
	HOUSES,
	LACK,
	type LackState,
	LINE_PLAN,
	type LinePlan,
	MAP_HEADER,
	MARKET_RIGHTS,
	MARKETS,
	type MarketRights,
	METERS_PER_TILE,
	MOVEMENTS,
	NAMED_EVENTS,
	NAMED_REASONS,
	ORDERS,
	OUTWALL_ID,
	PLACES_HEADER,
	PLAYER,
	type PlayerState,
	PROJECTILE,
	PROTOCOL_VERSION,
	type Preset,
	RAFT,
	type RaftState,
	REFILL,
	RESEARCH,
	RESEARCH_BUILDINGS,
	RESEARCH_DEFINITIONS,
	RESEARCH_REASONS,
	RESEARCH_WAYS,
	type Reason,
	type RefillState,
	type ResearchRules,
	type ResearchState,
	RIGHT,
	type Ring,
	SHORTAGES,
	SIEGE,
	SIEGE_DEFINITIONS,
	SIEGE_GEAR,
	SIEGE_STONE,
	SITE,
	type Siege,
	type SiegeRules,
	type SiteState,
	SNAPSHOT_HEADER,
	type Snapshot,
	SPOTS,
	SQUAD,
	type SquadState,
	STALLS,
	STRETCH,
	STRONGHOLDS,
	type StandingBuilding,
	type Stretch,
	type Strongholds,
	TICKS_PER_SECOND,
	type Tile,
	TOLL_STOPS,
	TOWN_NEED,
	TOWN_PLAN,
	TOWN_REASONS,
	type TownNeed,
	type TownPlan,
	TRADE_HEADER,
	TRADE_RIGHTS,
	TRADER,
	TROOP_DEFINITION_STRIDE,
	type Trade,
	type TradeRights,
	type TroopDefinition,
	UNITS_PER_TILE,
	WALL_PART,
	WALL_PARTS,
	WALL_PIECE,
	WALL_SIDES,
	WALL_STAGES,
	WALLS,
	WAR_DEFINITIONS,
	WAR_FLAGS,
	WAR_HEADER,
	WAR_SQUAD,
	WAR_TROOP,
	WARES,
	WAY_FIELD,
	WAYS,
	type Wagon,
	type WallPartRules,
	type WallPiece,
	type Walls,
	type War,
	type WarDefinition,
	type Ware,
	type WarTroopDefinition,
	type WayField,
	type Ways,
	WELL,
	WORK_DEFINITION_STRIDE,
	WORKS,
	WORKS_DEFINITIONS,
	type WorkDefinition,
	type WorksDefinition,
} from "./protocol";

type Read = (field: number) => number;

function check(data: Int32Array, expectedLength: number, name: string): void {
	if (data.length !== expectedLength) {
		throw new Error(
			`${name}: length ${data.length}, expected ${expectedLength}`,
		);
	}
}

function checkVersion(data: Int32Array, name: string): void {
	if (data[0] !== PROTOCOL_VERSION) {
		throw new Error(
			`${name}: version ${data[0]}, expected ${PROTOCOL_VERSION}`,
		);
	}
}

function reader(data: Int32Array, start: number): Read {
	return (field) => data[start + field] ?? 0;
}

function named<T>(list: readonly T[], id: number): T {
	const value = list[id];
	if (value === undefined) throw new Error(`unknown id ${id}`);
	return value;
}

function namedOrNull<T>(list: readonly T[], id: number): T | null {
	return id === -1 ? null : named(list, id);
}

/** One value for each name, from `start` on. */
function valuesAt<T extends string, V = number>(
	names: readonly T[],
	read: (at: number) => V,
	start: number,
): Record<T, V> {
	const values: Partial<Record<T, V>> = {};
	names.forEach((name, i) => {
		values[name] = read(start + i);
	});
	return values as Record<T, V>;
}

function goodsAt(read: Read, start: number): Goods {
	return valuesAt(GOODS, read, start);
}

/** What new lands have in addition. */
function decodePlaces(
	data: Int32Array,
	tiles: number,
): Pick<GameMap, "seed" | "starts" | "markets" | "flow"> {
	checkVersion(data, "places");
	const read = reader(data, 0);
	const starts = read(2);
	const markets = read(3);
	const length = read(4);
	const flow = PLACES_HEADER + 2 * (starts + markets);
	check(data, flow + length, "places");
	if (length !== tiles) {
		throw new Error(`places: flow of ${length}, expected ${tiles}`);
	}
	const places = (first: number, count: number) =>
		Array.from({ length: count }, (_, i) => {
			const at = PLACES_HEADER + 2 * (first + i);
			return { x: read(at), y: read(at + 1) };
		});
	return {
		seed: read(1) >>> 0,
		starts: places(0, starts),
		markets: places(starts, markets),
		flow: Uint8Array.from(data.subarray(flow)),
	};
}

export function decodeMap(data: Int32Array, places?: Int32Array): GameMap {
	checkVersion(data, "map");
	const read = reader(data, 0);
	const width = read(1);
	const height = read(2);
	const tiles = width * height;
	const corners = (width + 1) * (height + 1);
	check(data, MAP_HEADER + tiles + corners + 4, "map");
	const castles = MAP_HEADER + tiles + corners;
	return {
		width,
		height,
		terrain: Uint8Array.from(data.subarray(MAP_HEADER, MAP_HEADER + tiles)),
		heights: Float32Array.from(
			data.subarray(MAP_HEADER + tiles, castles),
			(cm) => cm / 100,
		),
		castles: [
			{ x: read(castles), y: read(castles + 1) },
			{ x: read(castles + 2), y: read(castles + 3) },
		],
		...(places && decodePlaces(places, tiles)),
	};
}

/** What all buildings have in common, whatever they produce. */
function plainDefinition(
	read: Read,
): Omit<BuildingDefinition, "kind" | "produces"> {
	return {
		size: read(0),
		cost: goodsAt(read, 1),
		buildSeconds: read(6) / TICKS_PER_SECOND,
		workers: read(7),
		hp: read(8),
		housing: read(9),
		storage: read(10),
		perMinute: read(12),
	};
}

function buildingDefinition(id: number, read: Read): BuildingDefinition {
	return {
		kind: named(BUILDINGS, id),
		...plainDefinition(read),
		produces: namedOrNull(GOODS, read(11)),
	};
}

function workDefinition(id: number, read: Read): WorkDefinition {
	const more = BUILDING_DEFINITION_STRIDE;
	const ware = namedOrNull(WARES, read(more));
	return {
		kind: named(WORKS, id),
		...plainDefinition(read),
		produces: namedOrNull(WARES, read(11)),
		input: ware && { ware, amount: read(more + 1) },
		load: read(more + 2),
	};
}

/** Fields and workshops, and behind them the troops. */
function worksAndWar(
	data: Int32Array,
): Pick<Definitions, "works" | "war" | "siege"> {
	checkVersion(data, "works definitions");
	const read = reader(data, 0);
	const count = read(WORKS_DEFINITIONS.count);
	const wares = read(WORKS_DEFINITIONS.wares);
	const ladder = read(WORKS_DEFINITIONS.steps) + 1;
	const stride = 1 + 2 * ladder;
	const first = WORKS_DEFINITIONS.buildings + count * WORK_DEFINITION_STRIDE;
	const end = first + wares * stride;
	const war = data.subarray(end);
	if (war.length === 0) check(data, end, "works definitions");
	const prices: WorksDefinition["prices"] = Object.fromEntries(
		WARES.flatMap((ware, id) => {
			const at = first + id * stride;
			const raft = read(at);
			if (raft === 0) return [];
			const from = (start: number) =>
				Array.from(data.subarray(start, start + ladder));
			const sell = from(at + 1 + ladder);
			return [[ware, { raft, buy: from(at + 1), sell }]];
		}),
	);
	const works: WorksDefinition = {
		buildings: Array.from({ length: count }, (_, id) =>
			workDefinition(
				id,
				reader(data, WORKS_DEFINITIONS.buildings + id * WORK_DEFINITION_STRIDE),
			),
		),
		prices,
		lot: read(WORKS_DEFINITIONS.lot),
		largestRaft: read(WORKS_DEFINITIONS.largestRaft),
		raftJourneyTicks: read(WORKS_DEFINITIONS.raftJourney),
		raftPauseTicks: read(WORKS_DEFINITIONS.raftPause),
		toolTicks: read(WORKS_DEFINITIONS.toolTicks),
		armedPercent: read(WORKS_DEFINITIONS.armedPercent),
	};
	return { works, ...(war.length > 0 && warAndSiege(war)) };
}

function troopDefinition(id: number, read: Read): TroopDefinition {
	return {
		kind: named(ALL_TROOPS, id),
		cost: goodsAt(read, 0),
		trainSeconds: read(5) / TICKS_PER_SECOND,
		figures: read(6),
		hp: read(7),
		rangeTiles: read(8) / UNITS_PER_TILE,
		tilesPerSecond: (read(9) * TICKS_PER_SECOND) / UNITS_PER_TILE,
	};
}

function warTroopDefinition(id: number, read: Read): WarTroopDefinition {
	const formations = read(WAR_TROOP.formations);
	const needs = [read(WAR_TROOP.needs), read(WAR_TROOP.needs + 1)];
	return {
		...troopDefinition(id, read),
		damage: read(WAR_TROOP.damage),
		attackSeconds: read(WAR_TROOP.cooldown) / TICKS_PER_SECOND,
		closeDamage: read(WAR_TROOP.closeDamage),
		siegePercent: read(WAR_TROOP.siege),
		arrowHarmPercent: read(WAR_TROOP.arrowHarm),
		shoots: read(WAR_TROOP.shoots) !== 0,
		formations: FORMATIONS.filter((_, i) => formations & (1 << i)),
		counter: named(ALL_TROOPS, read(WAR_TROOP.counter)),
		needs: needs.flatMap((kind) => namedOrNull(ALL_BUILDINGS, kind) ?? []),
		against: valuesAt(ALL_TROOPS, read, WAR_TROOP.against),
	};
}

/** The values of a siege follow those of the war. */
function warAndSiege(data: Int32Array): Pick<Definitions, "war" | "siege"> {
	const { troops, formationStride } = WAR_DEFINITIONS;
	const kinds = reader(data, 0)(WAR_DEFINITIONS.kinds);
	const end =
		troops + kinds * WAR_TROOP.stride + FORMATIONS.length * formationStride;
	const siege = data.subarray(end);
	return {
		war: decodeWarDefinitions(data.subarray(0, end)),
		...(siege.length > 0 && { siege: decodeSiegeRules(siege) }),
	};
}

export function decodeWarDefinitions(data: Int32Array): WarDefinition {
	checkVersion(data, "war definitions");
	const read = reader(data, 0);
	const kinds = read(WAR_DEFINITIONS.kinds);
	const formations = WAR_DEFINITIONS.troops + kinds * WAR_TROOP.stride;
	const { formationStride } = WAR_DEFINITIONS;
	const end = formations + FORMATIONS.length * formationStride;
	check(data, end, "war definitions");
	const formation = (id: number) =>
		valuesAt(
			["speed", "attack", "closeHarm", "arrowHarm"],
			read,
			formations + id * formationStride,
		);
	return {
		troops: Array.from({ length: kinds }, (_, id) =>
			warTroopDefinition(
				id,
				reader(data, WAR_DEFINITIONS.troops + id * WAR_TROOP.stride),
			),
		),
		formations: {
			line: formation(0),
			wedge: formation(1),
			shieldWall: formation(2),
		},
		higherByMeters: read(WAR_DEFINITIONS.higherBy) / 100,
		heightPercent: read(WAR_DEFINITIONS.heightPercent),
		rallyMorale: read(WAR_DEFINITIONS.rallyMorale),
		lostAfterTicks: read(WAR_DEFINITIONS.lostAfter),
		mend: read(WAR_DEFINITIONS.mend),
		help: read(WAR_DEFINITIONS.help),
		mendPerWood: read(WAR_DEFINITIONS.mendPerWood),
		wedgeOnShieldsPercent: read(WAR_DEFINITIONS.wedgeOnShields),
	};
}

/** The later buildings and what is made where. */
function withFolk(definitions: Definitions, data: Int32Array): Definitions {
	checkVersion(data, "folk definitions");
	const read = reader(data, 0);
	const first = read(FOLK_DEFINITIONS.first);
	const count = read(FOLK_DEFINITIONS.count);
	const dishes =
		FOLK_DEFINITIONS.buildings + count * BUILDING_DEFINITION_STRIDE;
	const end = dishes + first + count;
	const works = data.subarray(end);
	if (works.length === 0) check(data, end, "folk definitions");
	const later = Array.from({ length: count }, (_, i) =>
		buildingDefinition(
			first + i,
			reader(data, FOLK_DEFINITIONS.buildings + i * BUILDING_DEFINITION_STRIDE),
		),
	);
	return {
		...definitions,
		buildings: [...definitions.buildings, ...later].map((building, id) => {
			const dish = namedOrNull(DISHES, read(dishes + id));
			return dish ? { ...building, dish } : building;
		}),
		folk: {
			moodBase: read(FOLK_DEFINITIONS.moodBase),
			leavingMood: read(FOLK_DEFINITIONS.leavingMood),
			arrivalMood: read(FOLK_DEFINITIONS.arrivalMood),
			wellReachTiles: read(FOLK_DEFINITIONS.wellReach) / UNITS_PER_TILE,
		},
		...(works.length > 0 && worksAndWar(works)),
	};
}

export function decodeDefinitions(data: Int32Array): Definitions {
	checkVersion(data, "definitions");
	const read = reader(data, 0);
	const buildings = read(1);
	const troops = read(2);
	const troopStart = DEFINITION_HEADER + buildings * BUILDING_DEFINITION_STRIDE;
	const end = troopStart + troops * TROOP_DEFINITION_STRIDE;
	const folk = data.subarray(end);
	if (folk.length === 0) check(data, end, "definitions");
	const definitions: Definitions = {
		buildings: Array.from({ length: buildings }, (_, id) =>
			buildingDefinition(
				id,
				reader(data, DEFINITION_HEADER + id * BUILDING_DEFINITION_STRIDE),
			),
		),
		troops: Array.from({ length: troops }, (_, id) =>
			troopDefinition(
				id,
				reader(data, troopStart + id * TROOP_DEFINITION_STRIDE),
			),
		),
	};
	return folk.length > 0 ? withFolk(definitions, folk) : definitions;
}

function player(read: Read): PlayerState {
	return {
		goods: goodsAt(read, PLAYER.goods),
		residents: read(PLAYER.residents),
		housing: read(PLAYER.housing),
		freeWorkers: read(PLAYER.freeWorkers),
		mood: read(PLAYER.mood),
		moodFlags: read(PLAYER.moodFlags),
		soldiers: read(PLAYER.soldiers),
		storage: read(PLAYER.storage),
		fallen: read(PLAYER.fallen),
		coinsEarned: read(PLAYER.coinsEarned),
		foodUse: read(PLAYER.foodUse),
	};
}

function building(read: Read): StandingBuilding {
	return {
		id: read(BUILDING.id),
		kind: named(EVERY_BUILDING, read(BUILDING.kind)),
		owner: read(BUILDING.owner),
		x: read(BUILDING.x),
		y: read(BUILDING.y),
		rotation: read(BUILDING.rotation),
		hp: read(BUILDING.hp),
		maxHp: read(BUILDING.maxHp),
		progress: read(BUILDING.progress) / 1000,
		workers: read(BUILDING.workers),
		maxWorkers: read(BUILDING.maxWorkers),
		priority: read(BUILDING.priority) !== 0,
		stall: named(STALLS, read(BUILDING.stall)),
		training: namedOrNull(ALL_TROOPS, read(BUILDING.training)),
		trainingProgress: read(BUILDING.trainingProgress) / 1000,
		queue: read(BUILDING.queue),
		output: read(BUILDING.output),
	};
}

function squad(read: Read): SquadState {
	return {
		id: read(SQUAD.id),
		owner: read(SQUAD.owner),
		kind: named(ALL_TROOPS, read(SQUAD.kind)),
		x: read(SQUAD.x) / UNITS_PER_TILE,
		y: read(SQUAD.y) / UNITS_PER_TILE,
		figures: read(SQUAD.figures),
		maxFigures: read(SQUAD.maxFigures),
		health: read(SQUAD.health) / 1000,
		morale: read(SQUAD.morale),
		order: named(ORDERS, read(SQUAD.order)),
		targetX: read(SQUAD.targetX) / UNITS_PER_TILE,
		targetY: read(SQUAD.targetY) / UNITS_PER_TILE,
		formation: named(FORMATIONS, read(SQUAD.formation)),
	};
}

function refill(read: Read): RefillState {
	const reason = named(ALL_REASONS, read(REFILL.waitsFor));
	return {
		progress: read(REFILL.progress) / 1000,
		waitsFor: reason === "ok" ? null : reason,
	};
}

function event(read: Read): GameEvent {
	return {
		kind: named(NAMED_EVENTS, read(EVENT.kind)),
		owner: read(EVENT.owner),
		x: read(EVENT.x) / UNITS_PER_TILE,
		y: read(EVENT.y) / UNITS_PER_TILE,
		a: read(EVENT.a),
	};
}

export function decodeSnapshot(data: Int32Array): Snapshot {
	checkVersion(data, "snapshot");
	const head = reader(data, 0);
	let offset: number = SNAPSHOT_HEADER.length;
	const section = (field: number, stride: number) => {
		const start = offset;
		const count = head(field);
		offset += count * stride;
		return { start, count, stride };
	};
	const players = section(SNAPSHOT_HEADER.players, PLAYER.stride);
	const buildings = section(SNAPSHOT_HEADER.buildings, BUILDING.stride);
	const squads = section(SNAPSHOT_HEADER.squads, SQUAD.stride);
	const figures = section(SNAPSHOT_HEADER.figures, FIGURE.stride);
	const projectiles = section(SNAPSHOT_HEADER.projectiles, PROJECTILE.stride);
	const events = section(SNAPSHOT_HEADER.events, EVENT.stride);
	const refills = {
		start: offset,
		count: Math.max(0, Math.ceil((data.length - offset) / REFILL.stride)),
		stride: REFILL.stride,
	};
	check(data, offset + refills.count * REFILL.stride, "snapshot");

	const all = <T>(part: typeof players, decode: (read: Read) => T): T[] =>
		Array.from({ length: part.count }, (_, i) =>
			decode(reader(data, part.start + i * part.stride)),
		);
	const orNull = (value: number) => (value === -1 ? null : value);
	const refillOf = new Map(
		all(refills, (read) => [read(REFILL.squad), refill(read)] as const),
	);
	const withRefill = (state: SquadState): SquadState => {
		const running = refillOf.get(state.id);
		return running ? { ...state, refill: running } : state;
	};
	return {
		tick: head(SNAPSHOT_HEADER.tick),
		winner: orNull(head(SNAPSHOT_HEADER.winner)),
		feudTick: orNull(head(SNAPSHOT_HEADER.feudTick)),
		players: all(players, player),
		buildings: all(buildings, building),
		squads: all(squads, squad).map(withRefill),
		figures: data.subarray(figures.start, projectiles.start),
		figureCount: figures.count,
		projectiles: data.subarray(projectiles.start, events.start),
		projectileCount: projectiles.count,
		events: all(events, event),
	};
}

function people(read: Read): FolkState {
	return {
		parts: valuesAt(CAUSES, read, FOLK.parts),
		wanted: valuesAt(CAUSES, read, FOLK.wanted),
		target: read(FOLK.target),
		larder: valuesAt(DISHES, read, FOLK.larder),
		castleStock: read(FOLK.castleStock),
		onTable: DISHES.filter((_, i) => read(FOLK.onTable + i) !== 0),
		missingWorkers: read(FOLK.missingWorkers),
		dryHomes: read(FOLK.dryHomes),
		movement: named(MOVEMENTS, read(FOLK.movement)),
		hasFoes: read(FOLK.hasFoes) !== 0,
		unrestTicks: read(FOLK.unrestTicks),
		feast: {
			effectTicks: read(FOLK.feastEffect),
			pauseTicks: read(FOLK.feastPause),
			cost: read(FOLK.feastCost),
			missingFood: read(FOLK.feastMissing),
		},
	};
}

export function decodeFolk(data: Int32Array): Folk {
	checkVersion(data, "folk");
	const head = reader(data, 0);
	let at: number = FOLK_HEADER.length;
	const section = <T>(
		field: number,
		stride: number,
		decode: (read: Read) => T,
	) =>
		Array.from({ length: head(field) }, () => {
			const entry = decode(reader(data, at));
			at += stride;
			return entry;
		});
	const players = section(FOLK_HEADER.players, FOLK.stride, people);
	const homes = section(FOLK_HEADER.homes, HOME.stride, (read) => {
		const residents = read(HOME.residents);
		const hasWater = read(HOME.hasWater) !== 0;
		return [read(HOME.id), { residents, hasWater }] as const;
	});
	const wells = section(
		FOLK_HEADER.wells,
		WELL.stride,
		(read) => [read(WELL.id), read(WELL.houses)] as const,
	);
	check(data, at, "folk");
	return { players, homes: new Map(homes), wells: new Map(wells) };
}

function site(read: Read): SiteState {
	return {
		supply: read(SITE.supply),
		ready: read(SITE.ready),
		makes: namedOrNull(WARES, read(SITE.makes)),
		toolTicks: read(SITE.toolTicks),
		cargo: namedOrNull(WARES, read(SITE.cargo)),
		reserve: read(SITE.reserve),
		raftProgress: read(SITE.raftProgress) / 1000,
		riverTiles: read(SITE.river),
	};
}

function raft(read: Read): RaftState {
	return {
		id: read(RAFT.id),
		owner: read(RAFT.owner),
		ware: named(WARES, read(RAFT.ware)),
		amount: read(RAFT.amount),
		x: read(RAFT.x) / UNITS_PER_TILE,
		y: read(RAFT.y) / UNITS_PER_TILE,
		heading: read(RAFT.heading),
		ticksLeft: read(RAFT.ticksLeft),
	};
}

function lack(read: Read): LackState {
	const id = read(LACK.building);
	return {
		stalled: read(LACK.stalled),
		ware: named(WARES, read(LACK.ware)),
		cause: named(SHORTAGES, read(LACK.cause)),
		kind: named(ALL_BUILDINGS, read(LACK.kind)),
		building: id === -1 ? null : id,
		need: read(LACK.need),
		supply: read(LACK.supply),
	};
}

export function decodeTrade(data: Int32Array): Trade {
	checkVersion(data, "trade");
	const head = reader(data, 0);
	let at: number = TRADE_HEADER.length;
	const section = <T>(
		field: number,
		stride: number,
		decode: (read: Read) => T,
	) =>
		Array.from({ length: head(field) }, () => {
			const entry = decode(reader(data, at));
			at += stride;
			return entry;
		});
	const traders = section(TRADE_HEADER.players, TRADER.stride, (read) => ({
		stock: valuesAt(WARES, read, TRADER.stock),
		armed: read(TRADER.armed),
		hasBread: read(TRADER.hasBread) !== 0,
	}));
	const sites = section(
		TRADE_HEADER.sites,
		SITE.stride,
		(read) => [read(SITE.id), site(read)] as const,
	);
	const rafts = section(TRADE_HEADER.rafts, RAFT.stride, raft);
	const lacks = section(
		TRADE_HEADER.lacks,
		LACK.stride,
		(read) => [read(LACK.player), lack(read)] as const,
	);
	check(data, at, "trade");
	return {
		priceSteps: valuesAt(WARES, head, TRADE_HEADER.prices),
		players: traders.map((trader, player) => ({
			...trader,
			lacks: lacks.filter(([owner]) => owner === player).map(([, one]) => one),
		})),
		sites: new Map(sites),
		rafts,
	};
}

export function decodeWar(data: Int32Array): War {
	checkVersion(data, "war");
	const head = reader(data, 0);
	const squads = head(WAR_HEADER.squads);
	const arrowCount = head(WAR_HEADER.arrows);
	const arrows = WAR_HEADER.length + squads * WAR_SQUAD.stride;
	check(data, arrows + arrowCount * ARROW.stride, "war");
	return {
		squads: new Map(
			Array.from({ length: squads }, (_, i) => {
				const read = reader(data, WAR_HEADER.length + i * WAR_SQUAD.stride);
				const flags = read(WAR_SQUAD.flags);
				const state = {
					flees: (flags & WAR_FLAGS.flees) !== 0,
					isHigher: (flags & WAR_FLAGS.isHigher) !== 0,
					isLower: (flags & WAR_FLAGS.isLower) !== 0,
					works: (flags & WAR_FLAGS.works) !== 0,
					isArmed: (flags & WAR_FLAGS.isArmed) !== 0,
					groundMeters: read(WAR_SQUAD.ground) / 100,
				};
				return [read(WAR_SQUAD.id), state] as const;
			}),
		),
		arrows: data.subarray(arrows),
		arrowCount,
	};
}

function tileAt(tile: number, size: number): Tile {
	return { x: tile % size, y: Math.floor(tile / size) };
}

/** Lines are refused for what every match knows or for what research adds, never as a siege. */
function lineReason(id: number): Reason {
	const reason = named(NAMED_REASONS, id);
	const list: readonly Reason[] = [
		...ALL_REASONS,
		...RESEARCH_REASONS,
		...BASTION_REASONS,
	];
	if (!list.includes(reason)) throw new Error(`line plan: ${reason}`);
	return reason;
}

export function decodeLinePlan(data: Int32Array): LinePlan {
	const read = reader(data, 0);
	const count = read(LINE_PLAN.count);
	const end = LINE_PLAN.tiles + count * LINE_PLAN.stride;
	check(data, end + 1, "line plan");
	return {
		locksIn: read(end) !== 0,
		reason: lineReason(read(LINE_PLAN.reason)),
		cost: goodsAt(read, LINE_PLAN.cost),
		tiles: Array.from({ length: count }, (_, i) => {
			const at = LINE_PLAN.tiles + i * LINE_PLAN.stride;
			return {
				...tileAt(read(at), read(LINE_PLAN.size)),
				spot: named(SPOTS, read(at + 1)),
			};
		}),
	};
}

function decodeWallPiece(read: Read, size: number): WallPiece {
	const stairs = read(WALL_PIECE.stairs);
	const part = read(WALL_PIECE.part);
	const isOutwall = part === OUTWALL_ID;
	return {
		...tileAt(read(WALL_PIECE.tile), size),
		id: read(WALL_PIECE.id),
		owner: read(WALL_PIECE.owner),
		part: isOutwall ? "wall" : named(WALL_PARTS, part),
		...(isOutwall && { isOutwall }),
		stage: named(WALL_STAGES, read(WALL_PIECE.stage)),
		hp: read(WALL_PIECE.hp),
		line: read(WALL_PIECE.line),
		isUp: read(WALL_PIECE.isUp) !== 0,
		becomes: namedOrNull(WALL_PARTS, read(WALL_PIECE.becomes)),
		readyTick: read(WALL_PIECE.ready),
		mode: named(GATE_MODES, read(WALL_PIECE.mode)),
		state: named(GATE_MODES, read(WALL_PIECE.state)),
		stairs: WALL_SIDES.filter((_, side) => (stairs & (1 << side)) !== 0),
	};
}

/** What an outwall is like comes with `Bastions`. */
export function decodeWalls(data: Int32Array, outwall?: WallPartRules): Walls {
	const head = reader(data, 0);
	const size = head(WALLS.size);
	if (head(WALLS.parts) !== WALL_PARTS.length) {
		throw new Error(`walls: ${head(WALLS.parts)} parts`);
	}
	const parts: Partial<Walls["parts"]> = {};
	WALL_PARTS.forEach((part, i) => {
		const read = reader(data, WALLS.length + i * WALL_PART.stride);
		parts[part] = {
			cost: goodsAt(read, WALL_PART.cost),
			hp: read(WALL_PART.hp),
			buildTicks: read(WALL_PART.buildTicks),
			heightMeters: read(WALL_PART.height) / 100,
			hasCrown: read(WALL_PART.hasCrown) !== 0,
		};
	});
	let at = WALLS.length + WALL_PARTS.length * WALL_PART.stride;
	/** The next list and where each of its entries begins. */
	const list = (stride: number) => {
		const count = head(at);
		const from = at + 1;
		at = from + count * stride;
		if (at > data.length) throw new Error("walls: list is too short");
		return Array.from({ length: count }, (_, i) => from + i * stride);
	};
	const pieces = list(WALL_PIECE.stride).map((from) =>
		decodeWallPiece(reader(data, from), size),
	);
	const rubble = list(1).map((from) => tileAt(head(from), size));
	const menOnTop = new Set(list(1).map((from) => head(from)));
	check(data, at, "walls");
	return {
		parts: parts as Walls["parts"],
		...(outwall && { outwall }),
		rules: {
			reachMeters: (head(WALLS.reach) / UNITS_PER_TILE) * METERS_PER_TILE,
			coverPercent: head(WALLS.cover),
			menPerPiece: head(WALLS.menPerPiece),
			fallPercent: head(WALLS.fall),
			mendPerGood: head(WALLS.mendPerGood),
		},
		pieces,
		rubble,
		menOnTop,
	};
}

/** Fixed point to metres. */
function meters(units: number): number {
	return (units / UNITS_PER_TILE) * METERS_PER_TILE;
}

export function decodeSiegeRules(data: Int32Array): SiegeRules {
	checkVersion(data, "siege definitions");
	const read = reader(data, 0);
	const at = SIEGE_DEFINITIONS;
	if (read(at.gear) !== GEAR.length) {
		throw new Error(`siege definitions: ${read(at.gear)} devices`);
	}
	check(data, at.length + GEAR.length * SIEGE_GEAR.stride, "siege definitions");
	const gear: Partial<SiegeRules["gear"]> = {};
	GEAR.forEach((kind, i) => {
		const one = reader(data, at.length + i * SIEGE_GEAR.stride);
		gear[kind] = {
			cost: goodsAt(one, SIEGE_GEAR.cost),
			work: one(SIEGE_GEAR.work),
			hp: one(SIEGE_GEAR.hp),
		};
	});
	return {
		gear: gear as SiegeRules["gear"],
		pitch: {
			cost: goodsAt(read, at.pitchCost),
			ticks: read(at.fire),
			restTicks: read(at.fireRest),
		},
		bees: {
			cost: goodsAt(read, at.beesCost),
			ticks: read(at.bees),
			restTicks: read(at.beesRest),
			reachMeters: meters(read(at.beesReach)),
		},
		postern: goodsAt(read, at.posternCost),
		crewMin: read(at.crewMin),
		crewMost: read(at.crewMost),
		decayTicks: read(at.decay),
		raiseTicks: read(at.raise),
		climbTicks: read(at.climbEvery),
		ram: { work: read(at.ramWork), hit: read(at.ramHit) },
		slingTicks: read(at.slingEvery),
		slingHit: read(at.slingHit),
		slingNearMeters: meters(read(at.slingNear)),
		slingFarMeters: meters(read(at.slingFar)),
		throwMeters: meters(read(at.throwReach)),
		crownMeters: meters(read(at.crownReach)),
		stones: {
			ticks: read(at.stonesEvery),
			men: read(at.stonesMen),
			harm: read(at.stonesHarm),
		},
		douseTicks: read(at.douse),
		douseMeters: meters(read(at.douseReach)),
	};
}

function decodeGear(read: Read): GearState {
	return {
		id: read(GEAR_STATE.id),
		owner: read(GEAR_STATE.owner),
		kind: named(GEAR, read(GEAR_STATE.kind)),
		squad: read(GEAR_STATE.squad) || null,
		x: read(GEAR_STATE.x) / UNITS_PER_TILE,
		y: read(GEAR_STATE.y) / UNITS_PER_TILE,
		hp: read(GEAR_STATE.hp),
		workLeft: read(GEAR_STATE.workLeft),
		crew: read(GEAR_STATE.crew),
		work: read(GEAR_STATE.work),
		goal: read(GEAR_STATE.goal) || null,
		side: named(WALL_SIDES, read(GEAR_STATE.side)),
		burnTicks: read(GEAR_STATE.burn),
		push: read(GEAR_STATE.push),
		pushLimit: read(GEAR_STATE.pushLimit),
		climbers: read(GEAR_STATE.climbers),
		decaysInTicks: read(GEAR_STATE.decaysIn),
		isStung: read(GEAR_STATE.isStung) !== 0,
		isStanding: read(GEAR_STATE.isStanding) !== 0,
	};
}

export function decodeSiege(data: Int32Array): Siege {
	const head = reader(data, 0);
	const size = head(SIEGE.size);
	let at: number = SIEGE.length;
	const list = <T>(stride: number, entry: (read: Read) => T): T[] => {
		const count = at < data.length ? head(at) : -1;
		const from = at + 1;
		at = from + count * stride;
		if (count < 0 || at > data.length) {
			throw new Error("siege: list is too short");
		}
		return Array.from({ length: count }, (_, i) =>
			entry(reader(data, from + i * stride)),
		);
	};
	const siege: Siege = {
		gear: list(GEAR_STATE.stride, decodeGear),
		fires: list(4, (read) => ({
			...tileAt(read(0), size),
			ticksLeft: read(1),
			restTicks: read(2),
			owner: read(3) < 0 ? null : read(3),
		})),
		swarms: list(4, (read) => ({
			x: read(0) / UNITS_PER_TILE,
			y: read(1) / UNITS_PER_TILE,
			ticksLeft: read(2),
			restTicks: read(3),
		})),
		stones: list(SIEGE_STONE.stride, (read) => ({
			id: read(SIEGE_STONE.id),
			owner: read(SIEGE_STONE.owner),
			from: {
				x: read(SIEGE_STONE.fromX) / UNITS_PER_TILE,
				y: read(SIEGE_STONE.fromY) / UNITS_PER_TILE,
			},
			to: {
				x: read(SIEGE_STONE.toX) / UNITS_PER_TILE,
				y: read(SIEGE_STONE.toY) / UNITS_PER_TILE,
			},
			startTick: read(SIEGE_STONE.start),
			landTick: read(SIEGE_STONE.land),
		})),
		burningPieces: new Map(list(2, (read) => [read(0), read(1)] as const)),
		dousing: list(3, (read) => ({
			squad: read(0),
			...tileAt(read(1), size),
			ticks: read(2),
		})),
		posterns: new Set(list(1, (read) => read(0))),
		stoneSquads: new Set(list(1, (read) => read(0))),
	};
	check(data, at, "siege");
	return siege;
}

/** `null` before a letter has come. */
export function decodeFeudLetter(data: Int32Array): FeudLetter | null {
	check(data, FEUD_LETTER.length, "letter");
	const read = reader(data, 0);
	const from = read(FEUD_LETTER.from);
	if (from === -1) return null;
	const end = read(FEUD_LETTER.end);
	return {
		isOpen: read(FEUD_LETTER.open) === 1,
		from,
		house: named(HOUSES, read(FEUD_LETTER.house)),
		arrivedTick: read(FEUD_LETTER.arrived),
		endTick: end === -1 ? null : end,
		answer: namedOrNull(FEUD_ANSWERS, read(FEUD_LETTER.answer)),
		hasGrace: read(FEUD_LETTER.hasGrace) === 1,
		isTruce: read(FEUD_LETTER.truce) === 1,
	};
}

export function decodeRights(data: Int32Array): MarketRights {
	check(data, MARKET_RIGHTS.length, "rights");
	const read = reader(data, 0);
	const player = (field: number) => {
		const id = read(field);
		return id === -1 ? null : id;
	};
	return {
		isOpen: read(MARKET_RIGHTS.open) === 1,
		markets: MARKETS.map((_, i) => {
			const at = MARKET_RIGHTS.markets + i * RIGHT.stride;
			return {
				owner: player(at + RIGHT.owner),
				claimant: player(at + RIGHT.claimant),
				progress: read(at + RIGHT.progress),
				isContested: read(at + RIGHT.contested) === 1,
			};
		}),
		held: [read(MARKET_RIGHTS.held), read(MARKET_RIGHTS.held + 1)],
	};
}

export function decodeResearchRules(data: Int32Array): ResearchRules {
	checkVersion(data, "research definitions");
	const read = reader(data, 0);
	const stride = read(RESEARCH_DEFINITIONS.stride);
	const buildings =
		RESEARCH_DEFINITIONS.length + read(RESEARCH_DEFINITIONS.advances) * stride;
	const width = read(RESEARCH_DEFINITIONS.buildingStride);
	const count = read(RESEARCH_DEFINITIONS.buildings);
	check(data, buildings + count * width, "research definitions");
	const rulesOf = (id: number): AdvanceRules => {
		const of = reader(data, RESEARCH_DEFINITIONS.length + id * stride);
		return {
			way: named(RESEARCH_WAYS, of(0)),
			step: of(1),
			alternative: namedOrNull(ADVANCES, of(2)),
			coins: of(3),
			ticks: of(4),
		};
	};
	return {
		advances: byAdvance(rulesOf),
		buildings: Array.from({ length: count }, (_, i) => ({
			kind: named(RESEARCH_BUILDINGS, i),
			...plainDefinition(reader(data, buildings + i * width)),
			produces: null,
		})),
		scribes: read(RESEARCH_DEFINITIONS.scribes),
	};
}

function byAdvance<T>(read: (id: number) => T): Record<Advance, T> {
	const values = ADVANCES.map((advance, id) => [advance, read(id)] as const);
	return Object.fromEntries(values) as Record<Advance, T>;
}

export function decodeResearch(data: Int32Array): ResearchState {
	check(data, RESEARCH.answers + ADVANCES.length, "research");
	const read = reader(data, 0);
	const known = (bits: number) =>
		new Set(ADVANCES.filter((_, id) => (bits >> id) & 1));
	const running = namedOrNull(ADVANCES, read(RESEARCH.running));
	const foe = read(RESEARCH.foe);
	return {
		known: known(read(RESEARCH.known)),
		running: running && { advance: running, left: read(RESEARCH.left) },
		scribes: read(RESEARCH.scribes),
		hasDesk: read(RESEARCH.hasDesk) === 1,
		foe: foe === -1 ? null : known(foe),
		answers: byAdvance(
			(id): Reason => named(NAMED_REASONS, read(RESEARCH.answers + id)),
		),
	};
}

export function decodeTradeRights(data: Int32Array): TradeRights {
	const read = reader(data, 0);
	const { presets, presetStride, stapleStride, shareStride } = TRADE_RIGHTS;
	const staples = presets + WARES.length * presetStride;
	const shares = staples + 1 + read(staples) * stapleStride;
	check(data, shares + 1 + read(shares) * shareStride, "trade rights");
	const presetOf = (id: number): Preset | null => {
		const of = reader(data, presets + id * presetStride);
		const isSet = of(0) !== 0;
		return isSet ? { isSale: of(0) === 2, steps: of(1), stock: of(2) } : null;
	};
	const each = <T>(at: number, stride: number, take: (of: Read) => T) =>
		new Map(
			Array.from({ length: read(at) }, (_, i) => {
				const of = reader(data, at + 1 + i * stride);
				return [of(0), take(of)] as const;
			}),
		);
	return {
		presets: Object.fromEntries(
			WARES.map((ware, id) => [ware, presetOf(id)]),
		) as Record<Ware, Preset | null>,
		exchange: {
			isOn: read(TRADE_RIGHTS.exchange) === 1,
			perThousand: {
				wood: read(TRADE_RIGHTS.woodRate),
				stone: read(TRADE_RIGHTS.stoneRate),
			},
		},
		pile: read(TRADE_RIGHTS.pile),
		staples: each(staples, stapleStride, (of) => ({
			second: namedOrNull(WARES, of(1)),
			reserve: of(2),
			piles: [of(3), of(4)] as const,
		})),
		shares: each(shares, shareStride, (of) => ({
			wood: of(1),
			stone: of(2),
			iron: 0,
			food: 0,
			coins: of(3),
		})),
	};
}

export function decodeFieldCraft(data: Int32Array): Map<number, FieldCraft> {
	const { stride, squad, state, value } = FIELD_CRAFT;
	const count = Math.floor(data.length / stride);
	check(data, count * stride, "field craft");
	return new Map(
		Array.from({ length: count }, (_, i) => {
			const read = reader(data, i * stride);
			const name = named(FIELD_CRAFT_STATES, read(state) - 1);
			return [read(squad), { state: name, value: read(value) }] as const;
		}),
	);
}

export function decodeStrongholds(data: Int32Array): Strongholds {
	const head = reader(data, 0);
	const { lists, gateStride, damageStride, moatHead, hostileStride } =
		STRONGHOLDS;
	const size = head(STRONGHOLDS.size);
	let at: number = lists;
	/** Reads a number, then so many entries. */
	const each = <T>(take: (read: Read) => [entry: T, words: number]): T[] =>
		Array.from({ length: head(at++) }, () => {
			const [entry, words] = take(reader(data, at));
			at += words;
			return entry;
		});
	const gates = each((read) => {
		const answer = named(NAMED_REASONS, read(2));
		const drop: GateDrop = { rest: read(1), answer, thrown: read(3) };
		return [[read(0), drop] as const, gateStride];
	});
	const damaged = each((read) => [
		[read(0), named(NAMED_REASONS, read(1))] as const,
		damageStride,
	]);
	const moats = each((read): [Stretch, number] => {
		const count = read(moatHead - 1);
		const moat: Stretch = {
			id: read(0),
			owner: read(1),
			line: "moat",
			begunTick: read(2),
			buildTicks: read(3),
			tiles: Array.from({ length: count }, (_, i) =>
				tileAt(read(moatHead + i), size),
			),
		};
		return [moat, moatHead + count];
	});
	const hostile =
		at < data.length &&
		each((read) => [[read(0), read(1)] as const, hostileStride]);
	check(data, at, "strongholds");
	return {
		...(hostile && { hostileRests: new Map(hostile) }),
		gateRestTicks: head(STRONGHOLDS.gateRest),
		moatPrice: {
			wood: head(STRONGHOLDS.moatWood),
			stone: 0,
			iron: 0,
			food: 0,
			coins: 0,
		},
		gates: new Map(gates),
		damaged: new Map(damaged),
		moats,
	};
}

export function decodeCommerce(data: Int32Array): Commerce {
	const head = reader(data, 0);
	const { routeStride, restStride, menStride, wagonStride } = COMMERCE;
	let at = COMMERCE.prices + WARES.length;
	/** Reads a number, then so many entries. */
	const each = <T>(stride: number, take: (read: Read) => T): T[] => {
		const first = at + 1;
		const count = head(at);
		at = first + count * stride;
		return Array.from({ length: count }, (_, i) =>
			take(reader(data, first + i * stride)),
		);
	};
	const routes = each(routeStride, (read) => {
		const route: CartRoute = {
			ware: namedOrNull(WARES, read(1)),
			reserve: read(2),
			ticksLeft: read(3),
			hasWay: read(4) !== 0,
		};
		return [read(0), route] as const;
	});
	const pair = (read: Read) => [read(0), read(1)] as const;
	const rests = each(restStride, pair);
	const men = each(menStride, pair);
	const wagons = each(
		wagonStride,
		(read): Wagon => ({
			id: read(0),
			owner: read(1) < 0 ? null : read(1),
			isCart: read(2) !== 0,
			ware: namedOrNull(WARES, read(3)),
			amount: read(4),
			x: read(5) / UNITS_PER_TILE,
			y: read(6) / UNITS_PER_TILE,
			heading: read(7),
		}),
	);
	check(data, at, "commerce");
	const price = (coins: number, food: number): Goods => ({
		wood: 0,
		stone: 0,
		iron: 0,
		food,
		coins,
	});
	const landing = head(COMMERCE.landing);
	return {
		toll: {
			landing: landing < 0 ? null : landing,
			stop: namedOrNull(TOLL_STOPS, head(COMMERCE.stop) - 1),
			coins: head(COMMERCE.toll),
		},
		hire: {
			price: price(head(COMMERCE.hireCoins), 0),
			restTicks: head(COMMERCE.hireRest),
			rests: new Map(rests),
			men: new Map(men),
		},
		carts: {
			journeyTicks: head(COMMERCE.cartJourney),
			pauseTicks: head(COMMERCE.cartPause),
			routes: new Map(routes),
		},
		day: {
			price: price(head(COMMERCE.dayCoins), head(COMMERCE.dayFood)),
			ticks: head(COMMERCE.dayTicks),
			ticksLeft: head(COMMERCE.dayLeft),
			rest: head(COMMERCE.dayRest),
			answer: named(NAMED_REASONS, head(COMMERCE.dayAnswer)),
			foeTicksLeft: head(COMMERCE.foeDayLeft),
		},
		sale: valuesAt(WARES, head, COMMERCE.prices),
		wagons,
	};
}

export function decodeWays(data: Int32Array): Ways {
	const head = reader(data, 0);
	const size = head(WAYS.size);
	let at: number = WAYS.trails;
	const next = () => {
		const value = data[at++];
		if (value === undefined) throw new Error("ways: list is too short");
		return value;
	};
	const tiles = () =>
		Array.from({ length: next() }, () => tileAt(next(), size));
	const trails = Array.from({ length: next() }, tiles);
	const stretches = Array.from({ length: next() }, (): Stretch => {
		const read = reader(data, at);
		at += STRETCH.length;
		return {
			id: read(STRETCH.id),
			owner: read(STRETCH.owner),
			line: named(["way"], read(STRETCH.line)),
			begunTick: read(STRETCH.begunTick),
			buildTicks: read(STRETCH.buildTicks),
			tiles: tiles(),
		};
	});
	check(data, at, "ways");
	return {
		pricePerTile: goodsAt(head, WAYS.pricePerTile),
		longest: head(WAYS.longest),
		trails,
		stretches,
	};
}

/** `undefined` if the squad follows no field at the moment. */
export function decodeWayField(data: Int32Array): WayField | undefined {
	const size = data[WAY_FIELD.size];
	if (size === undefined) return undefined;
	check(data, WAY_FIELD.tiles + size * size * WAY_FIELD.stride, "way field");
	const value = (tile: number, part: number): number | null => {
		const found = data[WAY_FIELD.tiles + tile * WAY_FIELD.stride + part] ?? -1;
		return found < 0 ? null : found;
	};
	return {
		size,
		wayOf: (tile) => value(tile, WAY_FIELD.distance),
		nextOf: (tile) => value(tile, WAY_FIELD.next),
	};
}

/** `undefined` without a computer. */
export function decodeTownPlan(data: Int32Array): TownPlan | undefined {
	if (data.length === 0) return undefined;
	const read = reader(data, 0);
	const count = read(TOWN_PLAN.needCount);
	check(data, TOWN_PLAN.needs + count * TOWN_NEED.stride, "town plan");
	const needAt = (start: number): TownNeed => ({
		kind: named(EVERY_BUILDING, read(start + TOWN_NEED.kind)),
		why: named(TOWN_REASONS, read(start + TOWN_NEED.why)),
		stage: read(start + TOWN_NEED.stage),
	});
	const siteKind = namedOrNull(EVERY_BUILDING, read(TOWN_PLAN.siteKind));
	return {
		player: read(TOWN_PLAN.player),
		residents: read(TOWN_PLAN.residents),
		beds: read(TOWN_PLAN.beds),
		residentsGoal: read(TOWN_PLAN.residentsGoal),
		food: {
			made: read(TOWN_PLAN.foodMade) / 10,
			eaten: read(TOWN_PLAN.foodEaten) / 10,
		},
		sites: read(TOWN_PLAN.sites),
		siteLimit: read(TOWN_PLAN.siteLimit),
		needsArmy: read(TOWN_PLAN.needsArmy) === 1,
		goal:
			read(TOWN_PLAN.goal) < 0
				? null
				: { ...needAt(TOWN_PLAN.goal), since: read(TOWN_PLAN.since) },
		site: siteKind && {
			kind: siteKind,
			x: read(TOWN_PLAN.siteX),
			y: read(TOWN_PLAN.siteY),
		},
		missing: goodsAt(read, TOWN_PLAN.missing),
		needs: Array.from({ length: count }, (_, index) => {
			const start = TOWN_PLAN.needs + index * TOWN_NEED.stride;
			return { ...needAt(start), rest: read(start + TOWN_NEED.rest) };
		}),
	};
}

function ring(read: Read): Ring {
	const bits = read(0);
	const held = read(1);
	return {
		sides: valuesAt(CASTLE_SIDES, (id) => ((bits >> id) & 1) !== 0, 0),
		heldTicks: held < 0 ? null : held,
		isClosed: read(2) === 1,
	};
}

export function decodeCampaign(data: Int32Array): Campaign {
	const head = reader(data, 0);
	const sites = CAMPAIGN.definition + BUILDING_DEFINITION_STRIDE;
	const count = data[sites] ?? 0;
	check(data, sites + 1 + 2 * count, "campaign");
	const site = reader(data, sites + 1);
	const camp = head(CAMPAIGN.camp);
	return {
		closingTicks: head(CAMPAIGN.closing),
		own: ring(reader(data, CAMPAIGN.own)),
		foe: ring(reader(data, CAMPAIGN.foe)),
		camp:
			camp < 0
				? null
				: {
						id: camp,
						wounded: head(CAMPAIGN.wounded),
						isShelter: head(CAMPAIGN.isShelter) === 1,
					},
		mostHands: head(CAMPAIGN.mostHands),
		definition: {
			kind: "camp",
			...plainDefinition(reader(data, CAMPAIGN.definition)),
			produces: null,
		},
		hands: new Map(
			Array.from({ length: count }, (_, i) => [site(2 * i), site(2 * i + 1)]),
		),
	};
}

export function decodeBastions(data: Int32Array): Bastions {
	const head = reader(data, 0);
	const b = BASTIONS;
	const price = (wood: number, stone: number) => ({
		wood,
		stone,
		iron: 0,
		food: 0,
		coins: 0,
	});
	let at: number = b.lists;
	/** Reads a number, then so many entries. */
	const each = <T>(stride: number, take: (read: Read) => T): T[] => {
		const count = head(at);
		const first = at + 1;
		at = first + count * stride;
		if (at > data.length) throw new Error("bastions: list is too short");
		return Array.from({ length: count }, (_, i) =>
			take(reader(data, first + i * stride)),
		);
	};
	if (data.length < b.lists + 3) throw new Error("bastions: too short");
	const hoardings = each(
		b.hoardingStride,
		(read) => [read(0), { readyTicks: read(1), burnTicks: read(2) }] as const,
	);
	const outworks = each(b.outworkStride, (read) => ({
		owner: read(0),
		line: read(1),
		buildTicks: read(2) < 0 ? null : read(2),
		hasBuilders: read(3) === 1,
	}));
	const garrisons = each(b.garrisonStride, (read) => ({
		owner: read(0),
		squad: read(1),
		kind: named(ALL_TROOPS, read(2)),
		men: read(3),
		hp: read(4),
		manHp: read(5),
		answer: named(NAMED_REASONS, read(6)),
	}));
	check(data, at, "bastions");
	return {
		outwall: {
			cost: price(0, head(b.outwallStone)),
			hp: head(b.outwallHp),
			buildTicks: head(b.outwallTicks),
			heightMeters: head(b.outwallHeight) / 100,
			hasCrown: false,
		},
		hoarding: {
			cost: price(head(b.hoardingWood), 0),
			buildTicks: head(b.hoardingTicks),
		},
		outwork: {
			cost: price(head(b.outworkWood), head(b.outworkStone)),
			buildTicks: head(b.outworkTicks),
		},
		leastMen: head(b.leastMen),
		hoardings: new Map(hoardings),
		outworks,
		garrisons,
	};
}
