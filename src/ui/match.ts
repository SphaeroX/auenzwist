/** A running match as the player sees it: selection, orders, dialogs and time. */
import { t } from "../i18n";
import { KeyBindings } from "../input/bindings";
import type { MatchAction, MatchState } from "../input/keys";
import type { Frame } from "../input/pointer";
import type { MatchView } from "../saves/view";
import {
	type Advance,
	ALL_TROOPS,
	type BuildingDefinition,
	CEDE_COINS,
	COMPUTER,
	type Command,
	DECAY_FROM_TICK,
	DECAY_STEP_TICKS,
	type Definitions,
	EVERY_BUILDING,
	FEUD_ANSWERS,
	type FeudAnswer,
	FORMATIONS,
	type Formation,
	GATE_MODES,
	type GameMap,
	type GateMode,
	type GearState,
	type Goods,
	type Houses,
	HUMAN,
	LINES,
	type MarketRights,
	METERS_PER_TILE,
	type PlayerState,
	type Preset,
	type Reason,
	type SiegeSimClient,
	type SimClient,
	type Snapshot,
	type Speed,
	type SquadState,
	STANDARD_HOUSES,
	type StandingBuilding,
	type StandingKind,
	type Stretch,
	TICKS_PER_SECOND,
	type TroopDefinition,
	type TroopKind,
	tileOperand,
	UNITS_PER_TILE,
	WALLS_WEAR_FROM_TICK,
	WARES,
	type WallPiece,
	type WallSimClient,
	type Walls,
	type Ware,
	type WaySimClient,
	type Ways,
	type WorkDefinition,
} from "../sim/protocol";
import { raftCourse } from "../world/raft-course";
import type { HoverTarget, Pick, WorldView } from "../world/view";
import { housesToServe } from "../world/water-reach";
import {
	garrisonBlock,
	hoardingsOn,
	isOutwork,
	KeepWork,
	OutworkWork,
	ownGarrison,
	timesOf,
} from "./bastions";
import { BESIDE_END, castleZoom, END_RIDE_MS } from "./camera";
import { CampWork } from "./camp";
import { Chronicle } from "./chronicle";
import {
	hireBlock,
	isHired,
	type MarketDayView,
	marketDayView,
	wareId,
} from "./commerce";
import { type Feud, feudOf, isInPeace } from "./feud";
import { formatSeconds } from "./format";
import { type Goal, Guide } from "./guide";
import { houseName } from "./houses";
import { Income } from "./income";
import { LackMemory } from "./lack-memory";
import { LineWork, type ShownLine } from "./line-work";
import { marketName } from "./market-name";
import { type Front, News } from "./news";
import { dismissBlock, isThin, mergeSteps, refillBlock } from "./reinforce";
import { ResearchWork } from "./research";
import { changedMarket, hasFullTerm, newsOf } from "./rights";
import { formationBlock, goodsBlock, trainBlock } from "./rules";
import { Sayings } from "./sayings";
import { SiegeWork } from "./siege";
import { type SiteTrouble, siteTrouble, steepGround, steepTiles } from "./site";
import type { SquadAround, SquadWork } from "./squad-work";
import { type Portcullis, portcullisOf } from "./strongholds";
import { finishedMarket, isOpenMarket, offers, purposeOf } from "./trade";
import { TradeNews } from "./trade-news";
import {
	presetOrder,
	restOrder,
	type Swapped,
	stapleOf,
	swapped,
	wareOrders,
} from "./trade-rights";
import { missingBuildings, needSentences } from "./troops";
import { wallDistance } from "./wall";
import {
	canCarry,
	crownGoals,
	isCorner,
	isDamaged,
	isGate,
	isPlain,
	isSlanting,
	isSquadOnTop,
	lineOf,
	nearestPiece,
	pieceTowards,
	rulesOf,
	type SetPart,
} from "./walls";
import { WarNews } from "./war-news";

/** Words and picture that a piece of a wall goes by. */
export type NamedPart = WallPiece["part"] | "postern" | "outwall" | "outwork";

type Zone =
	| { type: "rest" }
	| { type: "build" }
	| { type: "building"; id: number }
	| { type: "stretch"; id: number }
	| { type: "squads"; ids: number[] }
	| { type: "line"; line: ShownLine }
	/** `line` of a plain wall, which is chosen as a whole; `null` for gate and tower. */
	| { type: "wall"; id: number; line: number | null }
	/** Siege gear that nobody serves. */
	| { type: "gear"; id: number }
	| SettingPart
	| Placing;

/** Looking for the piece of a wall that becomes a gate or tower. */
export interface SettingPart {
	type: "wallPart";
	part: SetPart;
	at: { x: number; y: number };
	/** `null` while the simulation is still thinking. */
	reason: Reason | null;
	/** Whether it was ordered here just now. The next piece begins anew. */
	isSet?: boolean;
}

interface Placing {
	type: "preview";
	building: StandingKind;
	x: number;
	y: number;
	rotation: number;
	/** `null` while the simulation is still thinking. */
	reason: Reason | null;
	/** What stands in the way, as far as the page can tell. */
	trouble?: SiteTrouble | null;
}

export type Dialog =
	| { type: "menu" }
	| { type: "keys" }
	| { type: "settings" }
	| { type: "surrender" }
	/** `isUnsaved` after the browser did not keep the match. */
	| { type: "leave"; isUnsaved?: boolean }
	/** A building, a stretch or a piece of a wall. */
	| { type: "demolish"; id: number }
	| { type: "dismiss"; ids: readonly number[] };
export type Overlay = "map" | "letter" | "groups" | "mood" | "goods" | "market";

/** Everything a building can do, with or without a trade of its own. */
export interface Plan extends Omit<BuildingDefinition, "kind" | "produces"> {
	kind: StandingKind;
	produces: Ware | null;
	input?: WorkDefinition["input"];
	load?: number;
}

/** What lies at a point of the world, in words. */
export interface Explanation {
	title: string;
	text: string;
	/** Point on the screen. */
	x: number;
	y: number;
	/** Stays until it is closed; otherwise it goes with the next movement of the mouse. */
	stays: boolean;
}
export type Category = "all" | "supply" | "craft" | "trade" | "defence";
export type Outcome = "won" | "lost" | "surrendered";

/** Ways out of a match that keep it. */
export interface Saving {
	/** Since the open window appeared, the player has saved. */
	readonly isSaved: boolean;
	/** The browser kept nothing when the player tried. */
	readonly hasFailed: boolean;
	save(): Promise<void>;
	/** Saves and leaves, or asks again if it cannot be saved. */
	leave(): Promise<void>;
	toFile(): Promise<void>;
	/** Leaves without saving. */
	quit(): void;
}

/** A simulation without ways, as in tests, offers none. */
type MatchSim = SimClient &
	Partial<
		globalThis.Pick<
			WaySimClient,
			"planLine" | "onWays" | "watchWay" | "watchTown"
		>
	> &
	Partial<globalThis.Pick<WallSimClient, "planPart" | "onWalls">> &
	Partial<globalThis.Pick<SiegeSimClient, "planSiege" | "onSiege">>;

export interface MatchOptions {
	sim: MatchSim;
	world: WorldView;
	map: GameMap;
	definitions: Definitions;
	guide: boolean;
	/** Of a loaded match; `null` if it came without one. It decides about the introduction. */
	view?: MatchView | null | undefined;
	/** The match waits for the player, as after loading. */
	isPaused?: boolean;
	/** Of the running match, also of a loaded one. Default `STANDARD_HOUSES`. */
	houses?: Houses | undefined;
	/** Without it the standard keys work. */
	keys?: KeyBindings;
	/** For finding mistakes: the world shows the field of the first chosen squad. */
	showsWayField?: boolean;
	/** For finding mistakes: tells what the computer wants to build and why. */
	showsTownPlan?: boolean;
	/** Advances that can be begun. The page gives `BUILT_ADVANCES`. Default: `FIRST_ADVANCES`. */
	builtAdvances?: readonly Advance[];
	/** Milliseconds of the page clock. */
	now(): number;
}

/** What every match with research needs: without it nobody gets a smithy. */
const FIRST_ADVANCES: readonly Advance[] = ["smithcraft"];
const RUNNING_SPEEDS = ["slow", "normal", "fast"] as const;
/** Tiles between squads that are sent to the same point. */
const SQUAD_SPACING = 3.5;
/** The same along a wall, in pieces: a full squad needs three. */
const CROWN_SPACING = 3;
/** Distances in tiles from the wall that tell where a fight takes place. */
const BEFORE_THE_WALL = 3;
const IN_TOWN = 12;
const AT_A_BUILDING = 6;
/** Pixels around the middle of the preview in which a finger can take it. */
const GRIP = 22;
/** Tiles by which the castle moves up while the orders of a squad cover the gate. */
const UNDER_ORDERS = 3;

export class Match {
	readonly houses: Houses;
	readonly news: News;
	readonly chronicle: Chronicle;
	readonly income: Income;
	readonly map: GameMap;
	readonly definitions: Definitions;
	guide: Guide | null;
	snapshot: Snapshot | null = null;
	readonly keys: KeyBindings;
	overlay: Overlay | null = null;
	private presetWare: Ware | null = null;
	private wantsHired = false;
	/** Presets on their way to the simulation: quick presses build on each other. */
	private sentPresets = new Map<Ware, { preset: Preset | null }>();
	/** The letter has opened by itself and leaves the focus where it is. */
	hasLetterCome = false;
	explanation: Explanation | null = null;
	dialog: Dialog | null = null;
	several = false;
	category: Category = "all";
	paused = false;
	speed: (typeof RUNNING_SPEEDS)[number] = "normal";
	/** Selection frame on the screen while it is drawn. */
	marquee: Frame | null = null;
	groups: number[][] = [[], [], []];
	/** `null` where a match cannot be saved. */
	saving: Saving | null = null;
	/** Called after every new state of the match. */
	onStep: (() => void) | null = null;
	/** The kind of troop that the barracks explain in words. */
	touchedTroop: TroopKind | null = null;
	/** What the player told his sappers to work on, by squad. */
	private readonly works = new Map<number, number>();
	/** The same for pieces of walls. */
	private readonly wallWorks = new Map<number, number>();

	private zoneNow: Zone = { type: "rest" };
	private hidden = false;
	private surrendered = false;
	private isOver = false;
	/** The market that changed its house last, a place in `MARKETS`. */
	private lastMarket: number;
	private sentSpeed: Speed | null = null;
	private shownSelection = "";
	private readonly showsWayField: boolean;
	private watchedSquad: number | null = null;
	private crosshair: { x: number; y: number } | null = null;
	private frameStart: { x: number; y: number } | null = null;
	/** Way from the corner of the preview to the finger that carries it, in tiles. */
	private grip = { x: 0, y: 0 };
	private placeRequest = 0;
	private previewAllowed = false;
	/** The line that is being laid. */
	line: LineWork | null = null;
	/** Called at once when an end moves; whoever draws need not wait for the next picture. */
	onLineMoved: (() => void) | null = null;
	/** The same after a click into the world, which may choose something else. */
	onChosen: (() => void) | null = null;
	/** The same when time stands still, and for each state that arrives after that. */
	onHalted: (() => void) | null = null;
	ways: Ways | null = null;
	/** `null` for a simulation without walls. */
	walls: Walls | null = null;
	/** `null` for a simulation without sieges. */
	readonly siege: SiegeWork | null;
	/** `null` for a simulation without sieges. */
	readonly camp: CampWork | null;
	readonly outwork: OutworkWork | null;
	readonly keep: KeepWork | null;
	/** `null` in a match without research. */
	readonly research: ResearchWork | null;
	/** Keys were used last, not the mouse: only then a ring shows what they steer. */
	byKeys = false;
	private isBuildingLine = false;
	private shownHover = "";
	private readonly sim: MatchSim;
	private readonly world: WorldView;
	private readonly now: () => number;
	private readonly tradeNews: TradeNews;
	private readonly warNews: WarNews;
	private readonly sayings: Sayings;
	private readonly lackMemory = new LackMemory();
	private readonly unsubscribe: () => void;
	private readonly unsubscribeWays: (() => void) | undefined;
	private readonly unsubscribeWalls: (() => void) | undefined;
	private readonly unsubscribeSiege: (() => void) | undefined;
	private partAllowed = false;
	/** Told once: what the smithy is good for. */
	private knewSmithcraft = false;

