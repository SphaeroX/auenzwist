/**
 * What the player does in a siege: the open panel, the preview of gear and throws, and orders
 * to devices. Rules: `docs/design/screens/CONTROLS.md`, section 3.4.
 */
import { t } from "../i18n";
import {
	type Command,
	type GameMap,
	GEAR,
	type GearKind,
	type GearState,
	type Goods,
	HUMAN,
	METERS_PER_TILE,
	type PlayerState,
	type Reason,
	type Siege,
	type SiegeRules,
	type Snapshot,
	type SquadState,
	THROWN,
	type ThrownKind,
	TICKS_PER_SECOND,
	type Tile,
	tileOperand,
	UNITS_PER_TILE,
	type Walls,
} from "../sim/protocol";
import type { Pick, WorldView } from "../world/view";
import { goodsBlock } from "./rules";
import { isGate, menOn } from "./walls";

export type AimKind = GearKind | ThrownKind;

/** Gear or a throw that looks for its place. */
export interface SiegeAim {
	kind: AimKind;
	at: Tile;
	/** `null` while the simulation is still thinking. */
	reason: Reason | null;
}

/** What the match lends to it. */
export interface Around {
	planSiege(command: Command): Promise<Reason>;
	send(command: Command): Promise<Reason>;
	refuse(text: string): void;
	succeed(): void;
	world: WorldView;
	map: GameMap;
	rules: SiegeRules;
	snapshot(): Snapshot | null;
	walls(): Walls | null;
	player(): PlayerState | null;
	chosen(): SquadState[];
	/** Without those that flee; tells the reason when nobody is left. */
	hearing(): SquadState[];
	isOnWall(squad: number): boolean;
}

/** Tiles in which a fire beside the pointer is meant. */
const FIRE_REACH = 1;
/** Tiles from a squad on the wall to a ladder that it pushes over. */
const LADDER_REACH = 5;

export const isThrow = (kind: AimKind): kind is ThrownKind =>
	(THROWN as readonly string[]).includes(kind);
const isOnFoot = ({ kind }: SquadState) => kind !== "mountedKnight";
const tileOf = ({ x, y }: Tile): Tile => ({
	x: Math.floor(x),
	y: Math.floor(y),
});
const distance = (a: Tile, b: Tile) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = <T extends Tile>(all: readonly T[], to: Tile): T | undefined =>
	all.reduce<T | undefined>(
		(best, one) =>
			!best || distance(one, to) < distance(best, to) ? one : best,
		undefined,
	);
const middle = ({ x, y }: Tile): Tile => ({ x: x + 0.5, y: y + 0.5 });

export class SiegeWork {
	isOpen = false;
	aim: SiegeAim | null = null;
	/** Device that was clicked; a squad may serve a roof besides. */
	shown: number | null = null;
	private request = 0;
	/** The last answer: until the next one the colour stays. */
	private isAllowed = false;
	/** Hostile gear that a squad was told to strike. */
	private readonly struck = new Map<number, number>();

	constructor(
		private readonly around: Around,
		public state: Siege | null = null,
	) {}

	get rules(): SiegeRules {
		return this.around.rules;
	}

	change(state: Siege): void {
		this.state = state;
		void this.ask();
	}

	/** After every state: a squad may have moved or be lost. */
	refresh(isNewSecond: boolean): void {
		if (this.aim && !this.workerFor(this.aim)) this.stopAiming();
		if (isNewSecond) void this.ask();
	}

	/** The choice went away or changed to something else. */
	leave(): void {
		this.stopAiming();
		this.isOpen = false;
		this.shown = null;
	}

	// ---------- Who and what ----------

	device(id: number | null): GearState | undefined {
		return this.state?.gear.find((gear) => gear.id === id);
	}

	/** Squads on foot; riders serve no gear and throw nothing. */
	get able(): SquadState[] {
		return this.around.chosen().filter(isOnFoot);
	}

	/** What the one chosen squad serves. */
	get served(): GearState | undefined {
		const [squad, ...others] = this.around.chosen();
		if (!squad || others.length > 0) return undefined;
		const all = this.state?.gear.filter((gear) => gear.squad === squad.id);
		const isShown = ({ id }: GearState) => id === this.shown;
		const isWeapon = ({ kind }: GearState) => kind !== "shelter";
		return all?.find(isShown) ?? all?.find(isWeapon) ?? all?.[0];
	}

