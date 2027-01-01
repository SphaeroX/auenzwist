/**
 * Contract between the Rust simulation (`crates/sim`), the worker and the display.
 * Types and layout constants only. Rules of the match: `docs/demo.md`.
 *
 * All buffers are `Int32Array`. Positions are fixed point: 1024 units = one tile = 4 m.
 * `x` runs east, `y` runs south (world z). Player 0 is the human, player 1 the computer.
 *
 * WebAssembly exports, plain C ABI without wasm-bindgen:
 *   sim_new(seed: u32, difficulty: u32)
 *   sim_new_on(seed: u32, difficulty: u32, size, seats: i32) -> i32   on a new land. 0, or 1 if
 *                                                        there is no such land: then the running
 *                                                        match stays as it was
 *   sim_new_houses(seed: u32, difficulty: u32, size, seats, house, foe: i32) -> i32
 *                                                        with the houses of human and computer,
 *                                                        ids: HOUSES. Result as above, or 2 if a
 *                                                        house is unknown or both are the same
 *   sim_map() -> ptr, sim_map_len() -> u32               layout: MAP
 *   sim_places() -> ptr, sim_places_len() -> u32         layout: PLACES
 *   sim_preview(seed: u32, size, seats: i32) -> i32      a land without a match, result as above
 *   sim_preview_map(), sim_preview_map_len()             layout: MAP
 *   sim_preview_places(), sim_preview_places_len()       layout: PLACES
 *   sim_definitions() -> ptr, sim_definitions_len()      layout: DEFINITIONS
 *   sim_command(player, kind, a, b, c, d: i32) -> i32    result: Reason
 *   sim_can_place(player, building, x, y, rotation) -> i32   result: Reason
 *   sim_plan_line(player, line, from, to: i32) -> ptr    what `buildLine` would do, layout:
 *   sim_plan_line_len() -> u32                           LINE_PLAN. Changes nothing
 *   sim_ways() -> ptr, sim_ways_len() -> u32             layout: WAYS
 *   sim_ways_revision() -> u32                           another number after every change of WAYS
 *   sim_town_plan() -> ptr, sim_town_plan_len() -> u32   layout: TOWN_PLAN, length as for
 *                                                        sim_folk. Changes nothing
 *   sim_bought_iron(player: u32) -> i32                  pieces bought at the market so far
 *   sim_plan_part(player, part, tile: i32) -> i32        a gate or tower on this tile. Result: Reason
 *   sim_walls() -> ptr, sim_walls_len() -> u32           layout: WALLS, length as for sim_folk
 *   sim_walls_revision() -> u32                          another number after every change of WALLS
 *   sim_plan_siege(player, kind, a, b, c, d: i32) -> i32   what a siege order would be answered
 *                                                        with. Changes nothing. Result: Reason
 *   sim_siege_definitions(), sim_siege_definitions_len() layout: SIEGE_DEFINITIONS
 *   sim_siege() -> ptr, sim_siege_len() -> u32           layout: SIEGE, length as for sim_folk
 *   sim_siege_revision() -> u32                          another number after every change of SIEGE
 *   sim_feud_letter() -> ptr, sim_feud_letter_len() -> u32   layout: FEUD_LETTER, length as for
 *                                                        sim_folk
 *   sim_houses() -> ptr, sim_houses_len() -> u32         ids of HOUSES of human and computer, -1
 *                                                        in a match without houses. Length as for
 *                                                        sim_folk, 0 before the first match
 *   sim_market_rights() -> ptr, sim_market_rights_len()  layout: MARKET_RIGHTS, length as for
 *                                                        sim_folk
 *   sim_match_setup() -> ptr, sim_match_setup_len()      layout: MATCH_SETUP, length as for
 *                                                        sim_folk, 0 before the first match
 *   sim_folk_definitions(), sim_folk_definitions_len()   layout: FOLK_DEFINITIONS
 *   sim_folk() -> ptr, sim_folk_len() -> u32             layout: FOLK. The length holds for the
 *                                                        last list, so ask for it afterwards
 *   sim_trade_definitions(), sim_trade_definitions_len() layout: WORKS_DEFINITIONS
 *   sim_trade() -> ptr, sim_trade_len() -> u32           layout: TRADE_HEADER, length as for sim_folk
 *   sim_war_definitions(), sim_war_definitions_len()     layout: WAR_DEFINITIONS
 *   sim_war() -> ptr, sim_war_len() -> u32               layout: WAR_HEADER, length as for sim_folk
 *   sim_tick()                                           one step, 1/10 s
 *   sim_snapshot() -> ptr, sim_snapshot_len() -> u32     layout: SNAPSHOT, clears the events
 *   sim_checksum() -> u32                                one sum over all parts except the map
 *   sim_checksums() -> ptr, sim_checksums_len() -> u32   the step, then one sum for each of PARTS
 *   sim_save() -> ptr, sim_save_len() -> u32             the whole match without its events
 *   sim_load_buffer(len: u32) -> ptr                     room for a save. 0 if it is too large:
 *                                                        then nothing may be written
 *   sim_load() -> i32                                    result: SAVE_PROBLEMS. Unless it is `ok`,
 *                                                        the running match stays as it was
 *   sim_prove() -> i32                                   as sim_load, but plays the match again and
 *                                                        accepts it only if the same comes out.
 *                                                        Seconds after a long match
 *   sim_schedule(tick, player, number, kind, a, b, c, d: i32) -> i32   result: RECEIPTS
 */

export const PROTOCOL_VERSION = 1;
export const TICKS_PER_SECOND = 10;
export const UNITS_PER_TILE = 1024;
export const METERS_PER_TILE = 4;
export const HUMAN = 0;
export const COMPUTER = 1;

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** Index = id. A house gives its side no goods and no bonus. */
export const HOUSES = [
	"garbenau",
	"sturmhut",
	"binsenfurt",
	"quendelstein",
] as const;
export type House = (typeof HOUSES)[number];
/** Of the human and of the computer, never the same one twice. */
export interface Houses {
	own: House;
	foe: House;
}
/** For matches and saves from before the houses. */
export const STANDARD_HOUSES: Houses = { own: "binsenfurt", foe: "sturmhut" };

/** Tiles per side of the small and the large new land. */
export const LAND_SIZES = [128, 256] as const;
export const LAND_SEATS = [2, 3, 4] as const;
/** A new land. The seed does the rest: the same three numbers always give the same map. */
export interface Land {
	size: (typeof LAND_SIZES)[number];
	seats: (typeof LAND_SEATS)[number];
}

/** For numbers from outside, for example from a shared link. */
export function isLand(land: { size: number; seats: number }): land is Land {
	const { size, seats } = land as Land;
	return LAND_SIZES.includes(size) && LAND_SEATS.includes(seats);
}

/** Index = id. */
export const TERRAINS = [
	"grass",
	"water",
	"ford",
	"bridge",
	"forest",
	"stone",
	"iron",
] as const;
export type Terrain = (typeof TERRAINS)[number];

/** Index = id. */
export const BUILDINGS = [
	"castle",
	"house",
	"woodcutter",
	"quarry",
	"ironMine",
	"fisher",
	"garden",
	"storehouse",
	"tavern",
	"barracks",
	"tower",
	"dairy",
	"well",
	"green",
] as const;

/** Fields, workshops and places of trade. Their ids follow those of `BUILDINGS`. */
export const WORKS = [
	"grainField",
	"flaxField",
	"mill",
	"bakery",
	"weaver",
	"smithy",
	"market",
	"landing",
] as const;
export type WorkKind = (typeof WORKS)[number];

/** Index = id. */
export const ALL_BUILDINGS = [...BUILDINGS, ...WORKS] as const;
export type BuildingKind = (typeof ALL_BUILDINGS)[number];

/** Only in matches with research. Their ids go on behind `ALL_BUILDINGS`. */
export const RESEARCH_BUILDINGS = ["scriptorium", "camp"] as const;
export type ResearchBuildingKind = (typeof RESEARCH_BUILDINGS)[number];
/** Everything that can stand on the land. Index = id. */
export const EVERY_BUILDING = [
	...ALL_BUILDINGS,
	...RESEARCH_BUILDINGS,
] as const;
export type StandingKind = (typeof EVERY_BUILDING)[number];
/** Tiles per side. A function that knows only `BuildingKind` is good enough without research. */
export type KindSize = { of(kind: StandingKind): number }["of"];

/** Index = id. */
export const ALL_TROOPS = [
	"spearman",
	"archer",
	"footKnight",
	"sapper",
	"shieldBearer",
	"mountedKnight",
] as const;
export type TroopKind = (typeof ALL_TROOPS)[number];
/** Those of the first tasks. DEFINITIONS tells only them. */
export const TROOPS: readonly TroopKind[] = ALL_TROOPS.slice(0, 3);
/** Their ids follow those of `TROOPS`. */
export const LATER_TROOPS: readonly TroopKind[] = ALL_TROOPS.slice(3);

/** Order of the goods in every layout. */
export const GOODS = ["wood", "stone", "iron", "food", "coins"] as const;
export type Good = (typeof GOODS)[number];

/** Everything that lies in a store. The first five are `GOODS`. Index = id. */
export const WARES = [
	...GOODS,
	"grain",
	"flour",
	"flax",
	"cloth",
	"tools",
	"arms",
	/** Part of the food, like the dishes. Only the bakery makes it, nobody trades it. */
	"bread",
] as const;
export type Ware = (typeof WARES)[number];

/** Why a ware does not come. Index = id. */
export const SHORTAGES = [
	"none",
	/** Nobody makes it here. */
	"noBuilding",
	"underConstruction",
	"noWorkers",
	"noWay",
	"storeFull",
	/** It is made, but less than is needed. */
	"tooLittle",
] as const;
export type Shortage = (typeof SHORTAGES)[number];

/** Kinds of food. Index = id. */
export const DISHES = ["fish", "vegetables", "cheese"] as const;
export type Dish = (typeof DISHES)[number];

/** Why the mood is as it is. Index = id. */
export const CAUSES = [
	"hunger",
	/** Different dishes on the table. */
	"variety",
	/** Food for two minutes in the store. */
	"supplies",
	/** People without a bed. */
	"beds",
	"losses",
	/** Homes near a well. */
	"water",
	"tavern",
	"feast",
] as const;
export type Cause = (typeof CAUSES)[number];

export const NEEDS = ["food", "safety", "company"] as const;
export type Need = (typeof NEEDS)[number];
export const NEED_OF: Record<Cause, Need> = {
	hunger: "food",
	variety: "food",
	supplies: "food",
	beds: "safety",
	losses: "safety",
	water: "safety",
	tavern: "company",
	feast: "company",
};

/** Do people come or go, and why not? The first reason that applies. Index = id. */
export const MOVEMENTS = [
	/** The mood is bad, but the last few stay. */
	"loyal",
	/** The first one leaves in `unrestTicks`. */
	"restless",
	"leaving",
	/** Nobody comes and nobody goes. */
	"wavering",
	"hungry",
	/** Foes are near the settlement. */
	"threatened",
	/** No free bed. */
	"full",
	"arriving",
	/** Who has no bed will leave soon, however good the mood is. */
	"homeless",
] as const;
export type Movement = (typeof MOVEMENTS)[number];