	constructor(options: MatchOptions) {
		this.houses = options.houses ?? STANDARD_HOUSES;
		const frontAt = (x: number, y: number) => this.frontAt(x, y);
		this.news = new News(
			frontAt,
			(gear) => {
				const goal = this.siege?.device(gear)?.goal ?? 0;
				const piece = this.wallPiece(goal);
				return piece !== undefined && isGate(piece.part);
			},
			this.houses.foe,
		);
		const { view } = options;
		const told = view === null ? null : view?.chronicle;
		this.chronicle = new Chronicle(frontAt, this.houses.foe, told);
		if (view) this.groups = view.groups.map((group) => [...group]);
		this.lastMarket = view?.lastMarket ?? 0;
		this.paused = options.isPaused ?? false;
		this.sim = options.sim;
		this.world = options.world;
		this.map = options.map;
		this.definitions = options.definitions;
		this.now = options.now;
		this.keys = options.keys ?? new KeyBindings();
		this.showsWayField = options.showsWayField ?? false;
		const goals = view === undefined && options.guide ? [] : view?.guide;
		this.guide = goals ? this.newGuide(goals) : null;
		this.income = new Income(options.definitions);
		this.tradeNews = new TradeNews(this.news, options.definitions);
		this.warNews = new WarNews(this.news, this.sizeOf);
		this.sayings = this.newSayings();
		this.siege = this.newSiege();
		this.camp = this.newCamp();
		this.outwork = this.newOutwork();
		this.keep = this.newKeep();
		this.research = this.newResearch(options.builtAdvances ?? FIRST_ADVANCES);
		this.unsubscribe = this.sim.onSnapshot((snapshot) =>
			this.receive(snapshot),
		);
		this.unsubscribeWays = this.sim.onWays?.((ways) => {
			this.ways = ways;
			this.forgetLost();
			this.line?.refresh();
		});
		this.unsubscribeWalls = this.sim.onWalls?.((walls) => {
			this.walls = walls;
			this.forgetLost();
			if (this.zoneNow.type === "wall") this.showSelection();
			this.line?.refresh();
			void this.askPart();
		});
		this.unsubscribeSiege = this.siege
			? this.sim.onSiege?.((siege) => {
					this.siege?.change(siege);
					this.forgetLost();
				})
			: undefined;
		if (options.showsTownPlan) this.sim.watchTown?.(true);
		this.applySpeed();
	}

	private newSayings(): Sayings {
		const { x = 0, y = 0 } = this.map.castles[COMPUTER] ?? {};
		const half = this.definition("castle").size / 2;
		const home = { x: x + half, y: y + half };
		return new Sayings(this.news, this.houses.foe, home);
	}

	private newSiege(): SiegeWork | null {
		const { siege: rules } = this.definitions;
		const { planSiege } = this.sim;
		if (!rules || !planSiege) return null;
		return new SiegeWork({
			planSiege: (command) => planSiege.call(this.sim, command),
			send: (command) => this.send(command),
			refuse: (text) => this.refuse(text),
			succeed: () => this.news.succeed(),
			world: this.world,
			map: this.map,
			rules,
			snapshot: () => this.snapshot,
			walls: () => this.walls,
			player: () => this.player,
			chosen: () => this.selectedSquads,
			hearing: () => this.hearing(),
			isOnWall: (squad) => this.isOnWall(squad),
		});
	}

	private newCamp(): CampWork | null {
		const { planSiege } = this.sim;
		if (!planSiege) return null;
		return new CampWork({
			...this.squadAround(planSiege),
			state: () => this.snapshot?.campaign,
			knowsHow: () => this.research?.knows("fieldCamp") ?? false,
		});
	}

	private newOutwork(): OutworkWork | null {
		const { planSiege } = this.sim;
		if (!planSiege) return null;
		return new OutworkWork({
			...this.squadAround(planSiege),
			state: () => this.snapshot?.bastions,
			knowsHow: () => this.research?.knows("outwork") ?? false,
		});
	}

	/** What everything that a squad puts up has in common. */
	private squadAround(
		planSiege: NonNullable<MatchSim["planSiege"]>,
	): Omit<SquadAround, "knowsHow"> {
		return {
			plan: (command) => planSiege.call(this.sim, command),
			send: (command) => this.send(command),
			refuse: (text) => this.refuse(text),
			succeed: () => this.news.succeed(),
			world: this.world,
			map: this.map,
			player: () => this.player,
			owed: (cost) => this.owed(cost),
			chosen: () => this.selectedSquads,
			hearing: () => this.hearing(),
		};
	}

	private newKeep(): KeepWork | null {
		const { planSiege } = this.sim;
		if (!planSiege) return null;
		return new KeepWork({
			plan: (command) => planSiege.call(this.sim, command),
			knowsHow: () => this.research?.knows("keep") ?? false,
			chosen: () => this.selectedSquads.filter(({ id }) => !this.isFleeing(id)),
			distance: ({ x, y }) => this.distanceToCastle(x, y),
			changed: () => this.onChosen?.(),
		});
	}

	/** Sends the chosen squad into the keep and shows the castle that holds it. */
	async enterKeep(): Promise<void> {
		const { keep } = this;
		const squad = keep?.candidate;
		if (!keep || !squad) return;
		if (keep.block) {
			this.refuse(keep.block);
			return;
		}
		const order = { kind: "garrison", a: squad.id, b: 1 } as const;
		if ((await this.sendAndClear(order)) !== "ok") return;
		const castle = this.ownBuildings.find(({ kind }) => kind === "castle");
		if (castle) this.setZone({ type: "building", id: castle.id });
	}

	/** Brings the men out before the gate and chooses them. */
	async leaveKeep(): Promise<void> {
		const garrison = ownGarrison(this.snapshot);
		if (!garrison) return;
		const block = garrisonBlock(garrison);
		if (block) {
			this.refuse(block);
			return;
		}
		const order = { kind: "garrison", a: garrison.squad, b: 0 } as const;
		if ((await this.sendAndClear(order)) !== "ok") return;
		if (this.squad(garrison.squad)) this.chooseSquads([garrison.squad]);
	}

	/** Hoardings for the whole stretch of the chosen wall. */
	hoard(): void {
		const { selectedWall: wall } = this;
		const block = this.hoardBlock;
		if (!wall) return;
		if (block) this.refuse(block);
		else void this.sendAndClear({ kind: "buildHoarding", a: wall.id });
	}

	/** What is missing for the hoardings of the chosen wall, or `null`. */
	get hoardBlock(): string | null {
		const { selectedWall: wall, walls, snapshot } = this;
		const { bastions } = snapshot ?? {};
		const line =
			wall && walls && bastions && hoardingsOn(bastions, walls, wall);
		if (!line || !bastions) return null;
		if (line.missing === 0) return t("reason.nothingToBuild");
		return this.costBlock(timesOf(bastions.hoarding.cost, line.missing));
	}

	/** Whatever a squad looks a place for right now: gear, a throw, a camp or an outwork. */
	get placing(): SiegeWork | SquadWork | null {
		return (
			[this.siege, this.camp, this.outwork].find(
				(work) => work?.aim !== undefined && work?.aim !== null,
			) ?? null
		);
	}

	private newResearch(built: readonly Advance[]): ResearchWork | null {
		const { research: rules } = this.definitions;
		if (!rules) return null;
		return new ResearchWork({
			rules,
			built,
			state: () => this.snapshot?.research,
			player: () => this.player,
			desk: () => {
				const desks = this.ownBuildings.filter(
					({ kind }) => kind === "scriptorium",
				);
				return desks.find(({ progress }) => progress >= 1) ?? desks[0];
			},
			advised: () => (this.guide ? "smithcraft" : null),
			send: (command) => this.sendAndClear(command),
		});
	}

	dispose(): void {
		this.unsubscribeSiege?.();
		this.unsubscribeWays?.();
		this.unsubscribeWalls?.();
		this.unsubscribe();
	}

	private newGuide(reached: readonly Goal[] = []): Guide {
		return new Guide(this.map, this.definition("castle").size, reached);
	}

	/** What a save of the simulation does not know. */
	get view(): MatchView {
		return {
			groups: this.groups.map((group) => [...group]),
			chronicle: this.chronicle.view,
			guide: this.guide?.goals ?? null,
			lastMarket: this.lastMarket,
		};
	}

	/** Begins the introduction anew; what is done already stays done. */
	restartGuide(): void {
		this.guide = this.newGuide();
		if (this.snapshot) this.guide.update(this.snapshot);
	}

	// ---------- What is there ----------

	get zone(): Zone {
		return this.zoneNow;
	}

	get state(): MatchState {
		if (this.snapshot && this.snapshot.winner !== null) return "Z9";
		if (this.dialog) return "Z7";
		if (this.research?.isOpen) return "Z8";
		if (this.placing) return "Z2";
		if (this.several) return "Z6";
		switch (this.zoneNow.type) {
			case "build":
				return "Z1";
			case "preview":
			case "wallPart":
				return "Z2";
			case "line":
				return "Z3";
			case "stretch":
			case "building":
			case "wall":
			case "gear":
				return "Z4";
			case "squads":
				return "Z5";
			default:
				return "Z0";
		}
	}

	get player(): PlayerState | null {
		return this.snapshot?.players[HUMAN] ?? null;
	}

	/** Ids of the chosen squads. */
	get squads(): readonly number[] {
		return this.zoneNow.type === "squads" ? this.zoneNow.ids : [];
	}

	get selectedSquads(): SquadState[] {
		return this.squads
			.map((id) => this.squad(id))
			.filter((squad) => squad !== undefined);
	}

	get selectedBuilding(): StandingBuilding | undefined {
		return this.zoneNow.type === "building"
			? this.building(this.zoneNow.id)
			: undefined;
	}

	get selectedStretch(): Stretch | undefined {
		return this.zoneNow.type === "stretch"
			? this.stretch(this.zoneNow.id)
			: undefined;
	}

	/** The chosen piece, or another of its line once it fell. */
	get selectedWall(): WallPiece | undefined {
		const { zoneNow: zone, walls } = this;
		if (zone.type !== "wall" || !walls) return undefined;
		if (zone.line === null) return this.wallPiece(zone.id);
		const line = walls.pieces.filter(
			({ part, owner, line }) =>
				isPlain(part) && owner === HUMAN && line === zone.line,
		);
		return line.find(({ id }) => id === zone.id) ?? line[0];
	}

	/** Chosen gear that nobody serves. */
	get selectedGear(): GearState | undefined {
		const { zoneNow: zone } = this;
		return zone.type === "gear" ? this.siege?.device(zone.id) : undefined;
	}

	/** Whether a gate is only for the own people. */
	isPostern({ id }: WallPiece): boolean {
		return this.siege?.state?.posterns.has(id) ?? false;
	}

	wallPiece(id: number): WallPiece | undefined {
		return this.walls?.pieces.find((piece) => piece.id === id);
	}

	/** Pieces that are chosen together with this one. */
	wallLine(piece: WallPiece): WallPiece[] {
		return this.walls ? lineOf(this.walls, piece) : [piece];
	}

	/** Seconds until all of these pieces stand, 0 once they do. */
	wallSecondsLeft(pieces: readonly WallPiece[]): number {
		const sites = pieces.filter(({ isUp, becomes }) => !isUp || becomes);
		if (sites.length === 0) return 0;
		const last = Math.max(...sites.map(({ readyTick }) => readyTick));
		const left = last - (this.snapshot?.tick ?? 0);
		return Math.max(1, left) / TICKS_PER_SECOND;
	}

	/** Whether the squad, or a part of it, stands on a wall. */
	isOnWall(squad: number): boolean {
		const { walls, snapshot } = this;
		return !!walls && !!snapshot && isSquadOnTop(walls, squad, snapshot);
	}

	/** Whether squads on foot could climb an own wall. */
	get hasOwnCrown(): boolean {
		const { walls } = this;
		return !!walls?.pieces.some(
			(piece) =>
				piece.owner === HUMAN && piece.isUp && rulesOf(walls, piece).hasCrown,
		);
	}

	/** An own piece that sappers could mend. */
	get hasDamagedWall(): boolean {
		const { walls } = this;
		return !!walls?.pieces.some(
			(piece) => piece.owner === HUMAN && isDamaged(walls, piece),
		);
	}

	/** How far an archer on the ground reaches. */
	get bowMeters(): number {
		return (this.troopDefinition("archer")?.rangeTiles ?? 0) * METERS_PER_TILE;
	}

	/** Price of one tile of a line. */
	linePrice(line: ShownLine): Goods | null {
		if (line === "moat") {
			return this.snapshot?.strongholds?.moatPrice ?? null;
		}
		if (line === "way") return this.ways?.pricePerTile ?? null;
		if (line === "outwall") return this.walls?.outwall?.cost ?? null;
		return this.walls?.parts[line].cost ?? null;
	}

	/** Ways and moats, whomever they belong to. */
	private get stretches(): readonly Stretch[] {
		const moats = this.snapshot?.strongholds?.moats ?? [];
		return [...moats, ...(this.ways?.stretches ?? [])];
	}

	stretch(id: number): Stretch | undefined {
		return this.stretches.find((stretch) => stretch.id === id);
	}

	/** Seconds until a stretch helps, 0 once it does. */
	secondsLeft({ begunTick, buildTicks }: Stretch): number {
		const left = begunTick + buildTicks - (this.snapshot?.tick ?? 0);
		return Math.max(0, left) / TICKS_PER_SECOND;
	}

	/** The stretch on a tile, by whomever. */
	private stretchAt(x: number, y: number): Stretch | undefined {
		const isHere = isOnTile(x, y);
		return this.stretches.find(({ tiles }) => tiles.some(isHere));
	}

	/** Whether a building stands on the stretch, so that nobody can walk all of it. */
	isCut({ tiles }: Stretch): boolean {
		return (this.snapshot?.buildings ?? []).some(({ kind, x, y }) =>
			tiles.some(isOnPlot(x, y, this.sizeOf(kind))),
		);
	}

	/** Whether the building at the preview would stand on a way, trodden or built. */
	get isPreviewOnWay(): boolean {
		const { zoneNow: zone, ways } = this;
		if (zone.type !== "preview" || !ways) return false;
		const isHere = isOnPlot(zone.x, zone.y, this.sizeOf(zone.building));
		const laid = ways.stretches.map(({ tiles }) => tiles);
		return [...ways.trails, ...laid].some((tiles) => tiles.some(isHere));
	}

	get ownBuildings(): StandingBuilding[] {
		return (
			this.snapshot?.buildings.filter(({ owner }) => owner === HUMAN) ?? []
		);
	}