	/** The device with which a squad attacks. */
	private weaponOf(squad: number): GearState | undefined {
		return this.state?.gear.find(
			(gear) =>
				gear.squad === squad && gear.kind !== "shelter" && !gear.isStanding,
		);
	}

	costOf(kind: AimKind): Goods {
		return isThrow(kind) ? this.rules[kind].cost : this.rules.gear[kind].cost;
	}

	priceBlock(kind: AimKind): string | null {
		const player = this.around.player();
		return player && goodsBlock(player.goods, this.costOf(kind));
	}

	/** Seconds that ten men need for a device. */
	secondsOf(kind: GearKind): number {
		return Math.round(this.rules.gear[kind].work / 10 / TICKS_PER_SECOND);
	}

	/** How far a squad throws. */
	reachOf(squad: number): number {
		const { throwMeters, crownMeters } = this.rules;
		return throwMeters + (this.around.isOnWall(squad) ? crownMeters : 0);
	}

	/** The squad that would do it: for a throw the nearest one. */
	private workerFor({ kind, at }: SiegeAim): SquadState | undefined {
		const isWeapon = kind !== "shelter";
		const all = this.able.filter((squad) => isThrow(kind) || isSapper(squad));
		const free = isThrow(kind)
			? all
			: all.filter(
					({ id }) =>
						!this.state?.gear.some(
							(gear) =>
								gear.squad === id && (gear.kind !== "shelter") === isWeapon,
						),
				);
		return nearest(free.length > 0 ? free : all, middle(at));
	}

	/** Whether the squad that throws stands on its wall. */
	get isThrownFromWall(): boolean {
		const thrower = this.aim && this.workerFor(this.aim);
		return !!thrower && this.around.isOnWall(thrower.id);
	}

	// ---------- Panel and preview ----------

	toggle(): void {
		if (this.isOpen) {
			this.isOpen = false;
			return;
		}
		if (this.able.length > 0) this.isOpen = true;
	}

	/** Escape: closes the topmost thing of the siege, if there is one. */
	back(): boolean {
		if (this.aim) this.stopAiming();
		else if (this.isOpen) this.isOpen = false;
		else return false;
		return true;
	}

	choose(kind: AimKind): void {
		const block = this.priceBlock(kind);
		if (block) {
			this.around.refuse(block);
			return;
		}
		if (this.around.hearing().filter(isOnFoot).length === 0) return;
		const aim: SiegeAim = { kind, at: this.placeFor(kind), reason: null };
		if (!this.workerFor(aim)) return;
		this.isAllowed = false;
		this.aim = aim;
		void this.ask();
	}

	/** Throws begin at the nearest foe, gear beside its builders. */
	private placeFor(kind: AimKind): Tile {
		const [lead] = isThrow(kind) ? this.able : this.able.filter(isSapper);
		const from = lead ?? this.around.world.camera();
		if (!isThrow(kind)) return tileOf(from);
		const reach = this.reachOf(lead?.id ?? -1) / METERS_PER_TILE;
		const foes: Tile[] = [
			...(this.state?.gear ?? []).filter(({ owner }) => owner !== HUMAN),
			...(this.around.snapshot()?.squads ?? []).filter(
				({ owner }) => owner !== HUMAN,
			),
		];
		const foe = nearest(foes, from);
		if (foe && distance(foe, from) <= reach) return tileOf(foe);
		if (!foe) return tileOf(from);
		// Towards the nearest one, as far as it goes: from there the keys go on.
		const share = (reach - 1) / distance(foe, from);
		return tileOf({
			x: from.x + (foe.x - from.x) * share,
			y: from.y + (foe.y - from.y) * share,
		});
	}

	/** The next device or the other throw, at the same place. */
	next(): void {
		const { aim } = this;
		if (!aim) return;
		const kinds: readonly AimKind[] = isThrow(aim.kind) ? THROWN : GEAR;
		const kind = kinds[(kinds.indexOf(aim.kind) + 1) % kinds.length];
		if (!kind) return;
		this.aim = { ...aim, kind, reason: null };
		void this.ask();
	}