/** Index = id. `ok` means accepted. */
export const REASONS = [
	"ok",
	"outsideMap",
	"blocked",
	"tooSteep",
	"notOnWater",
	"needsForest",
	"needsStone",
	"needsIron",
	"needsShore",
	"tooFarFromCastle",
	"notEnoughGoods",
	"notEnoughResidents",
	"unknownTarget",
	"notYours",
	"queueFull",
	"notFinished",
	"unreachable",
	"matchOver",
	"cannotDemolish",
	/** Nobody is missing in the squad. */
	"squadFull",
	/** The squad fights, has just fought, retreats or is on the march. */
	"squadBusy",
	/** Filling up needs the own castle or a finished barracks nearby. */
	"notNearHome",
	/** Dismissing needs the own castle nearby. */
	"notNearCastle",
	"squadsTooFarApart",
	"differentTroops",
	/** More tiles than one order may have. */
	"lineTooLong",
	/** Every tile of the line is there already or a crossing. */
	"nothingToBuild",
	/** Buying and selling need a finished market. */
	"needsMarket",
	/** Not everything that was ordered fits into the store. */
	"storeFull",
	/** These troops need a finished smithy. */
	"needsSmithy",
	/** These troops need a finished field of grain. */
	"needsGrainField",
	/** The squad has lost heart and obeys nobody. */
	"fleeing",
] as const;
/** Their ids go on behind `REASONS`. */
export const WALL_REASONS = [
	/** A gate needs wall on both sides and nothing across. */
	"needsStraightWall",
	/** Towers stand on stone walls only. */
	"needsStoneWall",
	"gateStandsHere",
	"ridersStayBelow",
	"palisadeNotWalkable",
	"wallIsWhole",
	"noRoomOnWall",
	/** On a wall everybody stands in a line. */
	"noRoomForFormation",
] as const;
/** Index = id. */
export const ALL_REASONS = [...REASONS, ...WALL_REASONS] as const;
/** Only orders of a siege are answered with these. Their ids go on behind `ALL_REASONS`. */
export const SIEGE_REASONS = [
	"needsSappers",
	"noRoomForGear",
	"tooNearWall",
	"ladderNeedsStone",
	"tooFarAway",
	/** A device needs four men. */
	"tooFewMen",
	"burnedJustNow",
	"beesStillHere",
	"nothingBurns",
	/** Stones need three men on one piece of the wall. */
	"tooFewOnPiece",
	"ridersServeNoGear",
] as const;
/** Everything an order was answered with before there was a letter. Index = id. */
export const ANSWERS = [...ALL_REASONS, ...SIEGE_REASONS] as const;
/** Their ids go on behind `ANSWERS`. */
export const TRUCE_REASONS = [
	/** Until the grace of the letter is over nobody attacks. */
	"truce",
] as const;
/** Everything an order can be answered with in a match without research. Index = id. */
export const EVERY_ANSWER = [...ANSWERS, ...TRUCE_REASONS] as const;
/** Only in matches with research. Their ids go on behind `EVERY_ANSWER`. */
export const RESEARCH_REASONS = [
	"notResearched",
	"needsScriptorium",
	"researchRunning",
	/** Nothing of the step before is known. */
	"earlierStep",
	/** The alternative is known or being studied. */
	"excluded",
	"alreadyKnown",
	/** The portcullis is still being raised. */
	"notReady",
	/** The masons rest. */
	"enemyNear",
	"needsOwnWall",
	/** Ladders and rams do not get across water. */
	"moatStopsGear",
	/** Mercenaries stay as many as were hired. */
	"hiredMen",
	/** The camp would stand before the hostile castle. */
	"tooNearFoe",
	/** Of a camp. */
	"onlyOne",
	/** Nothing comes into the castle and nothing leaves it. */
	"encircled",
] as const;
/** Everything an order can be answered with. Index = id. */
export const EVERY_REASON = [...EVERY_ANSWER, ...RESEARCH_REASONS] as const;
/** What outworks are refused with. */
export const BASTION_REASONS = ["tooNearMarket"] as const;
/** Everything the simulation answers in any match. Index = id. */
export const NAMED_REASONS = [...EVERY_REASON, ...BASTION_REASONS] as const;
export type Reason = (typeof NAMED_REASONS)[number];

/** Command id and the meaning of a, b, c, d. */
export const COMMANDS = {
	/** a building id, b tile x, c tile y (north-west corner), d rotation 0..3 */
	build: 1,
	/** a building or a stretch of a line */
	demolish: 2,
	/** a building, b 0 or 1 */
	setPriority: 3,
	/** a barracks, b troop id. Takes goods and residents at once, one squad per order. */
	train: 4,
	/** a barracks. Removes the last waiting order and refunds it. */
	cancelTraining: 5,
	/**
	 * a squad, b x, c y (fixed point), d the tile the player chose as `tileOperand`, if the squad
	 * gets a place beside it. No way to that tile means no march at all. 0 is none.
	 */
	move: 6,
	/** a squad, b squad to attack */
	attackSquad: 7,
	/** a squad, b building to attack */
	attackBuilding: 8,
	/** a squad, b 0 or 1. Holding squads fight only what comes into reach. */
	hold: 9,
	/** a squad. Goes to the own castle without fighting. */
	retreat: 10,
	/** a squad, b formation id */
	setFormation: 11,
	/** no operands */
	surrender: 12,
	/**
	 * a squad, b 0 start (default) or 1 stop. Missing men come one by one from the residents
	 * for their share of the price. Ends when the squad is full or leaves.
	 */
	refill: 13,
	/** a squad that is filled, b squad that gives its men. Surplus men stay in b. */
	merge: 14,
	/** a squad. Its men become residents again. */
	dismiss: 15,
	/** a line id, b first tile, c last tile, both as `tileOperand` */
	buildLine: 16,
	/** a ware id, b lots of `works.lot` pieces. All of them or none. */
	buy: 17,
	/** as `buy` */
	sell: 18,
	/** a landing, b ware id or -1 for no rafts, c pieces that always stay in the store */
	loadRafts: 19,
	/** a smithy, b 0 tools or 1 arms */
	forge: 20,
	/** a tile of an own wall as `tileOperand`. The gate is of wood or stone like the wall. */
	buildGate: 21,
	/** a tile of an own stone wall as `tileOperand` */
	buildTower: 22,
	/** a gate, b id of `GATE_MODES`. It shuts once nobody stands in it. */
	setGate: 23,
	/** a squad, b piece of a hostile wall */
	attackWall: 24,
	/** a squad of sappers, b damaged piece of an own wall. They go on to the next one. */
	mendWall: 25,
	/** a squad of sappers, b id of `GEAR`, c tile as `tileOperand`, d what it is for or 0 */
	buildGear: 26,
	/** a squad on foot, b own device, 0 to leave what it has */
	takeGear: 27,
	/** a own device, b piece of a hostile wall. For a sling also a squad or device. */
	useGear: 28,
	/** a squad, b hostile device */
	attackGear: 29,
	/** a squad on foot, b id of `THROWN`, c tile as `tileOperand` */
	throw: 30,
	/** a squad on foot, b tile as `tileOperand` */
	douse: 31,
	/** a squad on an own wall, b 0 or 1 */
	dropStones: 32,
	/** a tile of an own stone wall as `tileOperand`. A gate for own men only. */
	buildPostern: 33,
	/** a id of `FEUD_ANSWERS`. Once, by the receiver of the letter and only in peace. */
	answerFeud: 34,
	/** a id of `ADVANCES`. Takes the coins at once, nobody can call it off. */
	research: 35,
	/** a id of `WARES`, b 0 none, 1 buy, 2 sell, c price steps, d stock that is filled up to or stays */
	preset: 36,
	/** a landing, b id of the second ware or -1, c pieces of it that stay in the store */
	staple: 37,
	/** a market, b id of the ware or -1, c pieces of it that stay in the store */
	cart: 38,
	/** a 0 or 1: missing wood and stone of a building site are paid with coins */
	exchange: 39,
	/** a barracks, b troop id. Spearmen or archers for coins, there at once. */
	hire: 40,
	/** Takes coins and food. Nobody can call it off. */
	marketDay: 41,
	/** a an own gate. Falls at once, whoever stands below it. */
	dropGate: 42,
	/** a and b the ends of a moat as `tileOperand` */
	buildMoat: 43,
	/** a and b the ends of an outwall as `tileOperand` */
	buildOutwall: 44,
	/** a a piece of an own stone wall: its whole stretch gets hoardings */
	buildHoarding: 45,
	/** a an own squad on foot, b 1 = into the keep, 0 = out of it */
	garrison: 46,
	/** a squad on foot, b north-west tile of the outwork as `tileOperand` */
	buildOutwork: 47,
	/** a squad on foot, b north-west tile of the camp as `tileOperand` */
	buildCamp: 48,
} as const;
export type CommandKind = keyof typeof COMMANDS;

/** What is laid out in a line. Index = id. */
export const LINES = ["way", "palisade", "wall"] as const;
export type LineKind = (typeof LINES)[number];
/** The same with those that need research. Index = id for `planLine`. */
export const EVERY_LINE = [...LINES, "moat"] as const;
/** Every line there is. Index = id for `planLine`. */
export const LAID_LINES = [...EVERY_LINE, "outwall"] as const;
export type LaidLine = (typeof EVERY_LINE)[number];
export type AnyLine = (typeof LAID_LINES)[number];

/** What stands on a tile of a wall. Index = id. The last three are built into a wall. */
export const WALL_PARTS = [
	"palisade",
	"wall",
	"palisadeGate",
	"gate",
	"tower",
] as const;
export type WallPart = (typeof WALL_PARTS)[number];
/** An outwall is a low wall: `WallPiece.isOutwall`. */
export const OUTWALL_ID = WALL_PARTS.length;

/** Damage as one sees it, each a third of the strength. Index = id. */
export const WALL_STAGES = [
	"intact",
	"damaged",
	"brittle",
	"collapsed",
] as const;
export type WallStage = (typeof WALL_STAGES)[number];

/** Index = id. */
export const GATE_MODES = [
	/** The own side passes, enemies do not. */
	"automatic",
	/** Enemies pass as well. */
	"open",
	"shut",
] as const;
export type GateMode = (typeof GATE_MODES)[number];

export interface Tile {
	x: number;
	y: number;
}

/** A tile as one operand of a command. */
export function tileOperand({ x, y }: Tile): number {
	return (x & 0xffff) | (y << 16);
}

/** What a line finds on a tile. Index = id. */
export const SPOTS = [
	"new",
	/** There is one already, it costs nothing. */
	"paved",
	/** Bridge or ford, stays as it is and costs nothing. */
	"crossing",
	"blocked",
] as const;
export type Spot = (typeof SPOTS)[number];

/** Parts of the state with a checksum of their own, in the order of `sim_checksums`. */
export const PARTS = [
	"map",
	"core",
	"players",
	"buildings",
	"workers",
	"squads",
	"projectiles",
	"opponent",
] as const;
export type Part = (typeof PARTS)[number];