	/** Houses near a well at the preview, and those it helps, `null` if none is planned. */
	get housesInReach(): { all: number; dry: number } | null {
		const { zoneNow: zone, definitions, snapshot } = this;
		if (zone.type !== "preview" || zone.building !== "well") return null;
		if (!definitions.folk || !snapshot) return null;
		const half = this.sizeOf("well") / 2;
		const { near, dry } = housesToServe(
			snapshot,
			HUMAN,
			this.sizeOf,
			{ x: zone.x + half, y: zone.y + half },
			definitions.folk.wellReachTiles,
		);
		return { all: near.length, dry: dry.length };
	}

	/** Tiles that a raft drifts from the planned landing, `null` where none can start. */
	get raftRun(): number | null {
		const { zoneNow: zone } = this;
		if (zone.type !== "preview") return null;
		const course = raftCourse(this.map, zone, this.sizeOf(zone.building));
		return course && course.length - 1;
	}

	private ownStretchAt(x: number, y: number): Stretch | undefined {
		const stretch = this.stretchAt(x, y);
		return stretch?.owner === HUMAN ? stretch : undefined;
	}

	get hasSquads(): boolean {
		return this.snapshot?.squads.some((s) => s.owner === HUMAN) ?? false;
	}

	/** Seconds until the opponent marches, or `null`. */
	get feudSeconds(): number | null {
		const { feudTick = null, tick = 0 } = this.snapshot ?? {};
		if (feudTick === null || feudTick <= tick) return null;
		return (feudTick - tick) / TICKS_PER_SECOND;
	}

	/** Letter, peace or the next march, whichever counts now. */
	get feud(): Feud | null {
		return feudOf(this.snapshot);
	}

	/** Why the pastures cannot be ceded, or `null`. */
	get cedeBlock(): string | null {
		const price = { wood: 0, stone: 0, iron: 0, food: 0, coins: CEDE_COINS };
		return this.player && goodsBlock(this.player.goods, price);
	}

	/** Answers the open letter, which closes. There is no way back. */
	answerFeud(answer: FeudAnswer): void {
		if (this.overlay !== "letter" || this.feud?.stage !== "open") return;
		if (answer === "cede" && this.cedeBlock) return;
		this.overlay = null;
		void this.send({ kind: "answerFeud", a: FEUD_ANSWERS.indexOf(answer) });
	}

	/** Why the building cannot stand at the preview or the line not lie there, or `null`. */
	get previewBlock(): string | null {
		if (this.line) return this.line.block;
		const { zoneNow: zone, player } = this;
		if (zone.type === "wallPart") return this.partBlock(zone);
		if (zone.type !== "preview" || !player) return null;
		if (zone.reason === null) return t("build.checking");
		if (zone.reason === "ok") return null;
		const { building: kind } = zone;
		const definition = this.definition(kind);
		if (zone.reason === "needsShore") {
			return kind === "mill" || kind === "landing"
				? t(`reason.needsShore.${kind}`)
				: t("reason.needsShore");
		}
		if (zone.reason === "blocked" && zone.trouble) {
			return t(`site.${zone.trouble.reason}`);
		}
		return (
			(zone.reason === "notEnoughGoods" &&
				goodsBlock(player.goods, this.owed(definition.cost))) ||
			t(`reason.${zone.reason}`)
		);
	}

	private partBlock(zone: SettingPart): string | null {
		const { setting, player, walls } = this;
		const { part, reason } = zone;
		if (zone.isSet) return null;
		const below = this.pieceBelow(zone);
		switch (reason) {
			case "ok":
				return null;
			case "needsStraightWall":
				return t(
					walls && below && isSlanting(walls, below)
						? "wall.slanting"
						: "reason.needsStraightWall",
				);
			case null:
				return t("wall.checking");
			case "notFinished":
				return t("wall.unfinished");
			case "nothingToBuild":
				return t("wall.towerStands");
			case "notEnoughGoods": {
				const cost = setting && this.partCost(part, setting);
				const missing =
					player && cost && goodsBlock(player.goods, this.owed(cost));
				return missing || t("reason.notEnoughGoods");
			}
			default:
				return t(
					reason === "gateStandsHere" && part === "tower"
						? "wall.gateNoTower"
						: `reason.${reason}`,
				);
		}
	}

	/** What the chosen piece would become: a palisade gets a gate of its own. */
	get setting(): WallPiece["part"] | null {
		const zone = this.zoneNow;
		if (zone.type !== "wallPart") return null;
		if (zone.part === "tower") return "tower";
		if (zone.part === "postern") return "gate";
		const below = this.pieceBelow(zone)?.part;
		return below === "palisade" || below === "palisadeGate"
			? "palisadeGate"
			: "gate";
	}

	/** Price of what a piece becomes. */
	partCost(part: SetPart, becomes: WallPiece["part"]): Goods | undefined {
		if (part === "postern") return this.siege?.rules.postern;
		return this.walls?.parts[becomes].cost;
	}

	/** What became of the gate or tower that was ordered at the preview, or `null`. */
	get settingNews(): string | null {
		const zone = this.zoneNow;
		if (zone.type !== "wallPart" || !zone.isSet) return null;
		const below = this.pieceBelow(zone);
		const stands = below && !isPlain(below.part) && below.isUp;
		const news = stands ? "stands" : "begun";
		return t(`wall.${news}.${zone.part}`);
	}

	private pieceBelow({ at }: SettingPart): WallPiece | undefined {
		return this.walls?.pieces.find(({ x, y }) => x === at.x && y === at.y);
	}

	/** Whether the tower would guard a corner. */
	get isSettingOnCorner(): boolean {
		const { zoneNow: zone, walls } = this;
		const below = zone.type === "wallPart" && this.pieceBelow(zone);
		return !!walls && !!below && isCorner(walls, below);
	}

	/** Tiles from the wall of the own castle, or none without one. */
	distanceToCastle(x: number, y: number): number {
		const castle = this.ownBuildings.find(({ kind }) => kind === "castle");
		if (!castle) return Number.POSITIVE_INFINITY;
		return wallDistance(castle, this.sizeOf("castle"), x, y);
	}

	private frontAt(x: number, y: number): Front {
		const distance = (building: StandingBuilding) =>
			wallDistance(building, this.definition(building.kind).size, x, y);
		const own = this.ownBuildings;
		const castle = own.find(({ kind }) => kind === "castle");
		const toCastle = castle ? distance(castle) : 0;
		if (toCastle <= BEFORE_THE_WALL) return "castle";
		const isTown =
			toCastle <= IN_TOWN || own.some((b) => distance(b) <= AT_A_BUILDING);
		return isTown ? "town" : "field";
	}

	/** Name of the house of the opponent. */
	get foeName(): string {
		return houseName(this.houses.foe);
	}

	get outcome(): Outcome | null {
		const winner = this.snapshot?.winner ?? null;
		if (winner === null) return null;
		if (winner === HUMAN) return "won";
		return this.surrendered ? "surrendered" : "lost";
	}

	/** Of a match with houses, or nothing. */
	get rights(): MarketRights | undefined {
		return this.snapshot?.rights;
	}

	/** Whether the winner held all markets long enough and no castle fell. */
	get isWonByRights(): boolean {
		const { winner = null, rights } = this.snapshot ?? {};
		return winner !== null && !this.surrendered && hasFullTerm(rights, winner);
	}

	/** Whether the decay brought the castle down, not a storm. Both only fall in their own tick. */
	get isDecayed(): boolean {
		if (this.isWonByRights) return false;
		const { winner = null, tick = 0 } = this.snapshot ?? {};
		const since = tick - DECAY_FROM_TICK;
		const isStep = since > 0 && since % DECAY_STEP_TICKS === 0;
		return winner !== null && !this.surrendered && isStep;
	}

	/** Strength of both castles in percent while they decay, the own one first, or `null`. */
	get decayingCastles(): { own: number; other: number } | null {
		const { tick = 0, buildings = [] } = this.snapshot ?? {};
		if (tick < DECAY_FROM_TICK) return null;
		const percent = (isOwn: boolean) => {
			const castle = buildings.find(
				({ kind, owner }) => kind === "castle" && (owner === HUMAN) === isOwn,
			);
			return castle ? Math.ceil((castle.hp / castle.maxHp) * 100) : 0;
		};
		return { own: percent(true), other: percent(false) };
	}

	definition(kind: StandingKind): Plan {
		const { buildings, works, research } = this.definitions;
		const plans: readonly Plan[] = [
			...buildings,
			...(works?.buildings ?? []),
			...(research?.buildings ?? []),
			// A squad pitches it, so that it has no place among those of the scribes.
			...(this.snapshot?.campaign ? [this.snapshot.campaign.definition] : []),
		];
		const definition = plans.find((plan) => plan.kind === kind);
		if (!definition) throw new Error(`no definition of ${kind}`);
		return definition;
	}

	building(id: number): StandingBuilding | undefined {
		return this.snapshot?.buildings.find((building) => building.id === id);
	}

	squad(id: number): SquadState | undefined {
		return this.snapshot?.squads.find((squad) => squad.id === id);
	}

	private receive(sent: Snapshot): void {
		const before = this.snapshot;
		const snapshot = this.lackMemory.settle(sent);
		this.snapshot = snapshot;
		this.income.add(snapshot);
		this.chronicle.add(snapshot);
		const events = this.warNews.add(before, snapshot, this.now());
		const isKnown = isInPeace(snapshot);
		this.news.add(
			// The letter has told of the feud already.
			events.filter(({ kind }) => kind !== "feud" || !isKnown),
			this.now(),
		);
		this.tellPeace(before, snapshot);
		this.tellRights(before, snapshot);
		this.tellComplete(before, snapshot);
		this.tellWear(before, snapshot);
		this.tellMovement(before, snapshot);
		if (snapshot.winner === null) this.tradeNews.add(snapshot, this.now());
		this.updateGuide(snapshot);
		this.forgetLost();
		this.followLetter(feudOf(before), snapshot);
		this.sayings.add(before, snapshot, {
			now: this.now(),
			isHidden: this.overlay === "letter",
		});
		if (snapshot.winner !== null) {
			this.finish();
			if (!this.isOver) this.showEnd(snapshot);
			this.isOver = true;
		}
		const second = Math.floor(snapshot.tick / TICKS_PER_SECOND);
		if (second !== Math.floor((before?.tick ?? 0) / TICKS_PER_SECOND)) {
			this.askPlace();
			this.line?.refresh();
		}
		const isNewSecond =
			second !== Math.floor((before?.tick ?? 0) / TICKS_PER_SECOND);
		this.siege?.refresh(isNewSecond);
		this.camp?.refresh(isNewSecond);
		this.outwork?.refresh(isNewSecond);
		if (isNewSecond) void this.keep?.ask();
		this.onStep?.();
		if (this.isHalted) this.onHalted?.();
	}

	warn(text: string): void {
		this.news.warn(text, this.now());
	}

	/** From this step on both sides may attack, and nothing else would tell it. */
	private tellPeace(before: Snapshot | null, next: Snapshot): void {
		if (!isInPeace(before) || isInPeace(next) || next.winner !== null) return;
		this.news.warn(t("news.peaceOver", { house: this.foeName }), this.now());
	}

	/** Every change of the market rights, once. */
	private tellRights(before: Snapshot | null, next: Snapshot): void {
		const { rights, winner } = next;
		if (!rights) return;
		this.lastMarket = changedMarket(before?.rights, rights) ?? this.lastMarket;
		if (winner !== null) return;
		const now = this.now();
		const house = this.foeName;
		for (const news of newsOf(before?.rights, rights)) {
			switch (news.kind) {
				case "open":
					// The end of the peace is told first.
					this.news.advise(t("news.rights.open"), now);
					break;
				case "foeAll": {
					const time = formatSeconds(news.ticks / TICKS_PER_SECOND);
					this.news.warn(t("news.rights.foeAll", { house, time }), now);
					break;
				}
				default: {
					const market = marketName(news.market);
					const text = t(`news.rights.${news.kind}`, { house, market });
					const place = this.marketPlace(news.market);
					if (news.kind === "won") this.news.succeedWith(text, place, now);
					else if (news.kind === "lost") this.news.warnAt(text, place, now);
					else this.news.tellAt(text, place, now);
				}
			}
		}
	}

	/** Middle of a market. */
	private marketPlace(at: number): { x: number; y: number } | null {
		const market = this.map.markets?.[at];
		return market ? { x: market.x + 0.5, y: market.y + 0.5 } : null;
	}

	/** Opens the letter when it arrives, unless the player is busy, and closes it in time. */
	private followLetter(before: Feud | null, next: Snapshot): void {
		const { feud } = this;
		const wasAnswerable = before?.stage === "open" || before?.stage === "late";
		const isOther = wasAnswerable && feud?.stage !== before.stage;
		// Other words and buttons must not slip under the hand of the player.
		if (this.overlay === "letter" && (!feud || isOther)) this.overlay = null;
		const hasArrived = next.events.some(
			({ kind, owner }) => kind === "feudLetter" && owner !== HUMAN,
		);
		const isBusy =
			this.overlay !== null ||
			this.dialog !== null ||
			this.research?.isOpen ||
			this.explanation?.stays ||
			this.state === "Z2" ||
			this.state === "Z3";
		// Its tab alone could be missed there, and the time for an answer runs.
		if (hasArrived && feud && this.research?.isOpen) {
			this.news.warn(t("feud.come", { house: this.foeName }), this.now());
		}
		if (!hasArrived || !feud || isBusy) return;
		this.overlay = "letter";
		this.hasLetterCome = true;
	}