	/** A thing under the pointer is meant itself, not the ground behind it. */
	hover(x: number, y: number): void {
		if (!this.aim) return;
		const { world } = this.around;
		const pick = world.pick(x, y);
		const wall =
			pick?.type === "wall" &&
			this.around.walls()?.pieces.find(({ id }) => id === pick.id);
		const gear = pick?.type === "gear" && this.device(pick.id);
		const at = wall || gear || world.groundAt(x, y);
		if (at) this.moveTo(tileOf(at));
	}

	step(x: number, y: number): Tile {
		const { aim } = this;
		if (!aim) return { x: 0, y: 0 };
		this.moveTo({ x: aim.at.x + x, y: aim.at.y + y });
		return middle(this.aim?.at ?? aim.at);
	}

	private moveTo({ x, y }: Tile): void {
		const { aim } = this;
		const { width, height } = this.around.map;
		const at = {
			x: Math.min(width - 1, Math.max(0, x)),
			y: Math.min(height - 1, Math.max(0, y)),
		};
		if (!aim || (aim.at.x === at.x && aim.at.y === at.y)) return;
		this.aim = { ...aim, at, reason: null };
		void this.ask();
	}

	private commandOf(aim: SiegeAim): Command | null {
		const worker = this.workerFor(aim);
		if (!worker) return null;
		const { kind, at } = aim;
		const [a, c] = [worker.id, tileOperand(at)];
		return isThrow(kind)
			? { kind: "throw", a, b: THROWN.indexOf(kind), c }
			: { kind: "buildGear", a, b: GEAR.indexOf(kind), c, d: 0 };
	}

	private async ask(): Promise<void> {
		const { aim } = this;
		const command = aim && this.commandOf(aim);
		if (!aim || !command) return;
		this.show();
		this.request += 1;
		const { request } = this;
		const reason = await this.around.planSiege(command);
		if (request !== this.request || !this.aim) return;
		this.aim = { ...this.aim, reason };
		this.isAllowed = reason === "ok";
		this.show();
	}

	private show(): void {
		const { aim } = this;
		const { world } = this.around;
		const worker = aim && this.workerFor(aim);
		if (!aim || !worker) {
			world.setSiegePreview?.(null);
			return;
		}
		const { kind, at } = aim;
		const isThrown = isThrow(kind);
		world.setSiegePreview?.({
			...at,
			kind,
			isAllowed: this.isAllowed,
			...(isThrown && {
				from: { x: worker.x, y: worker.y },
				reachTiles: this.reachOf(worker.id) / METERS_PER_TILE,
			}),
		});
	}

	private stopAiming(): void {
		if (!this.aim) return;
		this.aim = null;
		this.request += 1;
		this.show();
	}

	/** What of the own wall the aimed pitch would set on fire. It burns a tile and the four beside. */
	get kindles(): "gate" | "palisade" | null {
		const { aim } = this;
		if (aim?.kind !== "pitch") return null;
		const burnt = (this.around.walls()?.pieces ?? []).filter(
			({ owner, part, isUp, x, y }) =>
				owner === HUMAN &&
				isUp &&
				(part === "palisade" || isGate(part)) &&
				Math.abs(x - aim.at.x) + Math.abs(y - aim.at.y) <= 1,
		);
		if (burnt.length === 0) return null;
		return burnt.some(({ part }) => isGate(part)) ? "gate" : "palisade";
	}

	/** Why it cannot be done at the preview, or `null`. */
	get block(): string | null {
		const { aim } = this;
		if (!aim) return null;
		if (aim.reason === null) return t("siege.checking");
		if (aim.reason === "ok") return null;
		const missing =
			aim.reason === "notEnoughGoods" && this.priceBlock(aim.kind);
		return missing || t(`reason.${aim.reason}`);
	}