/** Index = result of `sim_load` and `sim_prove`. `ok` means loaded. */
export const SAVE_PROBLEMS = [
	"ok",
	"notASave",
	"otherFormat",
	/** Made by another version of the simulation. */
	"otherRules",
	/** The seed gives another map than the one it was played on. */
	"otherMap",
	"damaged",
] as const;
export type SaveProblem = Exclude<(typeof SAVE_PROBLEMS)[number], "ok">;

/** Index = result of `sim_schedule`. */
export const RECEIPTS = [
	"accepted",
	/** The same command is waiting already. */
	"waiting",
	/** Its step is over. Whoever drops it alone drifts apart from the others. */
	"tooLate",
	/** Another command waits under the same step, player and number. */
	"conflict",
	"tooFarAhead",
	/** Unknown player or negative number. */
	"unknown",
	/** The match is decided, no further step will come. */
	"matchOver",
] as const;

export const FORMATIONS = ["line", "wedge", "shieldWall"] as const;
export type Formation = (typeof FORMATIONS)[number];

export const ORDERS = ["idle", "move", "attack", "hold", "retreat"] as const;
export type Order = (typeof ORDERS)[number];

/** A squad this near to the wall of the castle or a barracks can be filled up. */
export const HOME_REACH_TILES = 7;
/** Squads whose centers are this close can merge. */
export const MERGE_REACH_TILES = 6;
/** From this tick on buildings take more and more damage. */
export const WALLS_WEAR_FROM_TICK = 22 * 60 * TICKS_PER_SECOND;
/** From this tick on both castles lose hit points, every `DECAY_STEP_TICKS`. */
export const DECAY_FROM_TICK = 40 * 60 * TICKS_PER_SECOND;
export const DECAY_STEP_TICKS = 10 * TICKS_PER_SECOND;
/** Rise a building bears, per tile of its edge. */
export const MAX_SLOPE_PER_TILE_METERS = 0.55;

/** What a figure does, for its animation. */
export const ACTIVITIES = ["stand", "walk", "work", "fight", "shoot"] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** Why a building does not work. */
export const STALLS = [
	"none",
	"noWorkers",
	"storageFull",
	"noPath",
	"underConstruction",
	/** The ware that is worked up here is missing. `Trade` tells why. */
	"noMaterial",
] as const;
export type Stall = (typeof STALLS)[number];

export const EVENTS = [
	/** a building kind */
	"buildingFinished",
	/** a building kind */
	"buildingLost",
	/** a troop kind */
	"squadReady",
	/** a troop kind */
	"squadLost",
	/** own building or squad is hit; at most once in 15 s, a hit at home counts for itself */
	"underAttack",
	/** the computer announces its attack. a = seconds until it marches */
	"feud",
	"hungry",
	"residentLeft",
	"residentArrived",
	/** both castles fall into decay in a long feud. a = seconds until it begins, 0 when it does */
	"decay",
	/** a squad stopped because its way was closed on the march */
	"noWay",
	/** a wall part */
	"wallLost",
	/** a men stood on the piece that gave way */
	"menFellWithWall",
	/** a piece is hit; told as seldom as `underAttack` */
	"wallAttacked",
	/** sappers have finished their work */
	"wallMended",
	/** a the ware that sappers need: wood or stone */
	"sappersWait",
] as const;
/** Their ids go on behind `EVENTS`. Where nothing else is said, a = id of `GEAR`. */
export const SIEGE_EVENTS = [
	"gearReady",
	"gearLost",
	"gearBurns",
	/** nobody serves it any more */
	"gearDecays",
	"ladderFell",
	/** a wall part */
	"wallBurns",
	"fireOut",
	/** the first man of the owner of the event has come up a ladder */
	"menOnWall",
	/** For the owner of the wall, a = number of the device. */
	"ladderAtWall",
	"ramAtWall",
	"slingAtWall",
] as const;
export const ALL_EVENTS = [...EVENTS, ...SIEGE_EVENTS] as const;
/** Their ids go on behind `ALL_EVENTS`. */
export const TRUCE_EVENTS = [
	/** The owner has written, a = id of his house. */
	"feudLetter",
] as const;
export const EVERY_EVENT = [...ALL_EVENTS, ...TRUCE_EVENTS] as const;
/** Only in matches with research. Their ids go on behind `EVERY_EVENT`; a = id of `ADVANCES`. */
export const RESEARCH_EVENTS = [
	"researchDone",
	/** Nobody has written for half a minute. */
	"researchHalted",
	"marketDayOver",
	/** player = whose castle it is, as for the next one. */
	"encirclementBegins",
	"encirclementEnds",
] as const;
export const EVENT_KINDS = [...EVERY_EVENT, ...RESEARCH_EVENTS] as const;
/** Their ids go on behind `EVENT_KINDS`. */
export const BASTION_EVENTS = [
	/** The castle of the owner has lost its last hit points, but men hold the keep. */
	"keepHolds",
] as const;
export const NAMED_EVENTS = [...EVENT_KINDS, ...BASTION_EVENTS] as const;
export type EventKind = (typeof NAMED_EVENTS)[number];

/** Index = id. */
export const RESEARCH_WAYS = ["trade", "fortress", "war"] as const;
export type ResearchWay = (typeof RESEARCH_WAYS)[number];
/** Steps of each way. */
export const RESEARCH_STEPS = 5;
/** Seven of each way: step 1 and 2, both choices of 3, step 4, both choices of 5. Index = id. */
export const ADVANCES = [
	"marketOrder",
	"staple",
	"tollRight",
	"escortRight",
	"exchange",
	"hiredTroops",
	"marketDay",
	"masonsLodge",
	"portcullis",
	"moat",
	"outwall",
	"hoardings",
	"keep",
	"outwork",
	"smithcraft",
	"marchOrder",
	"lanceCharge",
	"spearWall",
	"fieldCamp",
	"masterArmourer",
	"encirclement",
] as const;
export type Advance = (typeof ADVANCES)[number];

/** `sim_research_definitions`: for each advance way, step, alternative or -1, coins, ticks. */
export const RESEARCH_DEFINITIONS = {
	version: 0,
	advances: 1,
	/** Words of each. */
	stride: 2,
	/** Id of the first of `RESEARCH_BUILDINGS`. */
	first: 3,
	buildings: 4,
	/** Words of each, laid out as for all others. */
	buildingStride: 5,
	scribes: 6,
	length: 7,
} as const;

/** `sim_research` of the player. Empty in a match without research. */
export const RESEARCH = {
	/** One bit for each of `ADVANCES`. */
	known: 0,
	/** Id or -1. */
	running: 1,
	/** Steps of a single scribe that are still missing. */
	left: 2,
	/** Who writes right now. */
	scribes: 3,
	/** 1 with a finished scriptorium. */
	hasDesk: 4,
	/** As `known` for the other house, -1 until the match is over. */
	foe: 5,
	/** For each of `ADVANCES` what an order would be answered with. */
	answers: 6,
} as const;

export interface AdvanceRules {
	way: ResearchWay;
	/** 1 to `RESEARCH_STEPS`. */
	step: number;
	/** Shuts this one out in the same match. */
	alternative: Advance | null;
	coins: number;
	/** With all scribes. */
	ticks: number;
}

export interface ResearchRules {
	advances: Readonly<Record<Advance, AdvanceRules>>;
	/** Index = place in `RESEARCH_BUILDINGS`. */
	buildings: readonly ResearchBuildingDefinition[];
	/** How many write at the same time. */
	scribes: number;
}

export interface ResearchState {
	known: ReadonlySet<Advance>;
	running: { advance: Advance; left: number } | null;
	scribes: number;
	hasDesk: boolean;
	/** `null` until the match is over. */
	foe: ReadonlySet<Advance> | null;
	answers: Readonly<Record<Advance, Reason>>;
}

/** `sim_trade_rights`: what the player set for the steps of trade. Empty without research. */
export const TRADE_RIGHTS = {
	/** 1 while missing goods are paid with coins. */
	exchange: 0,
	/** Coins for a thousand pieces. */
	woodRate: 1,
	stoneRate: 2,
	/** Pieces that a staple holds. */
	pile: 3,
	/** For each of `WARES`: 0 none, 1 buy, 2 sell, then price steps and stock. */
	presets: 4,
	presetStride: 3,
	/**
	 * Behind the presets the number of staples, for each landing, second ware or -1, its reserve
	 * and both piles; then the number of sites, for each id, wood, stone and the coins for them.
	 */
	stapleStride: 5,
	shareStride: 4,
} as const;

/** The market trades ten each second while price and stock allow it. */
export interface Preset {
	isSale: boolean;
	/** Sells from this price step on, or buys up to it. */
	steps: number;
	/** Stays in the store, or is filled up to. */
	stock: number;
}

export interface StapleState {
	/** The first ware is the cargo of the landing. */
	second: Ware | null;
	/** Pieces of the second ware that stay in the store. */
	reserve: number;
	/** Pieces of both wares at the jetty. */
	piles: readonly [number, number];
}

export interface TradeRights {
	presets: Readonly<Record<Ware, Preset | null>>;
	exchange: {
		isOn: boolean;
		/** Coins for a thousand pieces, rounded up for each ware. */
		perThousand: Readonly<Record<"wood" | "stone", number>>;
	};
	/** Pieces that a staple holds; two wares share it. */
	pile: number;
	/** Key = id of the own landing. */
	staples: ReadonlyMap<number, StapleState>;
	/**
	 * Wood and stone that were paid with coins, and the coins. Key = id of the site; for hoardings
	 * and an outwork that of a piece.
	 */
	shares: ReadonlyMap<number, Goods>;
}

/** `sim_field_craft`: three words for each squad that makes use of the art of war. */
export const FIELD_CRAFT = { squad: 0, state: 1, value: 2, stride: 3 } as const;

/** Index + 1 = id. Run-ups only of the own squads. */
export const FIELD_CRAFT_STATES = [
	/** Spearmen who hold keep riders off before their front. */
	"spears",
	/** `value` is the way that is missing until a charge breaks through, 1024 to a tile. */
	"runUp",
	/** `value` is the number of steps in which riders still break through. */
	"charge",
] as const;

/** Way of riders before their charge breaks through: `RUN_UP` in `field_craft.rs`. */
export const RUN_UP_TILES = 4;

/**
 * `sim_strongholds`. Behind the head come the number of own gates with a portcullis and
 * `gateStride` words for each, the number of damaged own pieces that masons look after and
 * `damageStride` words for each, the number of moats, each as `moatHead` words and its tiles.
 */
export const STRONGHOLDS = {
	gateRest: 0,
	/** Wood for a tile of a moat. */
	moatWood: 1,
	moatTicks: 2,
	/** Tiles per side of the land. */
	size: 3,
	lists: 4,
	gateStride: 4,
	damageStride: 2,
	moatHead: 5,
	/** Hostile gates that rest. This list is missing if there are none. */
	hostileStride: 2,
} as const;

export interface GateDrop {
	/** Steps until it can fall again. */
	rest: number;
	/** What the order would be answered with now. */
	answer: Reason;
	/** Enemies who stood below it when it fell last. Only while it rests. */
	thrown: number;
}