	/** Filling up ends without an event of its own. */
	private tellComplete(before: Snapshot | null, { squads }: Snapshot): void {
		const wasFilling = new Set(
			before?.squads.filter(({ refill }) => refill).map(({ id }) => id),
		);
		for (const squad of squads) {
			const { id, owner, kind, x, y } = squad;
			if (owner !== HUMAN || !wasFilling.has(id)) continue;
			if (squad.refill || isThin(squad)) continue;
			const name = t(`troop.${kind}.name`);
			this.news.succeedWith(
				t("news.squadComplete", { name }),
				{ x, y },
				this.now(),
			);
		}
	}

	/** Long feuds are decided at the walls; nobody should learn that from a fallen castle. */
	private tellWear(before: Snapshot | null, { tick, winner }: Snapshot): void {
		const isNow =
			before !== null &&
			before.tick < WALLS_WEAR_FROM_TICK &&
			tick >= WALLS_WEAR_FROM_TICK;
		if (isNow && winner === null) this.news.warn(t("news.wear"), this.now());
	}

	/** Beds that become free are no news; that people come at all again is. */
	private tellMovement(before: Snapshot | null, next: Snapshot): void {
		const movementOf = (snapshot: Snapshot | null) =>
			snapshot?.folk?.players[HUMAN]?.movement;
		const [was, is] = [movementOf(before), movementOf(next)];
		if (!was || was === is) return;
		const castle = this.map.castles[HUMAN];
		const half = this.definition("castle").size / 2;
		const place = castle && { x: castle.x + half, y: castle.y + half };
		const told = { place: place ?? null, now: this.now() };
		if (is === "restless" || is === "homeless") {
			this.news.tellNowAndThen("warning", t(`folk.movement.${is}`), told);
		}
		if (is === "arriving" && was !== "full") {
			this.news.tellNowAndThen("success", t("news.arriving"), told);
		}
	}

	/** What the introduction asks for, until it is ordered. */
	get wantedBuildings(): readonly StandingKind[] {
		const wanted = this.guide?.buildings ?? [];
		const has = this.ownBuildings.some(({ kind }) => wanted.includes(kind));
		return has ? [] : wanted;
	}

	private updateGuide(snapshot: Snapshot): void {
		const { research } = this;
		const before = this.guide?.current;
		this.guide?.update(snapshot);
		const isArmed = research
			? !this.knewSmithcraft && research.knows("smithcraft")
			: before === "squad" && this.guide?.current !== "squad";
		if (research) this.knewSmithcraft = research.knows("smithcraft");
		const hasSmithy = this.ownBuildings.some(({ kind }) => kind === "smithy");
		if (this.guide && isArmed && snapshot.trade && !hasSmithy) {
			this.news.advise(t("guide.smithy"), this.now());
		}
		if (this.guide?.current !== null) return;
		this.guide = null;
		// Before the castle of the opponent there are often warnings.
		this.news.advise(t("guide.done"), this.now());
	}

	private forgetLost(): void {
		const exists = (id: number) => this.squad(id) !== undefined;
		this.groups = this.groups.map((group) => group.filter(exists));
		if (this.zoneNow.type === "squads")
			this.chooseSquads(this.squads.filter(exists));
		if (this.zoneNow.type === "building" && !this.selectedBuilding) {
			this.setZone({ type: "rest" });
		}
		if (this.zoneNow.type === "stretch" && !this.selectedStretch) {
			this.setZone({ type: "rest" });
		}
		if (this.zoneNow.type === "wall" && !this.selectedWall) {
			this.setZone({ type: "rest" });
		}
		if (this.zoneNow.type === "gear") {
			const { selectedGear: gear } = this;
			if (!gear) this.setZone({ type: "rest" });
			else if (gear.squad !== null) this.chooseSquads([gear.squad]);
		}
		const { dialog } = this;
		const isPointless =
			(dialog?.type === "demolish" &&
				!this.building(dialog.id) &&
				!this.stretch(dialog.id) &&
				!this.wallPiece(dialog.id)) ||
			(dialog?.type === "dismiss" && !dialog.ids.some(exists));
		if (isPointless) this.setDialog(null);
	}

	private finish(): void {
		this.setZone({ type: "rest" });
		this.research?.close();
		this.overlay = null;
		this.explanation = null;
		this.several = false;
		this.marquee = null;
		this.setCrosshair(null);
		this.setDialog(null);
	}

	/** Rides to what decided the match, behind the end page. After giving up nothing did. */
	private showEnd({ winner, buildings }: Snapshot): void {
		if (this.isWonByRights) {
			const market = this.marketPlace(this.lastMarket);
			if (market) this.rideTo(market);
			return;
		}
		const loser = winner === HUMAN ? COMPUTER : HUMAN;
		const place = this.map.castles[loser];
		const stands = buildings.some(
			({ kind, owner }) => kind === "castle" && owner === loser,
		);
		if (!place || stands) return;
		const { size } = this.definition("castle");
		this.rideTo({ x: place.x + size / 2, y: place.y + size / 2 });
	}

	private rideTo({ x, y }: { x: number; y: number }): void {
		const { size } = this.definition("castle");
		const { angle } = this.world.camera();
		this.world.lookAt(
			x - Math.cos(angle) * BESIDE_END,
			y - Math.sin(angle) * BESIDE_END,
			false,
			{ zoom: castleZoom(size), ms: END_RIDE_MS },
		);
	}

	// ---------- Selecting ----------

	private setZone(zone: Zone): void {
		this.explanation = null;
		this.zoneNow = zone;
		this.placeRequest += 1;
		if (zone.type !== "squads") {
			this.siege?.leave();
			this.camp?.leave();
			this.outwork?.leave();
		}
		if (zone.type !== "squads" && this.overlay === "groups")
			this.overlay = null;
		const isMarket =
			zone.type === "building" && this.building(zone.id)?.kind === "market";
		if (this.overlay === "market" && !isMarket) this.overlay = null;
		if (zone.type !== "squads" && zone.type !== "rest") this.several = false;
		if (zone.type !== "preview" && !this.camp?.aim) {
			this.world.setPreview(null);
		}
		if (zone.type !== "line") {
			this.line?.close();
			this.line = null;
		}
		if (zone.type !== "wallPart") this.world.setWallPart?.(null);
		this.showSelection();
		if (this.showsWayField) this.watchWay(this.squads[0] ?? null);
		void this.keep?.ask();
	}

	private showSelection(): void {
		const { zoneNow: zone, selectedWall: wall } = this;
		const selection = {
			buildings: zone.type === "building" ? [zone.id] : [],
			squads: this.squads,
			...(zone.type === "stretch" && { stretch: zone.id }),
			...(wall && { walls: this.wallLine(wall).map(({ id }) => id) }),
			...(zone.type === "gear" && { gear: zone.id }),
		};
		const shown = JSON.stringify(selection);
		if (shown !== this.shownSelection) this.world.setSelection(selection);
		this.shownSelection = shown;
	}

	private watchWay(squad: number | null): void {
		if (squad === this.watchedSquad) return;
		this.watchedSquad = squad;
		this.sim.watchWay?.(squad);
	}

	chooseSquads(ids: readonly number[]): void {
		this.setZone(
			ids.length > 0 ? { type: "squads", ids: [...ids] } : { type: "rest" },
		);
	}

	/**
	 * A tap means what the buttons of the mouse tell apart: with a chosen squad it orders,
	 * otherwise it chooses. It moves the preview but never builds.
	 */
	tap(x: number, y: number): void {
		this.explanation = null;
		if (this.state === "Z2") this.hover(x, y);
		else if (this.line) this.line.click(x, y);
		else this.orderOrSelect(x, y);
	}

	private orderOrSelect(x: number, y: number): void {
		const pick = this.world.pick(x, y);
		const isOwn = pick !== null && this.ownerOf(pick) === HUMAN;
		const isOrder = pick !== null && (!isOwn || this.isGoalForChosen(pick));
		if (this.state === "Z5" && isOrder) this.order(x, y);
		else this.select(x, y, false);
	}

	/** Own things to which chosen squads go: a wall, or work for sappers. */
	private isGoalForChosen(pick: Pick): boolean {
		if (this.siege?.isGoal(pick)) return true;
		if (pick.type === "wall") return true;
		return (
			pick.type === "building" &&
			this.needsHands(pick.id) &&
			this.selectedSquads.some(({ kind }) => kind === "sapper")
		);
	}

	/** Left click or the keyboard at the crosshair. */
	select(x: number, y: number, add: boolean): void {
		this.choose(x, y, add);
		this.onChosen?.();
	}

	private choose(x: number, y: number, add: boolean): void {
		this.explanation = null;
		if (this.zoneNow.type === "preview") {
			this.hover(x, y);
			this.place();
			return;
		}
		if (this.zoneNow.type === "wallPart") {
			this.hover(x, y);
			void this.setPart();
			return;
		}
		const { placing } = this;
		if (placing) {
			placing.hover(x, y);
			void placing.confirm();
			return;
		}
		if (this.line) {
			this.line.click(x, y);
			return;
		}
		const pick =
			add || this.several ? this.world.pick(x, y) : this.pickNext(x, y);
		const wall = pick?.type === "wall" ? this.wallPiece(pick.id) : undefined;
		const stretch =
			pick?.type === "ground" ? this.ownStretchAt(pick.x, pick.y) : undefined;
		const own = pick && this.ownerOf(pick) === HUMAN;
		if (pick?.type === "squad" && own) {
			this.chooseSquad(pick.id, add || this.several);
		} else if (this.several) {
			return;
		} else if (pick?.type === "gear" && own) {
			this.chooseGear(pick.id);
		} else if (pick?.type === "building" && own) {
			this.setZone({ type: "building", id: pick.id });
			const chosen = this.building(pick.id);
			if (chosen && isOpenMarket(chosen)) this.overlay = "market";
		} else if (wall && own) {
			const line = isPlain(wall.part) ? wall.line : null;
			this.setZone({ type: "wall", id: wall.id, line });
		} else if (stretch) {
			this.setZone({ type: "stretch", id: stretch.id });
		} else if (pick && pick.type !== "ground") {
			const { title, text } = this.describe(pick) ?? {};
			if (title) this.hint(text ? `${title}, ${text}` : title);
		} else if (this.zoneNow.type !== "build") {
			this.setZone({ type: "rest" });
		}
	}

	/** The chosen squad does not hide the own house behind it: fresh squads gather before the barracks. */
	private pickNext(x: number, y: number): Pick | null {
		const pick = this.world.pick(x, y);
		const [only, ...others] = this.squads;
		if (pick?.type !== "squad" || pick.id !== only || others.length > 0) {
			return pick;
		}
		const behind = this.world.pick(x, y, true);
		const isHouse =
			behind?.type === "building" && this.ownerOf(behind) === HUMAN;
		return isHouse ? behind : pick;
	}

	/** Gear belongs to whoever serves it, so his squad is chosen with it. */
	private chooseGear(id: number): void {
		const gear = this.siege?.device(id);
		if (!this.siege || !gear) return;
		if (gear.squad === null) {
			this.setZone({ type: "gear", id });
			return;
		}
		this.chooseSquads([gear.squad]);
		this.siege.isOpen = false;
		this.siege.shown = id;
	}

	private chooseSquad(id: number, add: boolean): void {
		if (!add) this.chooseSquads([id]);
		else if (this.squads.includes(id)) {
			this.chooseSquads(this.squads.filter((other) => other !== id));
		} else this.chooseSquads([...this.squads, id]);
	}

	frame(frame: Frame, done: boolean): void {
		if (this.state === "Z2" || this.line) return;
		this.explanation = null;
		this.marquee = done ? null : frame;
		if (!done) return;
		const found = this.world.pickSquads(frame.x0, frame.y0, frame.x1, frame.y1);
		if (found.length === 0) return;
		this.chooseSquads(
			this.several ? [...new Set([...this.squads, ...found])] : found,
		);
		this.several = false;
	}

	private ownerOf(pick: Pick): number | undefined {
		if (pick.type === "ground") return undefined;
		if (pick.type === "wall") return this.wallPiece(pick.id)?.owner;
		if (pick.type === "gear") return this.siege?.device(pick.id)?.owner;
		return pick.type === "squad"
			? this.squad(pick.id)?.owner
			: this.building(pick.id)?.owner;
	}

	private describe(pick: Pick): { title: string; text: string } | null {
		if (pick.type === "ground") return this.describeWay(pick.x, pick.y);
		if (pick.type === "wall") return this.describeWall(pick.id);
		if (pick.type === "gear") return this.describeGear(pick.id);
		const squad = pick.type === "squad" ? this.squad(pick.id) : undefined;
		const building =
			pick.type === "building" ? this.building(pick.id) : undefined;
		if (squad) {
			const name = t(`troop.${squad.kind}.name`);
			const { figures, maxFigures: max } = squad;
			return squad.owner === HUMAN
				? { title: name, text: t("squad.men", { figures, max }) }
				: { title: this.nameOfFoes(name), text: t("men", { figures }) };
		}
		if (!building) return null;
		const name = t(`building.${building.kind}.name`);
		return building.owner === HUMAN
			? { title: name, text: this.describeBuilding(building.kind) }
			: { title: this.nameOfFoes(name), text: "" };
	}

	private nameOfFoes(name: string): string {
		return t("squad.enemy", { name, house: this.foeName });
	}