	async confirm(): Promise<void> {
		const { aim } = this;
		const command = aim && this.commandOf(aim);
		if (!aim || !command) return;
		if (aim.reason !== null && aim.reason !== "ok") {
			this.around.refuse(this.block ?? "");
			return;
		}
		const reason = await this.around.send(command);
		if (reason !== "ok") return;
		this.around.succeed();
		if (this.aim?.kind !== aim.kind) return;
		this.stopAiming();
		// A site tells more than the tiles; a second jar may follow the first.
		if (!isThrow(aim.kind)) {
			this.isOpen = false;
			this.shown = null;
		}
	}

	// ---------- Orders ----------

	/** Gives the orders that concern gear and fire. Returns the squads that are left over. */
	order(pick: Pick, squads: SquadState[]): SquadState[] {
		const fire = this.fireAt(pick);
		if (fire) return this.douseWith(squads, fire);
		if (pick.type === "ground" || pick.type === "building") return squads;
		if (pick.type === "gear") return this.orderToGear(pick.id, squads);
		const { world } = this.around;
		const isHostile =
			pick.type === "wall"
				? this.around.walls()?.pieces.find(({ id }) => id === pick.id)
						?.owner !== HUMAN
				: this.around.snapshot()?.squads.find(({ id }) => id === pick.id)
						?.owner !== HUMAN;
		if (!isHostile) return squads;
		const rest = squads.filter((squad) => {
			const weapon = this.weaponOf(squad.id);
			const isMeant =
				weapon && (pick.type === "wall" || weapon.kind === "sling");
			if (!isMeant) return true;
			void this.around.send({ kind: "useGear", a: weapon.id, b: pick.id });
			return false;
		});
		if (rest.length < squads.length) world.showOrder(pick.x, pick.y, "attack");
		return rest;
	}

	private orderToGear(id: number, squads: SquadState[]): SquadState[] {
		const gear = this.device(id);
		if (!gear) return squads;
		const { world, send } = this.around;
		if (gear.owner !== HUMAN) {
			world.showOrder(gear.x, gear.y, "attack");
			for (const { id: a } of squads) {
				const weapon = this.weaponOf(a);
				if (weapon?.kind === "sling") {
					void send({ kind: "useGear", a: weapon.id, b: gear.id });
				} else {
					this.struck.set(a, gear.id);
					void send({ kind: "attackGear", a, b: gear.id });
				}
			}
			return [];
		}
		if (gear.isStanding) {
			const top = this.around
				.walls()
				?.pieces.find((piece) => piece.id === gear.goal);
			if (!top) return squads;
			world.showOrder(gear.x, gear.y, "move");
			for (const { id: a } of squads) {
				const b = (top.x + 0.5) * UNITS_PER_TILE;
				void send({ kind: "move", a, b, c: (top.y + 0.5) * UNITS_PER_TILE });
			}
			return [];
		}
		const taker =
			squads.find((squad) => gear.squad === squad.id) ??
			nearest(squads.filter(isOnFoot), gear) ??
			squads[0];
		if (!taker) return squads;
		world.showOrder(gear.x, gear.y, "move");
		void send({ kind: "takeGear", a: taker.id, b: gear.id });
		return squads.filter((squad) => squad !== taker);
	}

	/** The nearest squad runs for the buckets. */
	private douseWith(squads: SquadState[], at: Tile): SquadState[] {
		const man = nearest(squads.filter(isOnFoot), at) ?? squads[0];
		if (!man) return squads;
		this.around.world.showOrder(at.x + 0.5, at.y + 0.5, "move");
		const b = tileOperand(at);
		void this.around.send({ kind: "douse", a: man.id, b });
		return squads.filter((squad) => squad !== man);
	}

	/** The burning tile that a click means, own things and the ground alike. */
	private fireAt(pick: Pick): Tile | null {
		const { state } = this;
		if (!state) return null;
		if (pick.type === "gear") {
			const gear = this.device(pick.id);
			return gear && gear.owner === HUMAN && gear.burnTicks > 0
				? tileOf(gear)
				: null;
		}
		if (pick.type === "wall") {
			const piece = this.around
				.walls()
				?.pieces.find(({ id }) => id === pick.id);
			const burns = piece?.owner === HUMAN && state.burningPieces.has(piece.id);
			return burns ? tileOf(piece) : null;
		}
		if (pick.type === "squad") return null;
		const at = tileOf(pick);
		const isHere = ({ x, y, ticksLeft }: Siege["fires"][number]) => {
			const fire = tileOf({ x, y });
			const far = Math.abs(fire.x - at.x) + Math.abs(fire.y - at.y);
			return ticksLeft > 0 && far <= FIRE_REACH;
		};
		return state.fires.some(isHere) ? at : null;
	}