export interface Strongholds {
	gateRestTicks: number;
	/** For each tile. */
	moatPrice: Goods;
	/** Own gates, key = id of the piece. */
	gates: ReadonlyMap<number, GateDrop>;
	/** Own damaged pieces and why the masons rest there, `ok` if they work. */
	damaged: ReadonlyMap<number, Reason>;
	/** Of both sides, by id. */
	moats: readonly Stretch[];
	/** Steps that fallen portcullises of the other side still rest, key = id of the piece. */
	hostileRests?: ReadonlyMap<number, number>;
}

/**
 * `sim_commerce`. Behind the head come the coins for the next lot of each of `WARES`, then five
 * lists, each with its number first: carts of the own markets, resting barracks, squads with
 * hired men and whoever drives for trade. Empty without research.
 */
export const COMMERCE = {
	/** Id of the landing that takes toll, or -1. */
	landing: 0,
	/** Index of `TOLL_STOPS` + 1, or 0. */
	stop: 1,
	toll: 2,
	hireCoins: 3,
	hireRest: 4,
	cartJourney: 5,
	cartPause: 6,
	dayCoins: 7,
	dayFood: 8,
	dayTicks: 9,
	dayLeft: 10,
	dayRest: 11,
	dayAnswer: 12,
	foeDayLeft: 13,
	prices: 14,
	/** Market, ware or -1, reserve, steps until the next cart, 1 with a way. */
	routeStride: 5,
	/** Barracks, steps left. */
	restStride: 2,
	/** Squad, hired men. */
	menStride: 2,
	/** Id, owner or -1, 1 for a cart, ware or -1, amount, x, y as fixed point, heading. */
	wagonStride: 8,
} as const;

/** Why no merchant pays toll. Index + 1 = id. */
export const TOLL_STOPS = ["noWorkers", "enemyNear", "noWay"] as const;
export type TollStop = (typeof TOLL_STOPS)[number];

/** What a market sends over land. */
export interface CartRoute {
	ware: Ware | null;
	/** Stays in the store. */
	reserve: number;
	/** Until the next cart may leave. */
	ticksLeft: number;
	hasWay: boolean;
}

export interface Wagon {
	id: number;
	/** `null` for a strange merchant. */
	owner: number | null;
	/** Otherwise a raft. */
	isCart: boolean;
	/** `null` for a strange merchant. */
	ware: Ware | null;
	amount: number;
	/** Tiles. */
	x: number;
	y: number;
	/** 0..1023 as for figures. */
	heading: number;
}

export interface Commerce {
	/** `landing`: the only one that takes toll, `null` without one or without the right. */
	toll: { landing: number | null; stop: TollStop | null; coins: number };
	hire: {
		price: Goods;
		restTicks: number;
		/** Steps left, key = id of the barracks. */
		rests: ReadonlyMap<number, number>;
		/** Hired men, key = id of an own squad. */
		men: ReadonlyMap<number, number>;
	};
	carts: {
		journeyTicks: number;
		pauseTicks: number;
		/** Key = id of an own market. */
		routes: ReadonlyMap<number, CartRoute>;
	};
	day: {
		price: Goods;
		/** How long it lasts. */
		ticks: number;
		ticksLeft: number;
		/** Steps until the next one may be called, with the rest of the running one. */
		rest: number;
		/** What the order would be answered with now. */
		answer: Reason;
		foeTicksLeft: number;
	};
	/** Coins for the next lot that is sold at the own market, also on its day. */
	sale: Record<Ware, number>;
	/** Strange merchants and the carts of both sides. */
	wagons: readonly Wagon[];
}

/** Bits of `CAMPAIGN.own` and `CAMPAIGN.foe`. */
export const CASTLE_SIDES = ["north", "east", "south", "west"] as const;
export type CastleSide = (typeof CASTLE_SIDES)[number];

/**
 * `sim_campaign`. Behind the head come the words of a camp as for every building, then the
 * number of own sites of gear, and for each its id and the hands that work on it.
 */
export const CAMPAIGN = {
	/** Steps until a ring is closed. */
	closing: 0,
	/** Three words: bits of `CASTLE_SIDES`, steps since all are held or -1, 1 = closed. */
	own: 1,
	foe: 4,
	/** Id of the own camp or -1, how many are hurt there, 1 = a refuge. */
	camp: 7,
	wounded: 8,
	isShelter: 9,
	mostHands: 10,
	definition: 11,
} as const;

/** How far the other side has closed in on a castle. */
export interface Ring {
	sides: Readonly<Record<CastleSide, boolean>>;
	/** Since all sides are held, `null` before. */
	heldTicks: number | null;
	isClosed: boolean;
}

export interface Campaign {
	closingTicks: number;
	/** Around the own castle, if the other house knows how. */
	own: Ring;
	/** Around the hostile castle, if the own house knows how. */
	foe: Ring;
	/** The own one, also unfinished. */
	camp: {
		id: number;
		wounded: number;
		/** Finished, and no enemy before it. */
		isShelter: boolean;
	} | null;
	/** So many build a device at most. */
	mostHands: number;
	/** Of the camp. */
	definition: ResearchBuildingDefinition;
	/** Hands at work, key = id of the gear under construction. */
	hands: ReadonlyMap<number, number>;
}

/**
 * `sim_bastions`: this head, then a number and the hoardings, a number and the outworks, a number
 * and the garrisons, always of both sides. Prices are of wood and stone.
 */
export const BASTIONS = {
	outwallStone: 0,
	outwallHp: 1,
	outwallTicks: 2,
	/** Centimetres. */
	outwallHeight: 3,
	hoardingWood: 4,
	hoardingTicks: 5,
	outworkWood: 6,
	outworkStone: 7,
	outworkTicks: 8,
	leastMen: 9,
	lists: 10,
	/** Id of the piece, steps until it is ready, steps that it still burns. */
	hoardingStride: 3,
	/** Owner, line of its pieces, steps until it is ready or -1, 1 = its squad builds. */
	outworkStride: 4,
	/** Owner, squad, troop, men, their strength, that of a whole man, answer to leaving. */
	garrisonStride: 7,
} as const;

export interface Hoarding {
	/** 0 once it stands. */
	readyTicks: number;
	/** 0 while it does not burn. */
	burnTicks: number;
}

export interface Outwork {
	owner: number;
	/** `WallPiece.line` of its pieces. */
	line: number;
	/** Until it is ready, `null` once it stands. */
	buildTicks: number | null;
	hasBuilders: boolean;
}

/** Men in the keep. They are no squad while they are inside. */
export interface Garrison {
	owner: number;
	/** Number that the squad had and gets again. */
	squad: number;
	kind: TroopKind;
	men: number;
	/** Of all men together, and of one who is whole. */
	hp: number;
	manHp: number;
	/** What the order to leave would be answered with. */
	answer: Reason;
}

interface Work {
	cost: Goods;
	buildTicks: number;
}

export interface Bastions {
	outwall: WallPartRules;
	/** For one piece. */
	hoarding: Work;
	outwork: Work;
	/** So many men hold a keep at least. */
	leastMen: number;
	/** Key = id of the piece that carries it. */
	hoardings: ReadonlyMap<number, Hoarding>;
	outworks: readonly Outwork[];
	garrisons: readonly Garrison[];
}

export interface FieldCraft {
	state: (typeof FIELD_CRAFT_STATES)[number];
	value: number;
}

/** What can be answered to the letter. Index = id. */
export const FEUD_ANSWERS = [
	/** The feud begins at the end of the grace. */
	"accept",
	/** For `CEDE_COINS`. The peace lasts two days longer, the own castle brings no food again. */
	"cede",
] as const;
export type FeudAnswer = (typeof FEUD_ANSWERS)[number];
/** Without them ceding is refused with `notEnoughGoods`. The other side does not get them. */
export const CEDE_COINS = 40;

/** The letter that announces the first feud. Without one `from` is -1. */
export const FEUD_LETTER = {
	/** 1 while it can still be answered. */
	open: 0,
	from: 1,
	/** Id of `HOUSES`. */
	house: 2,
	arrived: 3,
	/** First step in which both sides may attack again, -1 without grace. */
	end: 4,
	/** Id of `FEUD_ANSWERS` or -1. */
	answer: 5,
	hasGrace: 6,
	/** 1 while there is peace. */
	truce: 7,
	length: 8,
} as const;

/** Steps alone at a market until its right is won. */
export const RIGHT_TAKING_TICKS = 45 * TICKS_PER_SECOND;
/** Steps with all three rights, in sum, until the match is won. */
export const RIGHT_TERM_TICKS = 10 * 60 * TICKS_PER_SECOND;

/** How a match was set up, in the order of `sim_new_houses`. */
export const MATCH_SETUP = {
	/** Without a sign. */
	seed: 0,
	/** Index of DIFFICULTIES, -1 without a computer. */
	difficulty: 1,
	size: 2,
	seats: 3,
	/** Ids of HOUSES, -1 in a match without houses. */
	own: 4,
	foe: 5,
	length: 6,
} as const;
/** Everything that the start page chooses. */
export interface MatchSetup {
	seed: number;
	difficulty: Difficulty;
	land: Land;
	houses: Houses;
	/** Missing in a match without. */
	research?: boolean;
}

/** The rights of the markets in the order of MARKETS. */
export const MARKET_RIGHTS = {
	/** 1 as soon as they can be won. */
	open: 0,
	/** RIGHT for each market. */
	markets: 1,
	/** Steps with all three, per player. */
	held: 13,
	length: 15,
} as const;
export const RIGHT = {
	/** Player or -1. */
	owner: 0,
	/** Player who is about to take it, or -1. */
	claimant: 1,
	progress: 2,
	/** 1 while both sides stand there. */
	contested: 3,
	stride: 4,
} as const;

/** Reasons for the mood, as bits of `moodFlags`. */
export const MOOD_FLAGS = {
	hungry: 1,
	oneSidedFood: 2,
	variedFood: 4,
	tavern: 8,
	crowded: 16,
	recentLosses: 32,
	plentyOfFood: 64,
} as const;

/**
 * MAP: [version, width, height,
 *       terrain id per tile (width * height, row by row),
 *       ground height in cm per tile corner ((width + 1) * (height + 1)),
 *       castle x of player 0, y, castle x of player 1, y  (tile of the north-west corner)]
 * Water has its surface at height 0; its ground is negative.
 */
export const MAP_HEADER = 3;

/**
 * PLACES: [version, seed (as i32), count of starts, count of markets, length of the flow,
 *          x and y of the north-west castle tile of every seat, taken or not,
 *          x and y of the middle tile of every market in the order of MARKETS,
 *          course of the water per tile, layout of FLOW]
 * Empty for the land of 96 x 96 tiles.
 */
export const PLACES_HEADER = 5;

/** Index = place in `GameMap.markets`. */
export const MARKETS = ["bridge", "west", "ford"] as const;

/**
 * Course of the water on a tile: 0 is dry, `n` runs on to the neighbour `courses[n - 1]`, `end`
 * is the edge of the land or a lake. The surface is level, only the course says where it runs.
 */
export const FLOW = {
	dry: 0,
	courses: [
		[0, 1],
		[1, 1],
		[1, 0],
		[1, -1],
		[0, -1],
		[-1, -1],
		[-1, 0],
		[-1, 1],
	],
	end: 9,
} as const;