	private describeWall(id: number) {
		const piece = this.wallPiece(id);
		if (!piece) return null;
		const name = t(`wall.${this.nameOfPart(piece)}.name`);
		const text = t(piece.isUp ? `wall.stage.${piece.stage}` : "wall.isSite");
		return piece.owner === HUMAN
			? { title: name, text }
			: { title: this.nameOfFoes(name), text };
	}

	private describeGear(id: number) {
		const gear = this.siege?.device(id);
		if (!gear) return null;
		const name = t(`siege.${gear.kind}.name`);
		const text = t(`siege.${gear.kind}.does`);
		return gear.owner === HUMAN
			? { title: name, text }
			: { title: this.nameOfFoes(name), text };
	}

	/** Every way and moat that can be seen tells whether it helps. */
	private describeWay(x: number, y: number) {
		const stretch = this.stretchAt(x, y);
		const isTrail = this.ways?.trails.some((way) => way.some(isOnTile(x, y)));
		if (!stretch && !isTrail) return null;
		const line = stretch?.line ?? "way";
		const state = stretch && this.secondsLeft(stretch) > 0 ? "waits" : "does";
		return {
			title: t(`line.${line}.name`),
			text: t(`line.${line}.${state}`),
		};
	}

	/** Tells what lies at the point, if there is anything. */
	explainAt(x: number, y: number, stays: boolean): void {
		const pick = this.world.pick(x, y);
		const words = pick && this.describe(pick);
		if (!words && !stays && this.explanation?.stays) return;
		this.explanation = words && { ...words, x, y, stays };
		if (stays && this.explanation) this.overlay = null;
	}

	private explainCrosshair(): void {
		const { crosshair } = this;
		const at = crosshair && this.world.toScreen(crosshair.x, crosshair.y);
		if (at) this.explainAt(at.x, at.y, true);
	}

	/** The words of a panel about its own building, beside a point of the screen. */
	explainBuilding(kind: StandingKind, x: number, y: number): void {
		if (this.explanation?.stays) {
			this.explanation = null;
			return;
		}
		this.overlay = null;
		const title = t(`building.${kind}.name`);
		this.explanation = { title, text: this.adviceOn(kind), x, y, stays: true };
	}

	/** The same for a way: what it is good for and what it costs. */
	explainLine(line: ShownLine, x: number, y: number): void {
		if (this.explanation?.stays) {
			this.explanation = null;
			return;
		}
		this.overlay = null;
		const title = t(`line.${line}.name`);
		const text = t(`line.${line}.advice`);
		this.explanation = { title, text, x, y, stays: true };
	}

	/** Words for a piece: a postern is a gate to the simulation. */
	nameOfPart(piece: WallPiece): NamedPart {
		if (piece.isOutwall) return "outwall";
		if (isOutwork(this.snapshot?.bastions, piece)) return "outwork";
		return this.isPostern(piece) ? "postern" : piece.part;
	}

	/** The same for siege gear. */
	explainGear(kind: GearState["kind"], x: number, y: number): void {
		if (this.explanation?.stays) {
			this.explanation = null;
			return;
		}
		this.overlay = null;
		const title = t(`siege.${kind}.name`);
		const text = `${t(`siege.${kind}.does`)} ${t(`siege.${kind}.advice`)}`;
		this.explanation = { title, text, x, y, stays: true };
	}

	/** The same for a part of a wall. */
	explainWall(part: NamedPart, x: number, y: number): void {
		if (this.explanation?.stays) {
			this.explanation = null;
			return;
		}
		this.overlay = null;
		const title = t(`wall.${part}.name`);
		const text = this.wallAdvice(part);
		this.explanation = { title, text, x, y, stays: true };
	}

	wallAdvice(part: NamedPart): string {
		const { menPerPiece = 0, reachMeters = 0 } = this.walls?.rules ?? {};
		return t(`wall.${part}.advice`, { men: menPerPiece, reach: reachMeters });
	}

	private adviceOn(kind: StandingKind): string {
		const { workers, produces, perMinute, buildSeconds } =
			this.definition(kind);
		const words = [`${this.describeBuilding(kind)}.`];
		const purpose = purposeOf(kind);
		if (purpose) words.push(purpose);
		if (workers > 0) words.push(t("building.places", { places: workers }));
		if (produces) {
			const good = t(`good.${produces}`);
			words.push(t("building.yields", { amount: perMinute, good }));
		}
		if (kind !== "castle") {
			words.push(t("building.takes", { time: formatSeconds(buildSeconds) }));
		}
		return words.join(" ");
	}

	closeExplanation(): void {
		this.explanation = null;
	}

	describeBuilding(kind: StandingKind): string {
		const { housing, storage, input, load = 0 } = this.definition(kind);
		const amounts = { housing, storage, load, input: input?.amount ?? 0 };
		return t(`building.${kind}.does`, amounts);
	}

	private hint(text: string): void {
		this.news.hint(text, this.now());
	}

	private refuse(text: string): void {
		this.news.refuse(text, this.now());
	}

	// ---------- Orders ----------

	private async send(command: Command): Promise<Reason> {
		const reason = await this.sim.command(command);
		if (reason !== "ok") this.refuse(t(`reason.${reason}`));
		return reason;
	}

	/** Like `send`, and clears an earlier refusal that no longer holds. */
	private async sendAndClear(command: Command): Promise<Reason> {
		const reason = await this.send(command);
		if (reason === "ok") this.news.succeed();
		return reason;
	}

	/** Whether a squad runs for its life and hears nobody. */
	isFleeing(id: number): boolean {
		return this.snapshot?.war?.squads.get(id)?.flees ?? false;
	}

	/** The chosen squads that hear an order. Tells the reason when there are none. */
	private hearing(): SquadState[] {
		const squads = this.selectedSquads;
		const able = squads.filter(({ id }) => !this.isFleeing(id));
		if (squads.length > 0 && able.length === 0) {
			this.refuse(t("reason.fleeing"));
		}
		return able;
	}

	/** Right click: attack the opponent, let sappers mend or build, or move there. */
	order(x: number, y: number): void {
		this.explanation = null;
		if (this.state !== "Z5") return;
		const pick = this.world.pick(x, y, true);
		if (!pick) return;
		const heard = this.hearing();
		if (heard.length === 0) return;
		const squads = this.siege?.order(pick, heard) ?? heard;
		if (squads.length === 0) return;
		const owner = this.ownerOf(pick);
		if (pick.type !== "ground" && owner !== undefined && owner !== HUMAN) {
			this.world.showOrder(pick.x, pick.y, "attack");
			const kind = {
				squad: "attackSquad",
				building: "attackBuilding",
				wall: "attackWall",
				gear: "attackGear",
			} as const;
			for (const { id: a } of squads) {
				this.works.delete(a);
				this.wallWorks.delete(a);
				void this.send({ kind: kind[pick.type], a, b: pick.id });
			}
			return;
		}
		this.world.showOrder(pick.x, pick.y, "move");
		const wall = pick.type === "wall" ? this.wallPiece(pick.id) : undefined;
		if (wall) {
			this.orderToWall(squads, wall);
			return;
		}
		const needsHands = pick.type === "building" && this.needsHands(pick.id);
		const isWorker = ({ kind }: SquadState) => needsHands && kind === "sapper";
		for (const { id: a } of squads.filter(isWorker)) {
			if (pick.type !== "building") break;
			this.works.set(a, pick.id);
			this.wallWorks.delete(a);
			void this.send({ kind: "attackBuilding", a, b: pick.id });
		}
		const others = squads.filter((squad) => !isWorker(squad));
		for (const { id } of others) {
			this.works.delete(id);
			this.wallWorks.delete(id);
		}
		if (others.length > 0) void this.move(others, pick.x, pick.y);
	}

	/** Sappers mend a damaged wall, everybody else climbs it. */
	private orderToWall(squads: readonly SquadState[], wall: WallPiece): void {
		const { walls } = this;
		if (!walls) return;
		const mends = ({ kind }: SquadState) =>
			kind === "sapper" && isDamaged(walls, wall);
		for (const { id: a } of squads.filter(mends)) {
			this.works.delete(a);
			this.wallWorks.set(a, wall.id);
			void this.send({ kind: "mendWall", a, b: wall.id });
		}
		const climbers = squads.filter((squad) => !mends(squad));
		const goals = crownGoals(walls, wall, climbers.length, CROWN_SPACING);
		for (const [i, squad] of climbers.entries()) {
			this.works.delete(squad.id);
			this.wallWorks.delete(squad.id);
			const { x, y } = goals[i] ?? wall;
			void this.send({
				kind: "move",
				a: squad.id,
				b: Math.round((x + 0.5) * UNITS_PER_TILE),
				c: Math.round((y + 0.5) * UNITS_PER_TILE),
			});
		}
	}

	/** An own site, or damage that sappers may mend. A decaying castle is lost. */
	private needsHands(id: number): boolean {
		const building = this.building(id);
		if (!building || !this.definitions.war) return false;
		const { kind, progress, hp, maxHp } = building;
		const isDecaying =
			kind === "castle" && (this.snapshot?.tick ?? 0) >= DECAY_FROM_TICK;
		return progress < 1 || (hp < maxHp && !isDecaying);
	}

	private get workingSquad(): SquadState | undefined {
		const { snapshot } = this;
		return this.selectedSquads.find(
			({ id }) => snapshot?.war?.squads.get(id)?.works,
		);
	}

	/** The piece of a wall that chosen sappers mend. They go on to its neighbours. */
	get mendedWall(): WallPiece | null {
		const { workingSquad: squad, walls } = this;
		const told = squad && this.wallWorks.get(squad.id);
		if (!squad || !walls || told === undefined) return null;
		const piece = this.wallPiece(told);
		if (piece && isDamaged(walls, piece)) return piece;
		const damaged = walls.pieces.filter(
			(one) => one.owner === HUMAN && isDamaged(walls, one),
		);
		return (
			nearestPiece({ ...walls, pieces: damaged }, squad.x, squad.y) ?? null
		);
	}

	/** The own building at which chosen sappers work, if any. */
	get workplace(): StandingBuilding | null {
		const { workingSquad: squad } = this;
		if (!squad || this.mendedWall) return null;
		const told = this.building(this.works.get(squad.id) ?? -1);
		if (told && this.needsHands(told.id)) return told;
		const distance = (one: StandingBuilding) =>
			wallDistance(one, this.sizeOf(one.kind), squad.x, squad.y);
		const all = this.ownBuildings.filter(({ id }) => this.needsHands(id));
		return all.sort((a, b) => distance(a) - distance(b))[0] ?? null;
	}

	private async move(
		squads: readonly SquadState[],
		x: number,
		y: number,
	): Promise<void> {
		const meant = tileOperand({ x: Math.floor(x), y: Math.floor(y) });
		const answers = await Promise.all(
			spread(squads, x, y).map(async (target) => {
				const beside = target.x !== x || target.y !== y;
				const move = (tx: number, ty: number) =>
					this.sim.command({
						kind: "move",
						a: target.id,
						b: Math.round(tx * UNITS_PER_TILE),
						c: Math.round(ty * UNITS_PER_TILE),
						// Without a way to the point itself the whole group stays.
						...(beside ? { d: meant } : {}),
					});
				const answer = await move(target.x, target.y);
				return answer === "ok" || !beside ? answer : move(x, y);
			}),
		);
		const refused = answers.find((answer) => answer !== "ok");
		if (refused) this.refuse(t(`reason.${refused}`));
	}

	setFormation(formation: Formation): void {
		const heard = this.hearing();
		const squads = heard.filter(({ id }) => !this.isOnWall(id));
		if (heard.length > 0 && squads.length === 0) {
			this.refuse(t("reason.noRoomForFormation"));
			return;
		}
		const able = squads.filter(({ kind }) => !formationBlock(kind, formation));
		const [first] = squads;
		if (first && able.length === 0) {
			this.refuse(formationBlock(first.kind, formation) ?? "");
		}
		for (const { id } of able) {
			void this.send({
				kind: "setFormation",
				a: id,
				b: FORMATIONS.indexOf(formation),
			});
		}
	}

	private nextFormation(): void {
		const squads = this.hearing();
		const isFree = ({ kind }: SquadState) => !formationBlock(kind, "wedge");
		const lead = squads.find(isFree) ?? squads[0];
		if (!lead) return;
		const from = FORMATIONS.indexOf(lead.formation);
		const others = [1, 2].map(
			(by) => FORMATIONS[(from + by) % FORMATIONS.length] ?? "line",
		);
		const next = others.find((one) => !formationBlock(lead.kind, one));
		// Whoever has no choice hears why.
		const isOnlyLine = !isFree(lead) && lead.formation === "line";
		this.setFormation((isOnlyLine ? others[0] : next) ?? "line");
	}

	get isHolding(): boolean {
		const squads = this.selectedSquads;
		return squads.length > 0 && squads.every(({ order }) => order === "hold");
	}

	private toggleHold(): void {
		const b = this.isHolding ? 0 : 1;
		for (const { id: a } of this.hearing())
			void this.send({ kind: "hold", a, b });
	}

	private retreat(): void {
		for (const { id: a } of this.hearing()) {
			void this.send({ kind: "retreat", a });
		}
	}

	// ---------- Strength of the squads ----------

	private readonly sizeOf = (kind: StandingKind) => this.definition(kind).size;

	/** All kinds that this simulation knows. */
	get troops(): readonly TroopDefinition[] {
		const { war, troops } = this.definitions;
		return war?.troops ?? troops;
	}

