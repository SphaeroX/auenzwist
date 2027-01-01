/** Typed access to the exports of `sim.wasm`, listed in `protocol.ts`. */
import {
	COMMANDS,
	DIFFICULTIES,
	HOUSES,
	type Houses,
	isLand,
	type Land,
	MATCH_SETUP,
	type MatchSetup,
	SAVE_PROBLEMS,
	type ScheduledCommand,
} from "./protocol";

export interface Engine {
	/**
	 * Without a land on the first one, which knows no houses. Throws if there is no such land or
	 * if a house is unknown or taken twice; then the running match goes on.
	 */
	create(
		seed: number,
		difficulty: number,
		land?: Land,
		houses?: Houses,
		/** Only with houses. */
		research?: boolean,
	): void;
	map(): Int32Array;
	/**
	 * DEFINITIONS, FOLK_DEFINITIONS, WORKS_DEFINITIONS, WAR_DEFINITIONS and SIEGE_DEFINITIONS in
	 * this order.
	 */
	definitions(): Int32Array;
	command(
		player: number,
		kind: number,
		a: number,
		b: number,
		c: number,
		d: number,
	): number;
	canPlace(
		player: number,
		building: number,
		x: number,
		y: number,
		rotation: number,
	): number;
	tick(): void;
	snapshot(): Int32Array;
}

/** Access to the whole state: saves, checksums and commands with a target step. */
export interface StateAccess {
	save(): Int32Array;
	/** Result: index of `SAVE_PROBLEMS`. */
	load(data: Int32Array): number;
	checksums(): Int32Array;
	/** Result: index of `RECEIPTS`. */
	schedule(command: ScheduledCommand): number;
}

/** For saves from other versions and from files. */
export interface ProofAccess {
	/** As `load`, but plays the match again and accepts it only if the same comes out. */
	prove(data: Int32Array): number;
	/** Of the running match, also of a loaded one. Nothing in a match without houses. */
	setup(): MatchSetup | undefined;
}

/** What the display has to know about new lands. */
export interface LandAccess {
	/** Nothing on the first land. */
	places(): Int32Array | undefined;
	/** Throws if there is no such land. */
	preview(seed: number, land: Land): { map: Int32Array; places: Int32Array };
}

/** What the display has to know about ways and other lines. */
export interface WayAccess {
	ways(): Int32Array;
	/** Another number after every change of `ways`. */
	waysRevision(): number;
	planLine(player: number, line: number, from: number, to: number): Int32Array;
}

/** What the display has to know about walls. */
export interface WallAccess {
	walls(): Int32Array;
	/** Another number after every change of `walls`. */
	wallsRevision(): number;
	/** Result: index of `ALL_REASONS`. */
	planPart(player: number, part: number, tile: number): number;
}

/** What the display has to know about siege gear, fire and bees. */
export interface SiegeAccess {
	siege(): Int32Array;
	/** Another number after every change of `siege`. */
	siegeRevision(): number;
	/** Kind and operands as for `command`. Result: index of `EVERY_ANSWER`. */
	planSiege: Engine["command"];
}

/** What the display has to know about the two houses and the letter between them. */
export interface FeudAccess {
	letter(): Int32Array;
	/** Of the running match, also of a loaded one. Nothing in a match without houses. */
	houses(): Houses | undefined;
}

/** What the display has to know about the market rights. */
export interface RightsAccess {
	/** Nothing in a match without houses, which has no such rule. */
	rights(): Int32Array | undefined;
}

/** What the display has to know about research. Nothing in a match without. */
export interface ResearchAccess {
	research(): Int32Array | undefined;
	tradeRights(): Int32Array | undefined;
	fieldCraft(): Int32Array | undefined;
	strongholds(): Int32Array | undefined;
	commerce(): Int32Array | undefined;
	campaign(): Int32Array | undefined;
	bastions(): Int32Array | undefined;
	researchDefinitions(): Int32Array | undefined;
}