/**
 * DEFINITIONS: [version, building count, troop count,
 *   per building: size in tiles, cost of the 5 goods, build ticks, workers, hit points,
 *                 housing, storage, produced good or -1, amount per minute with all workers,
 *   per troop: cost of the 5 goods, training ticks, figures per squad, hit points per figure,
 *              range in fixed point, speed in fixed point per tick]
 */
export const DEFINITION_HEADER = 3;
export const BUILDING_DEFINITION_STRIDE = 13;
export const TROOP_DEFINITION_STRIDE = 10;

/**
 * SNAPSHOT: header, then the sections player, building, squad, figure, projectile, event in
 * this order, each `count * stride` long. Behind them one `REFILL` entry for each squad that is
 * being filled up; their number follows from the length of the buffer.
 */
export const SNAPSHOT_HEADER = {
	version: 0,
	tick: 1,
	/** -1 while the match runs, else the winning player */
	winner: 2,
	players: 3,
	buildings: 4,
	squads: 5,
	figures: 6,
	projectiles: 7,
	events: 8,
	/** Tick at which an announced attack marches, or -1. */
	feudTick: 9,
	length: 10,
} as const;

export const PLAYER = {
	/** Five goods from here on. */
	goods: 0,
	residents: 5,
	housing: 6,
	/** Residents without work who are not soldiers, and workers before a full store. */
	freeWorkers: 7,
	/** 0..100 */
	mood: 8,
	moodFlags: 9,
	soldiers: 10,
	/** Limit per good, coins excluded. */
	storage: 11,
	/** Own fallen soldiers. */
	fallen: 12,
	coinsEarned: 13,
	/** Per minute. */
	foodUse: 14,
	stride: 15,
} as const;

export const BUILDING = {
	id: 0,
	kind: 1,
	owner: 2,
	/** Tile of the north-west corner. */
	x: 3,
	y: 4,
	rotation: 5,
	hp: 6,
	maxHp: 7,
	/** 0..1000, 1000 is finished */
	progress: 8,
	workers: 9,
	maxWorkers: 10,
	priority: 11,
	stall: 12,
	/** Troop in training or -1. */
	training: 13,
	/** 0..1000 */
	trainingProgress: 14,
	/** Orders including the running one. */
	queue: 15,
	/** Current output per minute. */
	output: 16,
	stride: 17,
} as const;

export const SQUAD = {
	id: 0,
	owner: 1,
	kind: 2,
	/** Center of the living figures, fixed point. */
	x: 3,
	y: 4,
	figures: 5,
	maxFigures: 6,
	/** 0..1000 of the full strength */
	health: 7,
	/** 0..100 */
	morale: 8,
	order: 9,
	targetX: 10,
	targetY: 11,
	formation: 12,
	stride: 13,
} as const;

/** Soldiers, workers and carriers. Residents without work are not listed. */
export const FIGURE = {
	/** Never reused within a match. */
	id: 0,
	owner: 1,
	/** Troop id, or -1 for a civilian. */
	troop: 2,
	x: 3,
	y: 4,
	/** 0..1023 for a full turn, 0 looks south (+y), 256 looks east (+x) */
	heading: 5,
	activity: 6,
	/** Carried ware or -1. */
	carries: 7,
	/** Squad or -1. */
	squad: 8,
	stride: 9,
} as const;

export const PROJECTILE = {
	id: 0,
	fromX: 1,
	fromY: 2,
	toX: 3,
	toY: 4,
	/** 0..1000 of the way */
	progress: 5,
	stride: 6,
} as const;

export const EVENT = {
	kind: 0,
	owner: 1,
	x: 2,
	y: 3,
	a: 4,
	stride: 5,
} as const;

export const REFILL = {
	squad: 0,
	/** 0..1000 of the time until the next man comes */
	progress: 1,
	/** Reason why nobody comes at the moment, 0 if nothing is missing. */
	waitsFor: 2,
	stride: 3,
} as const;

/**
 * Then `count` tiles: number of the tile, id of `SPOTS`. Then 1 if this wall would cut own people,
 * own buildings or a castle off that has a way now, else 0.
 */
export const LINE_PLAN = {
	reason: 0,
	/** 5 values. For the new tiles only, also if something is in the way. */
	cost: 1,
	/** Tiles per side of the land. */
	size: 6,
	count: 7,
	tiles: 8,
	stride: 2,
} as const;

/**
 * Header, then `parts` times WALL_PART, then the number of pieces and each as WALL_PIECE, then
 * the number of rubble tiles and the tiles, then the number of men on a crown and their ids.
 */
export const WALLS = {
	/** Tiles per side of the land. */
	size: 0,
	/** Whoever shoots from a crown reaches so much farther, fixed point. */
	reach: 1,
	/** Percent of an arrow from below that hits somebody up there. */
	cover: 2,
	menPerPiece: 3,
	/** Percent of his full strength that a man loses who falls with a wall. */
	fall: 4,
	/** Hit points that one piece of wood or stone mends. */
	mendPerGood: 5,
	parts: 6,
	length: 7,
} as const;

export const WALL_PART = {
	/** 5 values. Gate and tower are paid on top of the wall they stand in. */
	cost: 0,
	hp: 5,
	buildTicks: 6,
	/** Centimetres. */
	height: 7,
	hasCrown: 8,
	stride: 9,
} as const;

export const WALL_PIECE = {
	id: 0,
	owner: 1,
	tile: 2,
	part: 3,
	stage: 4,
	hp: 5,
	line: 6,
	isUp: 7,
	/** What is being built in, or -1. */
	becomes: 8,
	/** Step in which the piece, or what it becomes, is ready. */
	ready: 9,
	mode: 10,
	state: 11,
	/** Bits in the order of `WALL_SIDES`. */
	stairs: 12,
	stride: 13,
} as const;

export const WALL_SIDES = ["south", "east", "north", "west"] as const;
export type WallSide = (typeof WALL_SIDES)[number];

/** Index = id. */
export const GEAR = ["ladder", "ram", "sling", "shelter"] as const;
export type GearKind = (typeof GEAR)[number];
/** Index = id. */
export const THROWN = ["pitch", "bees"] as const;
export type ThrownKind = (typeof THROWN)[number];

/** Values of a siege. Behind them the number of devices and each as SIEGE_GEAR. */
export const SIEGE_DEFINITIONS = {
	version: 0,
	crewMin: 1,
	crewMost: 2,
	decay: 3,
	raise: 4,
	climbEvery: 5,
	ramWork: 6,
	ramHit: 7,
	slingEvery: 8,
	slingHit: 9,
	slingNear: 10,
	slingFar: 11,
	throwReach: 12,
	/** What men on a wall reach farther. */
	crownReach: 13,
	fire: 14,
	fireRest: 15,
	bees: 16,
	beesRest: 17,
	beesReach: 18,
	stonesEvery: 19,
	stonesMen: 20,
	stonesHarm: 21,
	douse: 22,
	douseReach: 23,
	/** Prices, one word for each of GOODS. */
	pitchCost: 24,
	beesCost: 29,
	posternCost: 34,
	gear: 39,
	length: 40,
} as const;

export const SIEGE_GEAR = { cost: 0, work: 5, hp: 6, stride: 7 } as const;

/**
 * Header, then eight lists, each behind its number of entries: devices as GEAR_STATE; fires as
 * tile, ticks they burn, ticks until the place may burn again, side that threw the pitch or -1;
 * swarms as x, y and the same two ticks;
 * stones in the air as SIEGE_STONE; burning pieces of walls as piece, ticks; squads that put
 * out a fire as squad, tile, ticks; small gates as piece; squads that drop stones.
 * The number of devices is part of the header.
 */
export const SIEGE = { size: 0, tick: 1, length: 2 } as const;

export const GEAR_STATE = {
	id: 0,
	owner: 1,
	kind: 2,
	/** 0 without a crew */
	squad: 3,
	x: 4,
	y: 5,
	hp: 6,
	workLeft: 7,
	crew: 8,
	work: 9,
	goal: 10,
	/** Index in WALL_SIDES */
	side: 11,
	burn: 12,
	push: 13,
	pushLimit: 14,
	climbers: 15,
	decaysIn: 16,
	isStung: 17,
	isStanding: 18,
	stride: 19,
} as const;

export const SIEGE_STONE = {
	id: 0,
	owner: 1,
	fromX: 2,
	fromY: 3,
	toX: 4,
	toY: 5,
	start: 6,
	land: 7,
	stride: 8,
} as const;

/**
 * Then the trodden ways, each as its number of tiles and the tiles. Then the number of
 * stretches, each as `STRETCH`, its number of tiles and the tiles.
 */
export const WAYS = {
	/** Tiles per side of the land. */
	size: 0,
	/** Tiles of one order at most. */
	longest: 1,
	/** 5 values */
	pricePerTile: 2,
	trails: 7,
} as const;

export const STRETCH = {
	id: 0,
	owner: 1,
	line: 2,
	begunTick: 3,
	buildTicks: 4,
	length: 5,
} as const;

/**
 * Behind DEFINITIONS in the same message, with the buildings that came later: header, then
 * `count` buildings as there, then for each kind of building the id of the dish
 * it makes or -1.
 */
export const FOLK_DEFINITIONS = {
	version: 0,
	/** Id of the first building in this list. */
	first: 1,
	count: 2,
	moodBase: 3,
	/** Below it people leave. */
	leavingMood: 4,
	/** From it on people come. */
	arrivalMood: 5,
	/** From the middle of a well to the middle of a home, fixed point. */
	wellReach: 6,
	buildings: 7,
} as const;

/** Header, then the sections people (one for each player), home and well in this order. */
export const FOLK_HEADER = {
	version: 0,
	players: 1,
	homes: 2,
	wells: 3,
	length: 4,
} as const;

export const FOLK = {
	/** Present effect of each cause. `moodBase` and all of them give the mood. */
	parts: 0,
	/** Where the effects are heading. */
	wanted: 8,
	target: 16,
	/** Food in the store by dish. */
	larder: 17,
	/** The rest of the food, of no particular kind. */
	castleStock: 20,
	/** 1 for each dish that counts for the variety. */
	onTable: 21,
	/** Hands wanted at work that nobody is free for. */
	missingWorkers: 24,
	/** Homes without water, empty ones included. */
	dryHomes: 25,
	movement: 26,
	hasFoes: 27,
	/** While `restless`: time until the first one leaves. */
	unrestTicks: 28,
	/** So long the last feast still has an effect. */
	feastEffect: 29,
	/** So long there is no other one. */
	feastPause: 30,
	/** Food for a feast. */
	feastCost: 31,
	/** Food that is still missing for a feast. */
	feastMissing: 32,
	stride: 33,
} as const;

/** The castle and finished houses. */
export const HOME = { id: 0, residents: 1, hasWater: 2, stride: 3 } as const;

/** Finished wells. */
export const WELL = { id: 0, houses: 1, stride: 2 } as const;

/**
 * Behind FOLK_DEFINITIONS in the same message: header, `count` buildings as in DEFINITIONS, but
 * each with three more numbers: ware it needs or -1, pieces of it for a turn, pieces a turn
 * gives. What it produces is a ware. Then for each ware the coins for a lot by raft, for buying
 * at 0 to `steps` steps above rest and for selling at 0 to `steps` steps below, 0 for wares that
 * nobody trades.
 */