	private troopDefinition(kind: TroopKind): TroopDefinition | undefined {
		return this.troops.find((troop) => troop.kind === kind);
	}

	private refillBlockOf(squad: SquadState): string | null {
		const troop = this.troopDefinition(squad.kind);
		const { player, snapshot } = this;
		if (!troop || !player || !snapshot) return null;
		if (isHired(snapshot.commerce, squad.id) && isThin(squad)) {
			return t("reason.hiredMen");
		}
		if (this.isFleeing(squad.id)) return t("reason.fleeing");
		return refillBlock(squad, troop, player, snapshot.buildings, this.sizeOf);
	}

	/** Chosen squads that could take men and do not yet. */
	private get refillable(): SquadState[] {
		return this.selectedSquads.filter(
			(squad) => !squad.refill && this.refillBlockOf(squad) === null,
		);
	}

	/** Men are called to the chosen squads, and there is no further one to call for. */
	get isRefilling(): boolean {
		return (
			this.selectedSquads.some(({ refill }) => refill) &&
			this.refillable.length === 0
		);
	}

	/** Why no chosen squad can be filled up, or `null`. */
	get refillBlock(): string | null {
		if (this.isRefilling || this.refillable.length > 0) return null;
		const squads = this.selectedSquads;
		const squad = squads.find(isThin) ?? squads[0];
		return squad ? this.refillBlockOf(squad) : null;
	}

	private toggleRefill(): void {
		const { refillBlock: block } = this;
		if (block) {
			this.refuse(block);
			return;
		}
		const b = this.isRefilling ? 1 : 0;
		const squads = b
			? this.selectedSquads.filter(({ refill }) => refill)
			: this.refillable;
		for (const { id: a } of squads) {
			void this.sendAndClear({ kind: "refill", a, b });
		}
	}

	/** Why the chosen squads cannot be merged, or `null`. */
	get mergeBlock(): string | null {
		const steps = this.mergeSteps;
		return typeof steps === "string" ? t(steps) : null;
	}

	private get mergeSteps(): ReturnType<typeof mergeSteps> {
		const squads = this.selectedSquads;
		const able = squads.filter(({ id }) => !this.isFleeing(id));
		const isLost = squads.length > 0 && able.length === 0;
		return isLost ? "reason.fleeing" : mergeSteps(able);
	}

	/** What merging leaves of the squads that take part, or `null` if it is not possible. */
	get mergeOutcome(): { squads: number; men: number; most: number } | null {
		const steps = this.mergeSteps;
		if (typeof steps === "string") return null;
		const men = new Map<number, number>();
		let most = 0;
		for (const { a, b } of steps) {
			const [taker, giver] = [this.squad(a), this.squad(b)];
			if (!taker || !giver) return null;
			most = taker.maxFigures;
			const has = men.get(a) ?? taker.figures;
			const gives = men.get(b) ?? giver.figures;
			const moved = Math.min(taker.maxFigures - has, gives);
			men.set(a, has + moved);
			men.set(b, gives - moved);
		}
		const left = [...men.values()].filter((count) => count > 0);
		const sum = left.reduce((all, count) => all + count, 0);
		return { squads: left.length, men: sum, most };
	}

	private async merge(): Promise<void> {
		const steps = this.mergeSteps;
		if (typeof steps === "string") {
			this.refuse(t(steps));
			return;
		}
		for (const step of steps) {
			const answer = await this.sendAndClear({ kind: "merge", ...step });
			if (answer !== "ok") return;
		}
	}

	private dismissBlockOf(squad: SquadState): string | null {
		if (this.isFleeing(squad.id)) return t("reason.fleeing");
		return this.snapshot && dismissBlock(squad, this.snapshot, this.sizeOf);
	}

	private get dismissable(): number[] {
		return this.selectedSquads
			.filter((squad) => this.dismissBlockOf(squad) === null)
			.map(({ id }) => id);
	}

	/** Why no chosen squad can be dismissed, or `null`. */
	get dismissBlock(): string | null {
		const reasons = this.selectedSquads.map((s) => this.dismissBlockOf(s));
		if (reasons.includes(null)) return null;
		return reasons[0] ?? t("reason.notNearCastle");
	}

	private askDismiss(): void {
		if (this.squads.length === 0) return;
		const { dismissBlock: block } = this;
		if (block) this.refuse(block);
		else this.setDialog({ type: "dismiss", ids: this.dismissable });
	}

	dismiss(): void {
		if (this.dialog?.type !== "dismiss") return;
		for (const a of this.dialog.ids) {
			void this.sendAndClear({ kind: "dismiss", a });
		}
		this.setDialog(null);
	}

	private saveGroup(index: number): void {
		if (this.squads.length === 0) return;
		this.groups[index] = [...this.squads];
		if (this.overlay === "groups") this.overlay = null;
		const [first, ...more] = this.selectedSquads;
		if (!first) return;
		const figures = more.reduce((sum, s) => sum + s.figures, first.figures);
		const name =
			more.length > 0
				? t("squad.several", { count: more.length + 1, figures })
				: t(`troop.${first.kind}.name`);
		const text = t("group.saved", { number: index + 1, name });
		this.news.succeedWith(text, null, this.now());
	}

	/** Why no group can be called now, or `null`. */
	groupBlock(index: number): string | null {
		if (this.state === "Z2" || this.line) return t("group.placing");
		return this.groups[index]?.length
			? null
			: t("group.missing", { number: index + 1 });
	}

	recallGroup(index: number): void {
		const block = this.groupBlock(index);
		const group = this.groups[index] ?? [];
		const first = this.squad(group[0] ?? -1);
		if (block) this.refuse(block);
		if (block || !first) return;
		this.chooseSquads(group);
		this.look(first.x, first.y);
	}

	// ---------- Buildings ----------

	/** Why a building needs research first, or `null`. */
	studyBlock(kind: StandingKind): string | null {
		const isLocked =
			kind === "smithy" && this.research?.knows("smithcraft") === false;
		return isLocked ? t("reason.notResearched") : null;
	}

	chooseBuilding(kind: StandingKind): void {
		if (this.zoneNow.type === "preview" && this.zoneNow.building === kind) {
			this.setZone({ type: "build" });
			return;
		}
		const block =
			this.studyBlock(kind) ?? this.costBlock(this.definition(kind).cost);
		if (block) {
			this.refuse(block);
			return;
		}
		const { x, y } = this.crosshair ?? this.world.camera();
		this.setZone({
			type: "preview",
			building: kind,
			...this.corner(kind, x, y),
			rotation: 0,
			reason: null,
		});
		this.setCrosshair(null);
		this.askPlace();
	}

	/** The tile of a line: a first piece lies on the ground at once. */
	chooseLine(line: ShownLine): void {
		const { planLine } = this.sim;
		if (!planLine) return;
		if (this.line?.line === line) {
			this.setZone({ type: "build" });
			return;
		}
		const price = this.linePrice(line);
		const block = price && this.costBlock(price);
		if (block) {
			this.refuse(block);
			return;
		}
		const { x, y } = this.crosshair ?? this.world.camera();
		this.line?.close();
		this.setZone({ type: "line", line });
		this.setCrosshair(null);
		this.line = new LineWork(
			line,
			{
				sim: { planLine: (...plan) => planLine.apply(this.sim, plan) },
				world: this.world,
				map: this.map,
				sizeOf: this.sizeOf,
				buildings: () => this.snapshot?.buildings ?? [],
				player: () => this.player,
				owed: (cost) => this.owed(cost),
				moved: () => this.onLineMoved?.(),
			},
			{ x: Math.floor(x), y: Math.floor(y) },
			this.byKeys,
		);
	}

	private async buildLine(line: LineWork): Promise<void> {
		if (!line.plan || this.isBuildingLine) return;
		if (!line.isCurrent) {
			// The verdict still belongs to the line before the last step.
			this.isBuildingLine = true;
			await line.settle();
			this.isBuildingLine = false;
			if (this.line !== line) return;
		}
		if (line.block) {
			this.refuse(line.block);
			return;
		}
		this.isBuildingLine = true;
		const [from, to] = line.ends;
		const [first, last] = [tileOperand(from), tileOperand(to)];
		const reason = await this.send(
			line.line === "moat"
				? { kind: "buildMoat", a: first, b: last }
				: line.line === "outwall"
					? { kind: "buildOutwall", a: first, b: last }
					: {
							kind: "buildLine",
							a: LINES.indexOf(line.line),
							b: first,
							c: last,
						},
		);
		this.isBuildingLine = false;
		if (reason !== "ok") return;
		this.news.succeed();
		if (this.line === line) line.goOn();
	}

	// ---------- Gates and towers ----------

	/** The tile of gate or tower: the preview sits on the nearest piece of a wall at once. */
	chooseWallPart(part: SetPart): void {
		const { walls, zoneNow: zone } = this;
		if (!walls) return;
		if (zone.type === "wallPart" && zone.part === part) {
			this.setZone({ type: "build" });
			return;
		}
		const block = this.partPriceBlock(part);
		const { x, y } = this.crosshair ?? this.world.camera();
		const pieces = walls.pieces.filter((one) => canCarry(walls, one, part));
		const piece =
			nearestPiece({ ...walls, pieces }, x, y) ?? nearestPiece(walls, x, y);
		if (block || !piece) {
			const needs = part === "gate" ? "needsStraightWall" : "needsStoneWall";
			this.refuse(block ?? t(`reason.${needs}`));
			return;
		}
		this.partAllowed = false;
		const at = { x: piece.x, y: piece.y };
		this.setZone({ type: "wallPart", part, at, reason: null });
		this.setCrosshair(null);
		void this.askPart();
	}

	/** What is missing for the cheapest kind, or `null`. */
	partPriceBlock(part: SetPart): string | null {
		const { walls, player } = this;
		if (!walls || !player) return null;
		const { tower, gate, palisadeGate } = walls.parts;
		if (part === "postern") {
			const { siege } = this;
			return siege && this.costBlock(siege.rules.postern);
		}
		const kinds = part === "tower" ? [tower] : [palisadeGate, gate];
		const blocks = kinds.map(({ cost }) => this.costBlock(cost));
		return blocks.includes(null) ? null : (blocks[0] ?? null);
	}

	private moveSetting(piece: WallPiece | undefined): void {
		const zone = this.zoneNow;
		if (zone.type !== "wallPart" || !piece) return;
		if (piece.x === zone.at.x && piece.y === zone.at.y) return;
		const at = { x: piece.x, y: piece.y };
		this.zoneNow = { ...zone, at, reason: null, isSet: false };
		void this.askPart();
	}

	private async askPart(): Promise<void> {
		const zone = this.zoneNow;
		const { planPart } = this.sim;
		if (zone.type !== "wallPart" || zone.isSet || !planPart) return;
		const { part, at } = zone;
		const { planSiege } = this.sim;
		this.showSetting();
		this.placeRequest += 1;
		const request = this.placeRequest;
		const reason =
			part !== "postern"
				? await planPart.call(this.sim, part, at)
				: ((await planSiege?.call(this.sim, partOrder(part, at))) ??
					"unknownTarget");
		if (request !== this.placeRequest) return;
		this.zoneNow = { ...zone, reason };
		this.partAllowed = reason === "ok";
		this.showSetting();
	}

	private showSetting(): void {
		const { zoneNow: zone, setting: part } = this;
		if (zone.type !== "wallPart" || !part) return;
		this.world.setWallPart?.({
			...zone.at,
			part,
			isAllowed: this.partAllowed,
			...(zone.part === "postern" && { isPostern: true }),
		});
	}

	private async setPart(): Promise<void> {
		const zone = this.zoneNow;
		if (zone.type !== "wallPart" || zone.isSet) return;
		if (zone.reason !== null && zone.reason !== "ok") {
			this.refuse(this.previewBlock ?? "");
			return;
		}
		const reason = await this.send(partOrder(zone.part, zone.at));
		if (reason !== "ok") return;
		this.news.succeed();
		const now = this.zoneNow;
		if (now.type !== "wallPart" || now.part !== zone.part) return;
		if (now.at.x !== zone.at.x || now.at.y !== zone.at.y) return;
		// An answer on its way would only say that something stands here by now.
		this.placeRequest += 1;
		this.zoneNow = { ...now, isSet: true };
		this.world.setWallPart?.(null);
	}

	/** A gate wants to stand like this from now on. */
	setGate(mode: GateMode): void {
		const { selectedWall: gate } = this;
		if (!gate || !isGate(gate.part) || gate.mode === mode) return;
		if (this.isPostern(gate)) return;
		void this.sendAndClear({
			kind: "setGate",
			a: gate.id,
			b: GATE_MODES.indexOf(mode),
		});
	}

	/** The portcullis of the chosen gate, `null` without one. */
	get portcullis(): Portcullis | null {
		const { selectedWall: gate, snapshot } = this;
		const drop = gate && snapshot?.strongholds?.gates.get(gate.id);
		return drop ? portcullisOf(drop) : null;
	}

	/** Falls at once: whoever has to ask first comes too late. */
	dropGate(): void {
		const { selectedWall: gate, portcullis } = this;
		if (!gate || !portcullis) return;
		if (portcullis.block) this.refuse(portcullis.block);
		else void this.sendAndClear({ kind: "dropGate", a: gate.id });
	}

	private nextGateMode(): void {
		const { selectedWall: gate } = this;
		if (!gate || !isGate(gate.part)) return;
		const next = (GATE_MODES.indexOf(gate.mode) + 1) % GATE_MODES.length;
		this.setGate(GATE_MODES[next] ?? "automatic");
	}