/** What the display has to know about the people. */
export interface FolkAccess {
	folk(): Int32Array;
}

/** What the display has to know about wares, market and rafts. */
export interface TradeAccess {
	trade(): Int32Array;
}

/** What the display has to know about squads in a fight and arrows. */
export interface WarAccess {
	war(): Int32Array;
}

/** For finding mistakes in the ways of squads. */
export interface WayFieldAccess {
	wayField(squad: number): Int32Array;
}

/** What the display has to know about purchases of the other side. */
export interface MarketAccess {
	boughtIron(player: number): number;
}

/** For finding mistakes in the decisions of the computer. */
export interface TownPlanAccess {
	townPlan(): Int32Array;
}

interface SimExports {
	memory: WebAssembly.Memory;
	sim_new(seed: number, difficulty: number): void;
	sim_new_on(
		seed: number,
		difficulty: number,
		size: number,
		seats: number,
	): number;
	sim_new_houses(
		seed: number,
		difficulty: number,
		size: number,
		seats: number,
		house: number,
		foe: number,
	): number;
	/** Operands and result as for `sim_new_houses`. */
	sim_new_research: SimExports["sim_new_houses"];
	sim_has_research(): number;
	sim_research_definitions(): number;
	sim_research_definitions_len(): number;
	sim_research(): number;
	sim_research_len(): number;
	sim_trade_rights(): number;
	sim_trade_rights_len(): number;
	sim_field_craft(): number;
	sim_field_craft_len(): number;
	sim_strongholds(): number;
	sim_strongholds_len(): number;
	sim_commerce(): number;
	sim_commerce_len(): number;
	sim_campaign(): number;
	sim_campaign_len(): number;
	sim_bastions(): number;
	sim_bastions_len(): number;
	sim_places(): number;
	sim_places_len(): number;
	sim_preview(seed: number, size: number, seats: number): number;
	sim_preview_map(): number;
	sim_preview_map_len(): number;
	sim_preview_places(): number;
	sim_preview_places_len(): number;
	sim_map(): number;
	sim_map_len(): number;
	sim_definitions(): number;
	sim_definitions_len(): number;
	sim_command: Engine["command"];
	sim_can_place: Engine["canPlace"];
	sim_plan_line(player: number, line: number, from: number, to: number): number;
	sim_plan_line_len(): number;
	sim_ways(): number;
	sim_ways_len(): number;
	sim_ways_revision(): number;
	sim_walls(): number;
	sim_walls_len(): number;
	sim_walls_revision(): number;
	sim_plan_part(player: number, part: number, tile: number): number;
	sim_plan_siege: Engine["command"];
	sim_siege_definitions(): number;
	sim_siege_definitions_len(): number;
	sim_siege(): number;
	sim_siege_len(): number;
	sim_siege_revision(): number;
	sim_feud_letter(): number;
	sim_feud_letter_len(): number;
	sim_houses(): number;
	sim_houses_len(): number;
	sim_market_rights(): number;
	sim_market_rights_len(): number;
	sim_folk_definitions(): number;
	sim_folk_definitions_len(): number;
	sim_folk(): number;
	sim_folk_len(): number;
	sim_trade_definitions(): number;
	sim_trade_definitions_len(): number;
	sim_trade(): number;
	sim_trade_len(): number;
	sim_war_definitions(): number;
	sim_war_definitions_len(): number;
	sim_war(): number;
	sim_war_len(): number;
	sim_way_field(squad: number): number;
	sim_way_field_len(): number;
	sim_bought_iron(player: number): number;
	sim_town_plan(): number;
	sim_town_plan_len(): number;
	sim_tick(): void;
	sim_snapshot(): number;
	sim_snapshot_len(): number;
	sim_save(): number;
	sim_save_len(): number;
	sim_load_buffer(length: number): number;
	sim_load(): number;
	sim_prove(): number;
	sim_match_setup(): number;
	sim_match_setup_len(): number;
	sim_checksums(): number;
	sim_checksums_len(): number;
	sim_schedule(
		tick: number,
		player: number,
		number: number,
		kind: number,
		a: number,
		b: number,
		c: number,
		d: number,
	): number;
}