	/** Whether the keyboard means an order here, though the thing is an own one. */
	isGoal(pick: Pick): boolean {
		if (this.fireAt(pick)) return true;
		const gear = pick.type === "gear" && this.device(pick.id);
		return !!gear && (gear.squad === null || gear.isStanding);
	}

	/**
	 * Everything of the own side that burns; without that, fires on the ground. The own pitch
	 * burns the foe: whoever wants it out clicks on it.
	 */
	private get blazes(): Tile[] {
		const { state } = this;
		if (!state) return [];
		const pieces = this.around.walls()?.pieces ?? [];
		const own: Tile[] = [
			...state.gear.filter(
				({ owner, burnTicks }) => owner === HUMAN && burnTicks > 0,
			),
			...pieces.filter(
				({ id, owner }) => owner === HUMAN && state.burningPieces.has(id),
			),
		];
		if (own.length > 0) return own;
		return state.fires.filter(
			({ ticksLeft, owner }) => ticksLeft > 0 && owner !== HUMAN,
		);
	}

	get burns(): boolean {
		return this.blazes.length > 0;
	}

	douse(): void {
		const squads = this.around.hearing().filter(isOnFoot);
		const [lead] = squads;
		const fire = lead && nearest(this.blazes, lead);
		if (fire) this.douseWith(squads, tileOf(fire));
		else if (lead) this.around.refuse(t("reason.nothingBurns"));
	}

	douseGear(gear: GearState): void {
		this.douseWith(this.around.hearing(), tileOf(gear));
	}

	leaveGear(gear: GearState): void {
		if (gear.squad === null) return;
		void this.around.send({ kind: "takeGear", a: gear.squad, b: 0 });
	}

	// ---------- Defence ----------

	/** Chosen squads on the own wall, which could drop stones. */
	get droppers(): SquadState[] {
		return this.able.filter(({ id }) => this.around.isOnWall(id));
	}

	get dropsStones(): boolean {
		const { droppers, state } = this;
		return (
			droppers.length > 0 &&
			droppers.every(({ id }) => state?.stoneSquads.has(id))
		);
	}

	toggleStones(): void {
		const b = this.dropsStones ? 0 : 1;
		const heard = this.around.hearing().map(({ id }) => id);
		for (const { id: a } of this.droppers) {
			if (heard.includes(a))
				void this.around.send({ kind: "dropStones", a, b });
		}
	}

	/** The ladder that chosen men on a wall push over, and how many of them do. */
	get pushed(): { ladder: GearState; men: number } | null {
		const { droppers } = this;
		const [walls, snapshot] = [this.around.walls(), this.around.snapshot()];
		if (!walls || !snapshot || droppers.length === 0) return null;
		const ladders = (this.state?.gear ?? []).filter(
			(gear) =>
				gear.owner !== HUMAN &&
				gear.isStanding &&
				droppers.some((squad) => distance(squad, gear) <= LADDER_REACH),
		);
		const [lead] = droppers;
		const ladder = lead && nearest(ladders, lead);
		if (!ladder) return null;
		const piece = walls.pieces.find(({ id }) => id === ladder.goal);
		return { ladder, men: piece ? menOn(walls, piece, snapshot).count : 0 };
	}

	/** The fire that a chosen squad puts out. */
	get doused(): Siege["dousing"][number] | undefined {
		const ids = this.able.map(({ id }) => id);
		return this.state?.dousing.find(({ squad }) => ids.includes(squad));
	}

	/** The hostile device that a chosen squad strikes. */
	get target(): GearState | undefined {
		for (const { id, order } of this.around.chosen()) {
			const gear = this.device(this.struck.get(id) ?? null);
			if (gear && order === "attack") return gear;
			// Between order and next state the squad may still be told otherwise.
			if (!gear) this.struck.delete(id);
		}
		return undefined;
	}
}

const isSapper = ({ kind }: SquadState) => kind === "sapper";