export const WORKS_DEFINITIONS = {
	version: 0,
	/** Id of the first building in this list. */
	first: 1,
	count: 2,
	wares: 3,
	/** Farthest a price gets from rest. */
	steps: 4,
	lot: 5,
	largestRaft: 6,
	raftJourney: 7,
	raftPause: 8,
	toolTicks: 9,
	armedPercent: 10,
	buildings: 11,
} as const;
export const WORK_DEFINITION_STRIDE = BUILDING_DEFINITION_STRIDE + 3;

/**
 * Header with the steps of all prices, then the sections trader (one for each player), site,
 * raft and lack in this order.
 */
export const TRADE_HEADER = {
	version: 0,
	players: 1,
	sites: 2,
	rafts: 3,
	lacks: 4,
	/** One for each ware. */
	prices: 5,
	length: 17,
} as const;

export const TRADER = {
	stock: 0,
	armed: 12,
	hasBread: 13,
	stride: 14,
} as const;

/** Finished workplaces that make a ware or wear out tools, and landings. */
export const SITE = {
	id: 0,
	supply: 1,
	ready: 2,
	/** Ware or -1. */
	makes: 3,
	toolTicks: 4,
	/** Ware or -1. */
	cargo: 5,
	reserve: 6,
	/** 0..1000 */
	raftProgress: 7,
	river: 8,
	stride: 9,
} as const;

export const RAFT = {
	id: 0,
	owner: 1,
	ware: 2,
	amount: 3,
	/** Fixed point. */
	x: 4,
	y: 5,
	/** As for figures. */
	heading: 6,
	ticksLeft: 7,
	stride: 8,
} as const;

export const LACK = {
	player: 0,
	stalled: 1,
	ware: 2,
	cause: 3,
	kind: 4,
	/** Or -1. */
	building: 5,
	need: 6,
	supply: 7,
	stride: 8,
} as const;

/**
 * Behind WORKS_DEFINITIONS in the same message: header, then each kind of troops as `WAR_TROOP`, then for each of `FORMATIONS` four values in
 * percent: speed, attack, harm in close combat, harm from arrows.
 */
export const WAR_DEFINITIONS = {
	version: 0,
	kinds: 1,
	/** In cm. */
	higherBy: 2,
	heightPercent: 3,
	rallyMorale: 4,
	lostAfter: 5,
	mend: 6,
	help: 7,
	mendPerWood: 8,
	wedgeOnShields: 9,
	troops: 10,
	formationStride: 4,
} as const;

/** Begins like a troop in DEFINITIONS. */
export const WAR_TROOP = {
	damage: TROOP_DEFINITION_STRIDE,
	/** Ticks between two blows or shots. */
	cooldown: 11,
	closeDamage: 12,
	siege: 13,
	arrowHarm: 14,
	shoots: 15,
	/** A bit for each of `FORMATIONS`. */
	formations: 16,
	counter: 17,
	/** Two buildings or -1. */
	needs: 18,
	/** One for each of `ALL_TROOPS`. */
	against: 20,
	stride: 26,
} as const;

/** Header, then `squads` entries as `WAR_SQUAD` and `arrows` entries as `ARROW`. */
export const WAR_HEADER = {
	version: 0,
	squads: 1,
	arrows: 2,
	length: 3,
} as const;

export const WAR_SQUAD = {
	id: 0,
	/** Bits of `WAR_FLAGS`. */
	flags: 1,
	/** Ground under the squad in cm. */
	ground: 2,
	stride: 3,
} as const;

export const WAR_FLAGS = {
	flees: 1,
	isHigher: 2,
	isLower: 4,
	works: 8,
	isArmed: 16,
} as const;

/**
 * Heights in cm above the water, in the order of the projectiles in SNAPSHOT. At the share `t`
 * of the way an arrow is `start + (end - start) * t + 4 * apex * t * (1 - t)` high.
 */
export const ARROW = {
	/** That of the projectile. */
	id: 0,
	start: 1,
	end: 2,
	/** Above the straight line, half way. */
	apex: 3,
	stride: 4,
} as const;

/**
 * Empty, or tiles per side of the land and then for each tile its distance to the target of the
 * squad and the number of the next tile, -1 for what is not known. Only for finding mistakes.
 */
export const WAY_FIELD = {
	size: 0,
	tiles: 1,
	distance: 0,
	next: 1,
	stride: 2,
} as const;

/** Why the computer needs a building. Index = id. */
export const TOWN_REASONS = [
	"hunger",
	"emptyStore",
	"moreFood",
	"wood",
	"stone",
	"beds",
	"mood",
	"army",
	"iron",
	"answer",
	"trade",
	"room",
	"guard",
	/** In matches with research. */
	"study",
] as const;
export type TownReason = (typeof TOWN_REASONS)[number];

/**
 * Empty without a computer. Food in tenths of a piece per minute, buildings and reasons by id, -1
 * for none. The needs follow each other from `needs` on. Only for finding mistakes.
 */
export const TOWN_PLAN = {
	player: 0,
	residents: 1,
	beds: 2,
	residentsGoal: 3,
	foodMade: 4,
	foodEaten: 5,
	sites: 6,
	siteLimit: 7,
	needsArmy: 8,
	/** Fields of `TOWN_NEED` without `rest`. */
	goal: 9,
	since: 12,
	/** Differs from the goal where a garden takes the place of a fisher. */
	siteKind: 13,
	siteX: 14,
	siteY: 15,
	/** One number for each good. */
	missing: 16,
	needCount: 21,
	needs: 22,
} as const;

export const TOWN_NEED = {
	kind: 0,
	why: 1,
	stage: 2,
	/** Ticks until it is tried again. */
	rest: 3,
	stride: 4,
} as const;

export interface GameMap {
	width: number;
	height: number;
	terrain: Uint8Array;
	/** Meters per tile corner. */
	heights: Float32Array;
	castles: readonly { x: number; y: number }[];
	/**
	 * This and all that follows only on new lands. Gives the same map again, together with its
	 * size and the number of `starts`.
	 */
	seed?: number;
	/** North-west castle tile of every seat. The first two are `castles`. */
	starts?: readonly { x: number; y: number }[];
	/** Middle tiles, order of `MARKETS`. */
	markets?: readonly { x: number; y: number }[];
	/** Layout of `FLOW`. */
	flow?: Uint8Array;
}

export type Goods = Record<Good, number>;

export interface BuildingDefinition {
	kind: BuildingKind;
	size: number;
	cost: Goods;
	buildSeconds: number;
	workers: number;
	hp: number;
	housing: number;
	storage: number;
	produces: Good | null;
	perMinute: number;
	/** Only where food is made. */
	dish?: Dish;
}

export interface ResearchBuildingDefinition
	extends Omit<BuildingDefinition, "kind"> {
	kind: ResearchBuildingKind;
}

export interface WorkDefinition
	extends Omit<BuildingDefinition, "kind" | "produces" | "dish"> {
	kind: WorkKind;
	/** The smithy makes tools or, if told so, arms. */
	produces: Ware | null;
	/** Taken from the store for one turn. */
	input: { ware: Ware; amount: number } | null;
	/** Pieces from one turn. */
	load: number;
}

/** Coins for one lot. */
export interface WarePrices {
	/** Index = steps above rest; below rest the first one holds. */
	buy: readonly number[];
	/** Index = steps below rest; above rest the first one holds. */
	sell: readonly number[];
	/** Always the same, however much goes down the river. */
	raft: number;
}

export interface WorksDefinition {
	buildings: readonly WorkDefinition[];
	/** Without coins and bread, which nobody trades. Food does not go by raft. */
	prices: Readonly<Partial<Record<Ware, WarePrices>>>;
	/** Pieces that change hands at once. */
	lot: number;
	largestRaft: number;
	raftJourneyTicks: number;
	/** From one raft of a landing to the next. */
	raftPauseTicks: number;
	/** So long a workplace works faster with one tool. */
	toolTicks: number;
	/** Damage of a soldier with arms from the smithy, 100 without them. */
	armedPercent: number;
}

export interface FolkDefinition {
	moodBase: number;
	leavingMood: number;
	arrivalMood: number;
	wellReachTiles: number;
}

export interface TroopDefinition {
	kind: TroopKind;
	cost: Goods;
	trainSeconds: number;
	figures: number;
	hp: number;
	rangeTiles: number;
	tilesPerSecond: number;
}

/** Percents are 100 where nothing changes. */
export interface WarTroopDefinition extends TroopDefinition {
	damage: number;
	/** From one blow or shot to the next. */
	attackSeconds: number;
	/** Archers draw the knife on whoever stands next to them. */
	closeDamage: number;
	/** Damage against buildings. */
	siegePercent: number;
	/** How much of an arrow gets through. */
	arrowHarmPercent: number;
	shoots: boolean;
	formations: readonly Formation[];
	/** Whom to send against them. */
	counter: TroopKind;
	/** Finished buildings without which nobody can be trained. */
	needs: readonly BuildingKind[];
	/** Damage in close combat by the kind of the defender. */
	against: Readonly<Record<TroopKind, number>>;
}

/** All values in percent. */
export interface FormationDefinition {
	speed: number;
	attack: number;
	/** Damage taken in close combat. */
	closeHarm: number;
	/** Damage taken from arrows. */
	arrowHarm: number;
}

export interface WarDefinition {
	/** Index = id of `ALL_TROOPS`. */
	troops: readonly WarTroopDefinition[];
	formations: Readonly<Record<Formation, FormationDefinition>>;
	/** Whoever stands so much higher than his foe does `heightPercent` of the damage. */
	higherByMeters: number;
	heightPercent: number;
	/** At the castle a fleeing squad obeys again from this morale on. */
	rallyMorale: number;
	/** It leaves the field when it has got no nearer to the castle for so long. */
	lostAfterTicks: number;
	/** Hit points that one blow of a sapper gives back to a building. */
	mend: number;
	/** Steps of a builder that one blow of a sapper is worth. */
	help: number;
	/** Hit points that one piece of wood is good for. */
	mendPerWood: number;
	/** Damage of a wedge against a shield wall, on top of the values of both. */
	wedgeOnShieldsPercent: number;
}

export interface Definitions {
	buildings: readonly BuildingDefinition[];
	/** Only `TROOPS`. All of them are in `war`. */
	troops: readonly TroopDefinition[];
	/** From the real simulation always. */
	folk?: FolkDefinition;
	/** From the real simulation always. */
	works?: WorksDefinition;
	/** From the real simulation always. */
	war?: WarDefinition;
	/** From the real simulation always. */
	siege?: SiegeRules;
	/** Only in a match with research. */
	research?: ResearchRules;
}

export interface WarSquadState {
	/** Runs to its castle and obeys nobody. */
	flees: boolean;
	/** Stands higher than the squad it fights and does more damage. */
	isHigher: boolean;
	/** Stands lower than the squad it fights and takes more damage. */
	isLower: boolean;
	/** Mends or helps to build. */
	works: boolean;
	/** At least half of the men have arms from the smithy. */
	isArmed: boolean;
	groundMeters: number;
}