	/** Keys or mouse: only with keys a ring shows the end that they steer. */
	useKeys(byKeys: boolean): void {
		this.byKeys = byKeys;
		this.line?.useKeys(byKeys);
	}

	private corner(kind: StandingKind, x: number, y: number) {
		const { size } = this.definition(kind);
		const inside = (value: number, limit: number) =>
			Math.min(limit - size, Math.max(0, Math.round(value - size / 2)));
		return { x: inside(x, this.map.width), y: inside(y, this.map.height) };
	}

	/** Whether a finger at this point takes the preview; then `carry` moves it. */
	grab(x: number, y: number): boolean {
		if (this.line) return this.line.grab(x, y);
		const zone = this.zoneNow;
		const ground = this.world.groundAt(x, y);
		if (zone.type !== "preview" || !ground) return false;
		const { size } = this.definition(zone.building);
		this.grip = { x: ground.x - zone.x, y: ground.y - zone.y };
		const isOn = [this.grip.x, this.grip.y].every((v) => v >= 0 && v <= size);
		const middle = this.world.toScreen(zone.x + size / 2, zone.y + size / 2);
		const distance = middle && Math.hypot(middle.x - x, middle.y - y);
		return isOn || (distance !== null && distance <= GRIP);
	}

	carry(x: number, y: number): void {
		this.line?.carry(x, y);
		const ground = this.world.groundAt(x, y);
		if (this.zoneNow.type !== "preview" || !ground) return;
		const { size } = this.definition(this.zoneNow.building);
		this.movePreview({
			x: clamp(Math.round(ground.x - this.grip.x), this.map.width - size),
			y: clamp(Math.round(ground.y - this.grip.y), this.map.height - size),
		});
	}

	/** The pointer lets go of a grip. */
	letGo(): void {
		this.line?.letGo();
	}

	/** Words that only came because the mouse rested go with it. */
	leaveWorld(): void {
		this.showHover(null);
		if (!this.explanation?.stays) this.explanation = null;
	}

	private showHover(target: HoverTarget | null): void {
		const shown = target ? `${target.type} ${target.id}` : "";
		if (shown !== this.shownHover) this.world.setHover?.(target);
		this.shownHover = shown;
	}

	/** What a click at this point would choose. */
	private targetAt(x: number, y: number): HoverTarget | null {
		const isChoosing = ["Z0", "Z1", "Z4", "Z5"].includes(this.state);
		const next = () =>
			this.several ? this.world.pick(x, y) : this.pickNext(x, y);
		const pick = isChoosing ? next() : null;
		if (!pick || pick.type === "squad") return null;
		if (pick.type === "building") {
			return this.ownerOf(pick) === HUMAN
				? { type: "building", id: pick.id }
				: null;
		}
		if (pick.type === "wall") {
			return this.ownerOf(pick) === HUMAN
				? { type: "wall", id: pick.id }
				: null;
		}
		if (pick.type === "gear") {
			return this.ownerOf(pick) === HUMAN
				? { type: "gear", id: pick.id }
				: null;
		}
		const stretch = this.ownStretchAt(pick.x, pick.y);
		return stretch ? { type: "stretch", id: stretch.id } : null;
	}

	hover(x: number, y: number): void {
		if (!this.explanation?.stays) this.explanation = null;
		if (this.world.setHover) this.showHover(this.targetAt(x, y));
		this.setCrosshair(null);
		this.line?.hover(x, y);
		if (this.placing) {
			this.placing.hover(x, y);
			return;
		}
		if (this.zoneNow.type === "wallPart" && this.walls) {
			const pick = this.world.pick(x, y);
			const on = pick?.type === "wall" && this.wallPiece(pick.id);
			const at = this.world.groundAt(x, y);
			if (on && on.owner === HUMAN) this.moveSetting(on);
			else if (at) this.moveSetting(nearestPiece(this.walls, at.x, at.y));
			return;
		}
		if (this.zoneNow.type !== "preview") return;
		const ground = this.world.groundAt(x, y);
		if (ground) {
			this.movePreview(this.corner(this.zoneNow.building, ground.x, ground.y));
		}
	}

	private movePreview(to: { x: number; y: number }): void {
		const zone = this.zoneNow;
		if (zone.type !== "preview" || (zone.x === to.x && zone.y === to.y)) return;
		this.zoneNow = { ...zone, ...to, reason: null };
		this.askPlace();
	}

	private rotatePreview(): void {
		if (this.zoneNow.type !== "preview") return;
		const rotation = (this.zoneNow.rotation + 1) % 4;
		this.zoneNow = { ...this.zoneNow, rotation, reason: null };
		this.askPlace();
	}

	private async askPlace(): Promise<void> {
		const zone = this.zoneNow;
		if (zone.type !== "preview") return;
		this.showPreview(zone);
		this.placeRequest += 1;
		const request = this.placeRequest;
		const reason = await this.sim.canPlace(
			zone.building,
			zone.x,
			zone.y,
			zone.rotation,
		);
		if (request !== this.placeRequest) return;
		const isObstructed = reason === "blocked" || reason === "notOnWater";
		const trouble = isObstructed
			? siteTrouble(this.map, this.snapshot?.buildings ?? [], this.sizeOf, {
					kind: zone.building,
					x: zone.x,
					y: zone.y,
				})
			: null;
		const answered = { ...zone, reason, trouble };
		this.zoneNow = answered;
		this.showPreview(answered);
	}

	private showPreview(placing: Placing): void {
		const { building, x, y, rotation, reason, trouble } = placing;
		// Until the answer arrives the last colour stays; a flicker would only distract.
		this.previewAllowed =
			reason === null ? this.previewAllowed : reason === "ok";
		this.world.setPreview({
			building,
			x,
			y,
			rotation,
			allowed: this.previewAllowed,
			blockedTiles: trouble?.tiles ?? this.steepTilesOf(placing),
			steep: steepGround(this.map, this.sizeOf(building), x, y),
		});
	}

	private steepTilesOf({ building, x, y, reason }: Placing) {
		if (reason !== "tooSteep") return undefined;
		return steepTiles(this.map, this.sizeOf(building), x, y) ?? undefined;
	}

	async place(): Promise<void> {
		const zone = this.zoneNow;
		if (zone.type !== "preview") return;
		if (zone.reason !== null && zone.reason !== "ok") {
			this.refuse(this.previewBlock ?? "");
			return;
		}
		const reason = await this.send({
			kind: "build",
			a: EVERY_BUILDING.indexOf(zone.building),
			b: zone.x,
			c: zone.y,
			d: zone.rotation,
		});
		if (reason !== "ok") return;
		this.news.succeed();
		this.setZone({ type: "build" });
	}

	private togglePriority(): void {
		const { selectedWall: wall } = this;
		const isWall = wall !== undefined && isPlain(wall.part);
		if (this.selectedStretch || isWall) this.refuse(t("building.noWork"));
		const building = this.selectedBuilding;
		if (!building) return;
		if (building.maxWorkers === 0) {
			this.refuse(t("building.noWork"));
			return;
		}
		void this.send({
			kind: "setPriority",
			a: building.id,
			b: building.priority ? 0 : 1,
		});
	}

	private askDemolish(): void {
		const { selectedStretch: stretch } = this;
		if (stretch) this.setDialog({ type: "demolish", id: stretch.id });
		const { selectedWall: wall } = this;
		if (wall) this.setDialog({ type: "demolish", id: wall.id });
		const building = this.selectedBuilding;
		if (!building) return;
		if (building.kind === "castle") this.refuse(t("building.castleStays"));
		else this.setDialog({ type: "demolish", id: building.id });
	}

	demolish(): void {
		if (this.dialog?.type !== "demolish") return;
		void this.send({ kind: "demolish", a: this.dialog.id });
		this.setDialog(null);
		this.setZone({ type: "rest" });
	}

	// ---------- Wares ----------

	/** Chooses the own market and opens its window. */
	openMarket(): void {
		const market = finishedMarket(this.ownBuildings);
		if (!market) return;
		this.setZone({ type: "building", id: market.id });
		this.overlay = "market";
		this.presetWare = null;
	}

	/** Buys ten, or tells what is missing. */
	buy(ware: Ware): void {
		const deal = this.offer(ware)?.buy;
		if (!deal || !this.player) return;
		if (!deal.block) {
			void this.sendAndClear({ kind: "buy", a: WARES.indexOf(ware), b: 1 });
			return;
		}
		const cost = { wood: 0, stone: 0, iron: 0, food: 0, coins: deal.coins };
		const isPoor = deal.block === t("market.poor");
		const missing = isPoor && goodsBlock(this.player.goods, cost);
		this.refuse(missing || t("reason.storeFull"));
	}

	sell(ware: Ware): void {
		const deal = this.offer(ware)?.sell;
		if (!deal) return;
		if (deal.block) this.refuse(t("reason.notEnoughGoods"));
		else void this.sendAndClear({ kind: "sell", a: WARES.indexOf(ware), b: 1 });
	}

	private offer(wanted: Ware) {
		const all = offers(this.snapshot, this.definitions);
		return all.find(({ ware }) => ware === wanted);
	}

	/** What the rafts of a landing carry, and how much of it stays at home. */
	loadRafts(landing: number, ware: Ware | null, reserve: number): void {
		if (reserve < 0) return;
		const b = ware ? WARES.indexOf(ware) : -1;
		void this.sendAndClear({ kind: "loadRafts", a: landing, b, c: reserve });
	}

	// ---------- Steps of trade ----------

	/** The ware whose board stands beside the market, `null` for none. */
	get openPreset(): Ware | null {
		const isShown =
			this.overlay === "market" && this.research?.knows("marketOrder");
		return isShown ? this.presetWare : null;
	}

	togglePreset(ware: Ware): void {
		this.presetWare = this.openPreset === ware ? null : ware;
	}

	/** What the market trades by itself. */
	presetOf(ware: Ware): Preset | null {
		const sent = this.sentPresets.get(ware);
		if (sent) return sent.preset;
		return this.snapshot?.tradeRights?.presets[ware] ?? null;
	}

	async setPreset(ware: Ware, preset: Preset | null): Promise<void> {
		const sent = { preset };
		this.sentPresets.set(ware, sent);
		await this.sendAndClear(presetOrder(ware, preset));
		if (this.sentPresets.get(ware) === sent) this.sentPresets.delete(ware);
	}

	/** Takes a ware for the rafts of a landing with a staple or lets go of it. */
	toggleFreight(landing: number, ware: Ware): void {
		const site = this.snapshot?.trade?.sites.get(landing);
		if (!site) return;
		const staple = stapleOf(this.snapshot?.tradeRights, landing);
		for (const order of wareOrders(landing, site, staple, ware)) {
			void this.sendAndClear(order);
		}
	}

	/** What stays in the store of one of both wares. */
	keepFreight(
		landing: number,
		ware: Ware,
		isSecond: boolean,
		reserve: number,
	): void {
		if (reserve < 0) return;
		void this.sendAndClear(restOrder(landing, ware, isSecond, reserve));
	}

	/** What a market sends over land, and how much of it stays at home. */
	loadCart(market: number, ware: Ware | null, reserve: number): void {
		if (reserve < 0) return;
		const c = ware ? reserve : 0;
		void this.sendAndClear({ kind: "cart", a: market, b: wareId(ware), c });
	}

	/** The day of the market, `null` while nobody knows how to call it. */
	get marketDay(): MarketDayView | null {
		const commerce = this.snapshot?.commerce;
		if (!commerce || !this.player) return null;
		if (!this.research?.knows("marketDay")) return null;
		return marketDayView(commerce, this.player);
	}

	callMarketDay(): void {
		const { marketDay: day } = this;
		if (!day) return;
		if (day.block) this.refuse(day.block);
		else void this.sendAndClear({ kind: "marketDay" });
	}

	/** Whether coins stand for missing goods, `null` while nobody knows how. */
	get exchange(): boolean | null {
		if (!this.research?.knows("exchange")) return null;
		return this.snapshot?.tradeRights?.exchange.isOn ?? false;
	}

	async toggleExchange(): Promise<void> {
		const a = this.exchange ? 0 : 1;
		if ((await this.sendAndClear({ kind: "exchange", a })) !== "ok") return;
		// The verdict on the preview may be another one now.
		this.askPlace();
		this.line?.refresh();
		void this.askPart();
	}

	private swap(cost: Goods): Swapped {
		const have = this.player?.goods ?? cost;
		return swapped(cost, have, this.snapshot?.tradeRights);
	}

	/** What a building really takes from the store and the purse. */
	owed(cost: Goods): Goods {
		return this.swap(cost).paid;
	}

	/** What is missing for something that is built, or `null`. */
	costBlock(cost: Goods): string | null {
		return this.player && goodsBlock(this.player.goods, this.owed(cost));
	}

	/** Coins that the preview costs instead of goods, `null` for none. */
	get surcharge(): Swapped | null {
		const zone = this.zoneNow;
		const { line, setting } = this;
		let cost: Goods | null | undefined = null;
		if (line) cost = line.isCurrent ? line.plan?.cost : null;
		else if (zone.type === "preview") {
			cost = this.definition(zone.building).cost;
		} else if (zone.type === "wallPart" && !zone.isSet && setting) {
			cost = this.partCost(zone.part, setting);
		} else {
			const works = [this.camp, this.outwork];
			cost = works.find((work) => work?.aim)?.cost;
		}
		const swap = cost && this.swap(cost);
		return swap && swap.coins > 0 ? swap : null;
	}