export async function loadEngine(
	wasm: BufferSource,
): Promise<
	Engine &
		StateAccess &
		ProofAccess &
		LandAccess &
		WayAccess &
		WallAccess &
		SiegeAccess &
		FeudAccess &
		RightsAccess &
		ResearchAccess &
		FolkAccess &
		TradeAccess &
		WarAccess &
		WayFieldAccess &
		MarketAccess &
		TownPlanAccess
> {
	const { instance } = await WebAssembly.instantiate(wasm);
	const sim = instance.exports as unknown as SimExports;
	// The view is made anew each time, because the memory may have grown.
	const copy = (pointer: number, length: number) =>
		new Int32Array(sim.memory.buffer, pointer >>> 0, length).slice();
	const check = (problem: number, { size, seats }: Land) => {
		if (problem !== 0) throw new Error(`no land ${size} for ${seats}`);
	};
	const houses = () => {
		const pointer = sim.sim_houses();
		const ids = copy(pointer, sim.sim_houses_len());
		const own = HOUSES[ids[0] ?? -1];
		const foe = HOUSES[ids[1] ?? -1];
		return own && foe && { own, foe };
	};
	const hasResearch = () => sim.sim_has_research() === 1;
	const setup = (): MatchSetup | undefined => {
		const pointer = sim.sim_match_setup();
		const words = copy(pointer, sim.sim_match_setup_len());
		const land = {
			size: words[MATCH_SETUP.size] ?? 0,
			seats: words[MATCH_SETUP.seats] ?? 0,
		};
		const difficulty = DIFFICULTIES[words[MATCH_SETUP.difficulty] ?? -1];
		const pair = houses();
		if (!difficulty || !pair || !isLand(land)) return undefined;
		const seed = (words[MATCH_SETUP.seed] ?? 0) >>> 0;
		return {
			seed,
			difficulty,
			land,
			houses: pair,
			...(hasResearch() && { research: true }),
		};
	};
	const takeUp = (data: Int32Array, read: () => number) => {
		const pointer = sim.sim_load_buffer(data.length) >>> 0;
		// No room: writing would destroy the memory of the running match.
		if (pointer === 0) return SAVE_PROBLEMS.indexOf("notASave");
		new Int32Array(sim.memory.buffer, pointer, data.length).set(data);
		return read();
	};
	return {
		create: (seed, difficulty, land, houses, research) => {
			if (research && !houses) throw new Error("research needs houses");
			if (!land) {
				if (houses) throw new Error("houses need a new land");
				return sim.sim_new(seed, difficulty);
			}
			const { size, seats } = land;
			if (!houses) {
				return check(sim.sim_new_on(seed, difficulty, size, seats), land);
			}
			const { own, foe } = houses;
			const ids = [HOUSES.indexOf(own), HOUSES.indexOf(foe)] as const;
			const begin = research ? sim.sim_new_research : sim.sim_new_houses;
			const problem = begin(seed, difficulty, size, seats, ...ids);
			if (problem === 2) throw new Error(`no match of ${own} against ${foe}`);
			check(problem, land);
		},
		places: () => {
			const length = sim.sim_places_len();
			return length > 0 ? copy(sim.sim_places(), length) : undefined;
		},
		preview: (seed, land) => {
			check(sim.sim_preview(seed, land.size, land.seats), land);
			return {
				map: copy(sim.sim_preview_map(), sim.sim_preview_map_len()),
				places: copy(sim.sim_preview_places(), sim.sim_preview_places_len()),
			};
		},
		map: () => copy(sim.sim_map(), sim.sim_map_len()),
		definitions: () =>
			Int32Array.of(
				...copy(sim.sim_definitions(), sim.sim_definitions_len()),
				...copy(sim.sim_folk_definitions(), sim.sim_folk_definitions_len()),
				...copy(sim.sim_trade_definitions(), sim.sim_trade_definitions_len()),
				...copy(sim.sim_war_definitions(), sim.sim_war_definitions_len()),
				...copy(sim.sim_siege_definitions(), sim.sim_siege_definitions_len()),
			),
		command: (...args) => sim.sim_command(...args),
		canPlace: (...args) => sim.sim_can_place(...args),
		planLine: (...args) => {
			const pointer = sim.sim_plan_line(...args);
			return copy(pointer, sim.sim_plan_line_len());
		},
		ways: () => copy(sim.sim_ways(), sim.sim_ways_len()),
		waysRevision: () => sim.sim_ways_revision(),
		walls: () => {
			const pointer = sim.sim_walls();
			return copy(pointer, sim.sim_walls_len());
		},
		wallsRevision: () => sim.sim_walls_revision(),
		planPart: (...args) => sim.sim_plan_part(...args),
		siege: () => {
			const pointer = sim.sim_siege();
			return copy(pointer, sim.sim_siege_len());
		},
		siegeRevision: () => sim.sim_siege_revision(),
		planSiege: (...args) => sim.sim_plan_siege(...args),
		letter: () => {
			const pointer = sim.sim_feud_letter();
			return copy(pointer, sim.sim_feud_letter_len());
		},
		houses,
		rights: () => {
			if (!houses()) return undefined;
			const pointer = sim.sim_market_rights();
			return copy(pointer, sim.sim_market_rights_len());
		},
		research: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_research();
			return copy(pointer, sim.sim_research_len());
		},
		tradeRights: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_trade_rights();
			return copy(pointer, sim.sim_trade_rights_len());
		},
		fieldCraft: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_field_craft();
			return copy(pointer, sim.sim_field_craft_len());
		},
		strongholds: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_strongholds();
			return copy(pointer, sim.sim_strongholds_len());
		},
		commerce: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_commerce();
			return copy(pointer, sim.sim_commerce_len());
		},
		campaign: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_campaign();
			return copy(pointer, sim.sim_campaign_len());
		},
		bastions: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_bastions();
			return copy(pointer, sim.sim_bastions_len());
		},
		researchDefinitions: () => {
			if (!hasResearch()) return undefined;
			const pointer = sim.sim_research_definitions();
			return copy(pointer, sim.sim_research_definitions_len());
		},
		folk: () => {
			const pointer = sim.sim_folk();
			return copy(pointer, sim.sim_folk_len());
		},
		trade: () => {
			const pointer = sim.sim_trade();
			return copy(pointer, sim.sim_trade_len());
		},
		war: () => {
			const pointer = sim.sim_war();
			return copy(pointer, sim.sim_war_len());
		},
		wayField: (squad) => {
			const pointer = sim.sim_way_field(squad);
			return copy(pointer, sim.sim_way_field_len());
		},
		boughtIron: (player) => sim.sim_bought_iron(player),
		townPlan: () => {
			const pointer = sim.sim_town_plan();
			return copy(pointer, sim.sim_town_plan_len());
		},
		tick: () => sim.sim_tick(),
		snapshot: () => copy(sim.sim_snapshot(), sim.sim_snapshot_len()),
		save: () => copy(sim.sim_save(), sim.sim_save_len()),
		load: (data) => takeUp(data, sim.sim_load),
		prove: (data) => takeUp(data, sim.sim_prove),
		setup,
		checksums: () => copy(sim.sim_checksums(), sim.sim_checksums_len()),
		schedule: ({ tick, player, number, kind, a = 0, b = 0, c = 0, d = 0 }) =>
			sim.sim_schedule(tick, player, number, COMMANDS[kind], a, b, c, d),
	};
}