export interface War {
	/** By id of the squad. */
	squads: ReadonlyMap<number, WarSquadState>;
	/** `ARROW` layout, in the order of `Snapshot.projectiles`. */
	arrows: Int32Array;
	arrowCount: number;
}

export interface PlayerState {
	goods: Goods;
	residents: number;
	housing: number;
	freeWorkers: number;
	mood: number;
	moodFlags: number;
	soldiers: number;
	storage: number;
	fallen: number;
	coinsEarned: number;
	foodUse: number;
}

export interface FolkState {
	/** `moodBase` and these together are always `PlayerState.mood`. */
	parts: Record<Cause, number>;
	/** Where the parts are heading, one point every two seconds. */
	wanted: Record<Cause, number>;
	/** The mood they are heading for. */
	target: number;
	larder: Record<Dish, number>;
	/** Food of no particular kind, and the bread. */
	castleStock: number;
	/** Dishes that count for the variety. */
	onTable: readonly Dish[];
	missingWorkers: number;
	dryHomes: number;
	movement: Movement;
	hasFoes: boolean;
	unrestTicks: number;
	feast: {
		effectTicks: number;
		pauseTicks: number;
		cost: number;
		missingFood: number;
	};
}

export interface HomeState {
	residents: number;
	hasWater: boolean;
}

export interface Folk {
	/** Index = player. */
	players: readonly FolkState[];
	/** By id of the building. */
	homes: ReadonlyMap<number, HomeState>;
	/** Houses that each well serves, by id of the building. */
	wells: ReadonlyMap<number, number>;
}

/** Why a workshop stands still: the first cause, however far back in the chain it is. */
export interface LackState {
	/** The workshop. */
	stalled: number;
	ware: Ware;
	cause: Shortage;
	/** Where the ware comes from. */
	kind: BuildingKind;
	/** Building with the cause, `null` if there is none yet. */
	building: number | null;
	/** Per minute, for all workshops together. */
	need: number;
	/** Per minute, at present. */
	supply: number;
}

export interface TraderState {
	/** Food includes the bread. */
	stock: Record<Ware, number>;
	/** Soldiers with arms from the smithy. */
	armed: number;
	/** Bread counts for the variety on the table. */
	hasBread: boolean;
	lacks: readonly LackState[];
}

export interface SiteState {
	/** Pieces that wait here to be worked up. */
	supply: number;
	/** Pieces that wait here to be carried off. */
	ready: number;
	makes: Ware | null;
	/** So long the present tool still holds, 0 without one. */
	toolTicks: number;
	/** What the rafts of a landing load. */
	cargo: Ware | null;
	reserve: number;
	/** 0..1 until the next raft lies ready. */
	raftProgress: number;
	/** River before a landing, 0 on a lake, -1 where no raft ever starts. */
	riverTiles: number;
}

/** Always runs with the water. Paid when `ticksLeft` is over, then it is gone. */
export interface RaftState {
	id: number;
	owner: number;
	ware: Ware;
	amount: number;
	/** Tiles. */
	x: number;
	y: number;
	/** 0..1023 as for figures. */
	heading: number;
	ticksLeft: number;
}

export interface Trade {
	/** Steps from rest, shared by both players: above 0 is dear, below cheap. */
	priceSteps: Record<Ware, number>;
	/** Index = player. */
	players: readonly TraderState[];
	/** By id of the building. */
	sites: ReadonlyMap<number, SiteState>;
	rafts: readonly RaftState[];
}

export interface BuildingState {
	id: number;
	kind: BuildingKind;
	owner: number;
	x: number;
	y: number;
	rotation: number;
	hp: number;
	maxHp: number;
	/** 0..1 */
	progress: number;
	workers: number;
	maxWorkers: number;
	priority: boolean;
	stall: Stall;
	training: TroopKind | null;
	/** 0..1 */
	trainingProgress: number;
	queue: number;
	output: number;
}

/** A building as it can stand on the land, also in a match with research. */
export interface StandingBuilding extends Omit<BuildingState, "kind"> {
	kind: StandingKind;
}

export interface RefillState {
	/** 0..1 until the next man comes. */
	progress: number;
	/** `notEnoughGoods`, `notEnoughResidents`, `squadBusy`, or `null` if men are coming. */
	waitsFor: Reason | null;
}

export interface SquadState {
	id: number;
	owner: number;
	kind: TroopKind;
	/** Tiles. */
	x: number;
	y: number;
	figures: number;
	maxFigures: number;
	/** 0..1 */
	health: number;
	morale: number;
	order: Order;
	targetX: number;
	targetY: number;
	formation: Formation;
	/** Only while the squad is being filled up to `maxFigures`. */
	refill?: RefillState;
}

export interface GameEvent {
	kind: EventKind;
	owner: number;
	/** Tiles. */
	x: number;
	y: number;
	a: number;
}

export interface FeudLetter {
	/** It waits for an answer. */
	isOpen: boolean;
	/** Player who has written it. */
	from: number;
	house: House;
	arrivedTick: number;
	/** First step in which both sides may attack again. `null` without grace. */
	endTick: number | null;
	answer: FeudAnswer | null;
	/** Whoever has taken up arms before gets none. */
	hasGrace: boolean;
	isTruce: boolean;
}

export interface MarketRight {
	owner: number | null;
	/** Who is about to take it, never the owner. */
	claimant: number | null;
	/** Steps he has stood there alone, less than `RIGHT_TAKING_TICKS`. */
	progress: number;
	/** Both sides stand there, so nothing moves. */
	isContested: boolean;
}

export interface MarketRights {
	/** From the end of the peace on they can be won. */
	isOpen: boolean;
	/** In the order of MARKETS. */
	markets: readonly MarketRight[];
	/** Index = player: steps with all three, in sum. `RIGHT_TERM_TICKS` win the match. */
	held: readonly number[];
}

/** One decoded snapshot. Figures and projectiles stay raw, the display reads them directly. */
export interface Snapshot {
	tick: number;
	/** `null` while the match runs. */
	winner: number | null;
	feudTick: number | null;
	players: readonly PlayerState[];
	buildings: readonly StandingBuilding[];
	squads: readonly SquadState[];
	/** `FIGURE` layout, `figureCount * FIGURE.stride` long. */
	figures: Int32Array;
	figureCount: number;
	/** `PROJECTILE` layout. */
	projectiles: Int32Array;
	projectileCount: number;
	events: readonly GameEvent[];
	/** From the real simulation always. */
	folk?: Folk;
	/** From the real simulation always. */
	trade?: Trade;
	/** From the real simulation always. */
	war?: War;
	/** `null` before there is one. From the real simulation always. */
	letter?: FeudLetter | null;
	/** Only in a match with houses, there from the real simulation always. */
	rights?: MarketRights;
	/** Only in a match with research. */
	research?: ResearchState;
	/** As `research`. */
	tradeRights?: TradeRights;
	/** As `research`. Key = id of the squad. */
	fieldCraft?: ReadonlyMap<number, FieldCraft>;
	/** As `research`. */
	strongholds?: Strongholds;
	/** As `research`. */
	commerce?: Commerce;
	/** As `research`. */
	campaign?: Campaign;
	/** As `research`. */
	bastions?: Bastions;
	/** Only after `watchWay`. */
	wayField?: WayField;
	/** Pieces of iron that each player bought at the market. From the real simulation always. */
	boughtIron?: readonly number[];
	/** Only after `watchTown`. */
	townPlan?: TownPlan;
}

export interface TownNeed {
	kind: StandingKind;
	why: TownReason;
	/** The lower, the more urgent. */
	stage: number;
}

/** What the computer needs, what it would build next and why. */
export interface TownPlan {
	player: number;
	residents: number;
	beds: number;
	residentsGoal: number;
	/** Pieces per minute, `made` with all planned workers. */
	food: { made: number; eaten: number };
	sites: number;
	siteLimit: number;
	needsArmy: boolean;
	/** `since` is the tick in which it chose this goal. */
	goal: (TownNeed & { since: number }) | null;
	site: { kind: StandingKind; x: number; y: number } | null;
	/** What the goal still costs beyond the stock. */
	missing: Goods;
	/** Most urgent first. `rest`: ticks until it is tried again. */
	needs: readonly (TownNeed & { rest: number })[];
}

/** The distance field that a squad follows. Tiles are numbered row by row. */
export interface WayField {
	/** Tiles per side of the land. */
	size: number;
	/** In tenths of a tile of grass, `null` where the simulation has not looked yet. */
	wayOf(tile: number): number | null;
	/** `null` at the target and where nothing is known. */
	nextOf(tile: number): number | null;
}

export interface TileSpot extends Tile {
	spot: Spot;
}

/** What an order for a line would do. */
export interface LinePlan {
	reason: Reason;
	/** For the new tiles only, also if something is in the way. */
	cost: Goods;
	/** The whole course from start to end. Empty if there is none. */
	tiles: readonly TileSpot[];
	/** A wall that would lock own people in or out. A warning, no reason to refuse it. */
	locksIn?: boolean;
}

export interface WallPartRules {
	/** For one tile. Gate and tower are paid on top of the wall they stand in. */
	cost: Goods;
	hp: number;
	buildTicks: number;
	heightMeters: number;
	/** Squads on foot can stand on it. */
	hasCrown: boolean;
}

export interface WallPiece extends Tile {
	id: number;
	owner: number;
	part: WallPart;
	/** A low wall before the high one. Its rules are `Walls.outwall`, those of `part` do not hold. */
	isOutwall?: true;
	stage: WallStage;
	hp: number;
	/** Pieces of one order have the same. They are torn down together, gates and towers alone. */
	line: number;
	/** Before that it is a building site that closes nothing. */
	isUp: boolean;
	/** The gate or tower that is being built in. The wall serves until then. */
	becomes: WallPart | null;
	readyTick: number;
	/** What the player wants of a gate, and what holds: it never shuts on somebody. */
	mode: GateMode;
	state: GateMode;
	/** Where men get up and down beside it. */
	stairs: readonly WallSide[];
}

export interface Walls {
	parts: Record<WallPart, WallPartRules>;
	/** Only in a match with research. */
	outwall?: WallPartRules;
	rules: {
		/** How much farther archers reach from a crown. */
		reachMeters: number;
		/** Percent of an arrow from below that hits somebody up there. */
		coverPercent: number;
		menPerPiece: number;
		/** Percent of his full strength that a man loses who falls with a wall. */
		fallPercent: number;
		/** Hit points that one piece of wood or stone mends. */
		mendPerGood: number;
	};
	pieces: readonly WallPiece[];
	/** What is left of fallen walls. Everybody passes, slowly. */
	rubble: readonly Tile[];
	/** Ids of the soldiers on a crown. */
	menOnTop: ReadonlySet<number>;
}

/** Strength, price and height of a piece. An outwall is a wall with rules of its own. */
export const rulesOf = (
	{ parts, outwall }: Walls,
	{ part, isOutwall }: Pick<WallPiece, "part" | "isOutwall">,
): WallPartRules => (isOutwall && outwall) || parts[part];