	forge(smithy: number, ware: "tools" | "arms"): void {
		const site = this.snapshot?.trade?.sites.get(smithy);
		if (site?.makes === ware) return;
		const b = ware === "arms" ? 1 : 0;
		void this.sendAndClear({ kind: "forge", a: smithy, b });
	}

	/** The barracks explain the kind that was touched last. */
	touchTroop(kind: TroopKind): void {
		this.touchedTroop = kind;
	}

	/** Whether the barracks hire men for coins, `null` while nobody knows how. */
	get isHiring(): boolean | null {
		return this.research?.knows("hiredTroops") ? this.wantsHired : null;
	}

	chooseHiring(wantsHired: boolean): void {
		this.wantsHired = wantsHired;
	}

	hireBlock(barracks: number): string | null {
		const commerce = this.snapshot?.commerce;
		if (!commerce || !this.player) return null;
		return hireBlock(commerce, this.player, barracks);
	}

	hire(barracks: number, kind: TroopKind): void {
		const block = this.hireBlock(barracks);
		if (block) this.refuse(block);
		else {
			const b = ALL_TROOPS.indexOf(kind);
			void this.sendAndClear({ kind: "hire", a: barracks, b });
		}
	}

	train(kind: TroopKind): void {
		const { selectedBuilding: barracks, player } = this;
		const troop = this.troopDefinition(kind);
		if (!barracks || !player || !troop) return;
		const missing = missingBuildings(troop, this.ownBuildings);
		const block =
			needSentences(missing)[0] ?? trainBlock(troop, player, barracks);
		if (block) this.refuse(block);
		else {
			void this.send({
				kind: "train",
				a: barracks.id,
				b: ALL_TROOPS.indexOf(kind),
			});
		}
	}

	cancelTraining(): void {
		const barracks = this.selectedBuilding;
		if (barracks?.queue) {
			void this.send({ kind: "cancelTraining", a: barracks.id });
		} else this.refuse(t("training.nothingToCancel"));
	}

	// ---------- Time and dialogs ----------

	/** By the player or by a window that waits for him. */
	get isHalted(): boolean {
		return this.paused || this.dialog !== null;
	}

	private applySpeed(): void {
		const still = this.isHalted || this.hidden;
		const speed = still ? "paused" : this.speed;
		if (speed !== this.sentSpeed) this.sim.setSpeed(speed);
		this.sentSpeed = speed;
		if (this.isHalted) this.onHalted?.();
	}

	setSpeed(speed: Match["speed"]): void {
		this.speed = speed;
		this.applySpeed();
	}

	private changeSpeed(by: number): void {
		const speed = RUNNING_SPEEDS[RUNNING_SPEEDS.indexOf(this.speed) + by];
		if (speed) this.setSpeed(speed);
		this.hint(`${t("menu.speed")}: ${t(`menu.speed.${this.speed}`)}`);
	}

	setHidden(hidden: boolean): void {
		this.hidden = hidden;
		this.applySpeed();
	}

	setDialog(dialog: Dialog | null): void {
		this.dialog = dialog;
		this.explanation = null;
		if (dialog) {
			this.endAimedFrame(false);
			this.marquee = null;
		}
		this.applySpeed();
	}

	surrender(): void {
		this.surrendered = true;
		this.paused = false;
		this.setDialog(null);
		void this.send({ kind: "surrender" });
	}

	// ---------- Actions of keys and buttons ----------

	act(action: MatchAction): void {
		switch (action) {
			case "openBuild":
				this.setZone({ type: "build" });
				break;
			case "closeBuild":
				this.setZone({ type: "rest" });
				break;
			case "rotatePreview":
				if (this.placing) {
					this.placing.next();
					break;
				}
				if (this.zoneNow.type === "squads") this.toggleSiege();
				this.rotatePreview();
				this.line?.switchEnd();
				this.nextGateMode();
				break;
			case "nextFormation":
				this.nextFormation();
				break;
			case "toggleHold":
				this.toggleHold();
				break;
			case "retreat":
				this.retreat();
				break;
			case "toggleRefill":
				this.toggleRefill();
				break;
			case "merge":
				if (this.squads.length > 0) void this.merge();
				break;
			case "askDismiss":
				this.askDismiss();
				break;
			case "togglePriority":
				this.togglePriority();
				break;
			case "askDemolish":
				this.askDemolish();
				break;
			case "toggleSeveral":
				if (this.hasSquads) this.several = !this.several;
				else this.refuse(t("several.none"));
				break;
			case "explain":
				this.explainCrosshair();
				break;
			case "showCastle":
				this.showCastle();
				break;
			case "toggleMap":
				this.toggleOverlay("map");
				break;
			case "toggleLetter":
				if (this.feud) this.toggleOverlay("letter");
				break;
			case "toggleResearch":
				this.toggleResearch();
				break;
			case "openMenu":
				this.setDialog({ type: "menu" });
				break;
			case "togglePause":
				this.paused = !this.paused;
				this.applySpeed();
				break;
			case "slower":
				this.changeSpeed(-1);
				break;
			case "faster":
				this.changeSpeed(1);
				break;
			case "cancel":
				this.cancel();
				break;
			case "confirm":
				this.confirm(false);
				break;
			case "confirmAdd":
				this.confirm(true);
				break;
			case "group1":
			case "group2":
			case "group3":
				this.recallGroup(Number(action.at(-1)) - 1);
				break;
			default:
				this.saveGroup(Number(action.at(-1)) - 1);
		}
	}

	private toggleSiege(): void {
		this.explanation = null;
		if (this.overlay === "groups") this.overlay = null;
		this.camp?.leave();
		this.outwork?.leave();
		this.siege?.toggle();
	}

	/** The chosen building or squad stays. */
	private toggleResearch(): void {
		const { research } = this;
		if (!research) return;
		if (research.isOpen) {
			research.close();
			return;
		}
		if (this.zoneNow.type === "build") this.setZone({ type: "rest" });
		this.endAimedFrame(false);
		this.marquee = null;
		this.several = false;
		this.overlay = null;
		this.explanation = null;
		research.open();
	}

	toggleOverlay(overlay: Overlay): void {
		this.research?.close();
		this.overlay = this.overlay === overlay ? null : overlay;
		this.presetWare = null;
		this.hasLetterCome = false;
		this.explanation = null;
	}

	/** Closes exactly the topmost thing. */
	private cancel(): void {
		if (this.dialog) {
			const fromMenu = ["keys", "settings", "surrender", "leave"];
			const isBack = fromMenu.includes(this.dialog.type);
			this.setDialog(isBack ? { type: "menu" } : null);
			return;
		}
		if (this.research?.isOpen) {
			this.research.close();
			return;
		}
		const wasExplained = this.explanation?.stays;
		this.explanation = null;
		if (wasExplained) return;
		if (this.placing) this.placing.back();
		else if (this.openPreset) this.presetWare = null;
		else if (this.overlay) this.overlay = null;
		else if (this.several) this.several = false;
		else if (this.siege?.back()) return;
		else {
			this.setZone({
				type: this.state === "Z2" || this.line ? "build" : "rest",
			});
		}
	}

	/** Shows the whole castle; steps back for that, but never nearer. */
	showCastle(instant = false): void {
		const castle = this.map.castles[HUMAN];
		if (!castle) return;
		const { size } = this.definition("castle");
		const half = size / 2;
		const step = castleZoom(size) - this.world.camera().zoom;
		// A zoom would stop the way there, so it comes first.
		if (step < 0) this.world.zoom(step);
		this.setCrosshair(null);
		const { angle } = this.world.camera();
		// The orders of a squad cover the lower part of the picture.
		const down = this.squads.length > 0 ? UNDER_ORDERS : 0;
		this.world.lookAt(
			castle.x + half - Math.sin(angle) * down,
			castle.y + half + Math.cos(angle) * down,
			instant,
		);
	}

	// ---------- Playing without a mouse ----------

	/** Jumps there. The next arrow key begins in the middle of the new picture. */
	look(x: number, y: number): void {
		this.research?.close();
		this.setCrosshair(null);
		this.world.lookAt(x, y);
	}

	private setCrosshair(position: { x: number; y: number } | null): void {
		if (!position && !this.crosshair) return;
		this.crosshair = position;
		if (!position) this.endAimedFrame(false);
		this.world.setCrosshair(position);
	}

	/**
	 * Moves crosshair or preview; `x` to the right and `y` down the screen, in tiles.
	 * Returns the new place.
	 */
	aim(x: number, y: number, frame = false): { x: number; y: number } {
		const { angle, ...middle } = this.world.camera();
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const step = { x: x * cos - y * sin, y: x * sin + y * cos };
		if (this.placing) {
			return this.placing.step(Math.round(step.x), Math.round(step.y));
		}
		if (this.line) {
			this.line.step(Math.round(step.x), Math.round(step.y));
			const end = this.line.activeEnd;
			return { x: end.x + 0.5, y: end.y + 0.5 };
		}
		if (this.zoneNow.type === "wallPart" && this.walls) {
			const { at } = this.zoneNow;
			this.moveSetting(pieceTowards(this.walls, at, step.x, step.y));
			const now = this.zoneNow.at;
			return { x: now.x + 0.5, y: now.y + 0.5 };
		}
		if (this.zoneNow.type === "preview") {
			const { size } = this.definition(this.zoneNow.building);
			this.movePreview({
				x: clamp(this.zoneNow.x + Math.round(step.x), this.map.width - size),
				y: clamp(this.zoneNow.y + Math.round(step.y), this.map.height - size),
			});
			return { x: this.zoneNow.x, y: this.zoneNow.y };
		}
		const from = this.crosshair ?? middle;
		if (frame) this.frameStart ??= { x: from.x, y: from.y };
		const to = {
			x: clamp(from.x + step.x, this.map.width),
			y: clamp(from.y + step.y, this.map.height),
		};
		this.explanation = null;
		this.setCrosshair(to);
		if (frame) this.marquee = this.aimedFrame();
		return to;
	}

	private aimedFrame(): Frame | null {
		if (!this.frameStart || !this.crosshair) return null;
		const a = this.world.toScreen(this.frameStart.x, this.frameStart.y);
		const b = this.world.toScreen(this.crosshair.x, this.crosshair.y);
		if (!a || !b) return null;
		return {
			x0: Math.min(a.x, b.x),
			y0: Math.min(a.y, b.y),
			x1: Math.max(a.x, b.x),
			y1: Math.max(a.y, b.y),
		};
	}

	/** Ends a frame that was drawn with the arrow keys. */
	endAimedFrame(choose: boolean): void {
		const frame = this.aimedFrame();
		if (!this.frameStart) return;
		this.frameStart = null;
		this.marquee = null;
		if (choose && frame) this.frame(frame, true);
	}

	private confirm(add: boolean): void {
		if (this.zoneNow.type === "preview") {
			void this.place();
			return;
		}
		if (this.zoneNow.type === "wallPart") {
			void this.setPart();
			return;
		}
		if (this.placing) {
			void this.placing.confirm();
			return;
		}
		if (this.line) {
			void this.buildLine(this.line);
			return;
		}
		const screen =
			this.crosshair && this.world.toScreen(this.crosshair.x, this.crosshair.y);
		if (!screen) return;
		if (!add) {
			this.orderOrSelect(screen.x, screen.y);
			return;
		}
		// With Shift nobody means to send a squad away.
		const pick = this.world.pick(screen.x, screen.y);
		if (pick?.type === "squad" && this.ownerOf(pick) === HUMAN) {
			this.select(screen.x, screen.y, true);
		}
	}
}

/** The order that sets a part into the piece on a tile. */
function partOrder(part: SetPart, at: { x: number; y: number }): Command {
	const kind = {
		gate: "buildGate",
		postern: "buildPostern",
		tower: "buildTower",
	} as const;
	return { kind: kind[part], a: tileOperand(at) };
}

/** Whether a tile belongs to the plot of a building. */
function isOnPlot(x: number, y: number, size: number) {
	return (tile: { x: number; y: number }) =>
		tile.x >= x && tile.y >= y && tile.x < x + size && tile.y < y + size;
}

/** Whether a tile is the one at a point. */
function isOnTile(x: number, y: number) {
	const [column, row] = [Math.floor(x), Math.floor(y)];
	return (tile: { x: number; y: number }) =>
		tile.x === column && tile.y === row;
}

function clamp(value: number, limit: number): number {
	return Math.min(limit, Math.max(0, value));
}

/** Places several squads side by side, across the direction of the march. */
function spread(
	squads: readonly SquadState[],
	x: number,
	y: number,
): { id: number; x: number; y: number }[] {
	const count = squads.length;
	const mean = (of: (squad: SquadState) => number) =>
		squads.reduce((sum, squad) => sum + of(squad), 0) / count;
	const dx = x - mean((squad) => squad.x);
	const dy = y - mean((squad) => squad.y);
	const length = Math.hypot(dx, dy) || 1;
	const side = { x: -dy / length, y: dx / length };
	// Whoever stands further to one side also stops there, so squads do not cross.
	const offset = (squad: SquadState) => squad.x * side.x + squad.y * side.y;
	return [...squads]
		.sort((a, b) => offset(a) - offset(b))
		.map(({ id }, i) => {
			const shift = (i - (count - 1) / 2) * SQUAD_SPACING;
			return { id, x: x + side.x * shift, y: y + side.y * shift };
		});
}