/** A line laid out with one order. Of use once `begunTick + buildTicks` is reached. */
export interface Stretch {
	id: number;
	owner: number;
	/** Walls are laid out in lines as well, but stand in `Walls` piece by piece. */
	line: "way" | "moat";
	begunTick: number;
	buildTicks: number;
	tiles: readonly Tile[];
}

/** Everybody is faster on trodden ways and finished stretches, whoever they belong to. */
export interface Ways {
	pricePerTile: Goods;
	/** Tiles of one order at most. */
	longest: number;
	/** There from the beginning, only on new lands. Nobody can tear them down. */
	trails: readonly (readonly Tile[])[];
	stretches: readonly Stretch[];
}

export type Speed = "paused" | "slow" | "normal" | "fast";
/** Steps per real second as a multiple of the normal speed. */
export const SPEED_FACTORS: Record<Speed, number> = {
	paused: 0,
	slow: 0.5,
	normal: 1,
	fast: 2,
};

export interface Command {
	kind: CommandKind;
	a?: number;
	b?: number;
	c?: number;
	d?: number;
}

/** Works once `tick` steps are done. `number` counts the commands of a player. */
export interface ScheduledCommand extends Command {
	tick: number;
	player: number;
	number: number;
}

/** Display to worker. */
export type ToWorker =
	| {
			type: "start";
			seed: number;
			difficulty: Difficulty;
			tempo?: number;
			land?: Land;
			houses?: Houses;
			research?: boolean;
	  }
	/** Answer: `previewed` or `notPreviewed`. */
	| { type: "preview"; request: number; seed: number; land: Land }
	| { type: "speed"; speed: Speed }
	| { type: "command"; request: number; command: Command }
	| {
			type: "canPlace";
			request: number;
			building: StandingKind;
			x: number;
			y: number;
			rotation: number;
	  }
	/** Answer: `planned`. */
	| { type: "planLine"; request: number; line: AnyLine; from: Tile; to: Tile }
	/** Answer: `answer`. */
	| { type: "planPart"; request: number; part: "gate" | "tower"; at: Tile }
	/** Answer: `answer`, what the order would be answered with. */
	| { type: "planSiege"; request: number; command: Command }
	/** Answer: from now on every snapshot has the field of this squad. */
	| { type: "watchWay"; squad: number | null }
	/** Answer: from now on every snapshot has the plan of the computer, or no longer. */
	| { type: "watchTown"; on: boolean }
	/** Answer: a snapshot and `saved`, or `notSaved`. */
	| { type: "save"; request: number }
	/** Answer: `started` and a snapshot as for `start`, or `refused`. */
	| { type: "load"; data: Int32Array; tempo?: number }
	/** The same after playing the match again. Until then nothing else is answered. */
	| { type: "prove"; data: Int32Array; tempo?: number };

/** Worker to display. Buffers are transferred, not shared. */
export type FromWorker =
	| {
			type: "started";
			map: Int32Array;
			definitions: Int32Array;
			/** Only on new lands. */
			places?: Int32Array;
			/** Only in a match with houses, also in a loaded one. */
			houses?: Houses;
			/** As `houses`. */
			setup?: MatchSetup;
			/** Layout: RESEARCH_DEFINITIONS. Only in a match with research. */
			research?: Int32Array;
	  }
	| {
			type: "previewed";
			request: number;
			map: Int32Array;
			places: Int32Array;
	  }
	/** The match that was running goes on. */
	| { type: "notPreviewed"; request: number; message: string }
	| { type: "planned"; request: number; data: Int32Array }
	/** `ways` only in the first one and whenever a stretch was added or removed. */
	| {
			type: "snapshot";
			data: Int32Array;
			ways?: Int32Array;
			/** Layout: WALLS. Only in the first one and whenever something about them changed. */
			walls?: Int32Array;
			/** Layout: SIEGE. Only in the first one and whenever something about it changed. */
			siege?: Int32Array;
			/** Layout: FOLK. */
			folk?: Int32Array;
			/** Layout: TRADE_HEADER. */
			trade?: Int32Array;
			/** Layout: WAR_HEADER. */
			war?: Int32Array;
			/** Layout: FEUD_LETTER. */
			letter?: Int32Array;
			/** Layout: MARKET_RIGHTS. Only in a match with houses. */
			rights?: Int32Array;
			/** Layout: RESEARCH. Only in a match with research. */
			research?: Int32Array;
			/** Layout: TRADE_RIGHTS. As `research`. */
			tradeRights?: Int32Array;
			/** Layout: FIELD_CRAFT. As `research`. */
			fieldCraft?: Int32Array;
			/** Layout: STRONGHOLDS. As `research`. */
			strongholds?: Int32Array;
			/** Layout: COMMERCE. As `research`. */
			commerce?: Int32Array;
			/** Layout: CAMPAIGN. As `research`. */
			campaign?: Int32Array;
			/** Layout: BASTIONS. As `research`. */
			bastions?: Int32Array;
			/** Layout: WAY_FIELD. Only after `watchWay`. */
			wayField?: Int32Array;
			/** Index = player. */
			boughtIron?: number[];
			/** Layout: TOWN_PLAN. Only after `watchTown`. */
			townPlan?: Int32Array;
	  }
	| { type: "answer"; request: number; reason: Reason }
	| { type: "saved"; request: number; data: Int32Array }
	/** No match has begun yet. */
	| { type: "notSaved"; request: number }
	/** The match that was running goes on. */
	| { type: "refused"; problem: SaveProblem }
	/** The simulation cannot go on. Only a new worker helps. */
	/** `isMissing`: the simulation never came, so nothing that was asked of it is to blame. */
	| { type: "failed"; message: string; isMissing?: true };

/**
 * What the display uses instead of the worker. `src/sim/client.ts` implements it.
 * If the worker fails, `start` rejects, before and after the failure, and `onFailure` is told.
 * Open answers to `command`, `canPlace` and `planLine` never come then: their match is gone.
 */
export interface SimClient {
	start(options: {
		seed: number;
		difficulty: Difficulty;
		/** Multiplies every speed, for tests. Default 1. */
		tempo?: number;
		/** Without it the match is on the first land of 96 x 96 tiles. */
		land?: Land;
		/** Only on a new land. */
		houses?: Houses;
		/** Research has to be earned, and the smithy with it. Only with houses. Default: without. */
		research?: boolean;
	}): Promise<{
		map: GameMap;
		definitions: Definitions;
		houses?: Houses;
		/** For playing the same again. Only in a match with houses, also in a loaded one. */
		setup?: MatchSetup;
	}>;
	setSpeed(speed: Speed): void;
	command(command: Command): Promise<Reason>;
	canPlace(
		building: StandingKind,
		x: number,
		y: number,
		rotation: number,
	): Promise<Reason>;
	onSnapshot(listener: (snapshot: Snapshot) => void): () => void;
	onFailure(listener: (message: string) => void): () => void;
	dispose(): void;
}

export interface SavingSimClient extends SimClient {
	/** Rejects if no match has begun or the worker has failed. */
	save(): Promise<Int32Array>;
	/** Rejects with `SaveRefused` if the data cannot be loaded, else like `start`. */
	load(
		data: Int32Array,
		options?: { tempo?: number },
	): ReturnType<SimClient["start"]>;
}

export interface LandSimClient extends SavingSimClient {
	/**
	 * Draws a land without beginning a match on it. A running match stands still meanwhile, on
	 * a large land for a good part of a second. Rejects if there is no such land.
	 */
	preview(options: { seed: number; land: Land }): Promise<GameMap>;
}

export interface WaySimClient extends LandSimClient {
	/** What `buildLine` would do. Changes nothing. */
	planLine(line: AnyLine, from: Tile, to: Tile): Promise<LinePlan>;
	/** Tells the present ways at once if a match has begun, then every change. */
	onWays(listener: (ways: Ways) => void): () => void;
	/** For finding mistakes: snapshots tell the field of this squad until it is `null`. */
	watchWay?(squad: number | null): void;
	/** For finding mistakes: snapshots tell the plan of the computer while this is on. */
	watchTown?(on: boolean): void;
}

export interface SiegeRules {
	/** `work` in ticks of one man. */
	gear: Record<GearKind, { cost: Goods; work: number; hp: number }>;
	pitch: { cost: Goods; ticks: number; restTicks: number };
	bees: { cost: Goods; ticks: number; restTicks: number; reachMeters: number };
	postern: Goods;
	crewMin: number;
	crewMost: number;
	decayTicks: number;
	raiseTicks: number;
	climbTicks: number;
	/** `work` in ticks of one man for each blow. */
	ram: { work: number; hit: number };
	slingTicks: number;
	slingHit: number;
	slingNearMeters: number;
	slingFarMeters: number;
	throwMeters: number;
	crownMeters: number;
	stones: { ticks: number; men: number; harm: number };
	douseTicks: number;
	douseMeters: number;
}

export interface GearState {
	id: number;
	owner: number;
	kind: GearKind;
	squad: number | null;
	/** Tiles. */
	x: number;
	y: number;
	hp: number;
	/** 0 once it is finished. */
	workLeft: number;
	crew: number;
	/** Towards the next blow or shot, or of raising a ladder. */
	work: number;
	goal: number | null;
	/** Side of the wall where a ladder stands. */
	side: WallSide;
	burnTicks: number;
	push: number;
	pushLimit: number;
	climbers: number;
	decaysInTicks: number;
	isStung: boolean;
	isStanding: boolean;
}

/** While it burns `ticksLeft` is above 0. Then the place cannot burn for `restTicks`. */
interface Lasting {
	x: number;
	y: number;
	ticksLeft: number;
	restTicks: number;
}

export interface Siege {
	gear: GearState[];
	/** `owner` threw it, `null` if nobody did. */
	fires: (Lasting & { owner: number | null })[];
	swarms: Lasting[];
	stones: {
		id: number;
		owner: number;
		from: Tile;
		to: Tile;
		startTick: number;
		landTick: number;
	}[];
	/** Ticks a piece of a wall still burns. */
	burningPieces: Map<number, number>;
	dousing: { squad: number; x: number; y: number; ticks: number }[];
	posterns: Set<number>;
	stoneSquads: Set<number>;
}

export interface WallSimClient extends WaySimClient {
	/** Whether a gate or tower could be built on a tile of a wall. Changes nothing. */
	planPart(part: "gate" | "tower", at: Tile): Promise<Reason>;
	/** Tells the present walls at once if a match has begun, then every change. */
	onWalls(listener: (walls: Walls) => void): () => void;
}

export interface SiegeSimClient extends WallSimClient {
	/** What an order of a siege would be answered with. Changes nothing. */
	planSiege(command: Command): Promise<Reason>;
	/** Tells the present state at once if a match has begun, then every change. */
	onSiege(listener: (siege: Siege) => void): () => void;
}

export interface ProvingSimClient extends SiegeSimClient {
	/**
	 * As `load`, but plays the match again and rejects unless the same comes out: for saves from
	 * another version and for files. Takes seconds after a long match and cannot be stopped, so
	 * whoever wants to give up disposes of the client. Rejects with another error than
	 * `SaveRefused` if the simulation breaks off; then the save was damaged.
	 */
	prove(
		data: Int32Array,
		options?: { tempo?: number },
	): ReturnType<SimClient["start"]>;
}
