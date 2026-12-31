/**
 * Laying a line with two grips: the ends, what the simulation says about them, and the next
 * piece. Rules: `docs/design/screens/CONTROLS.md`, section 3.2. The same for way, palisade
 * and wall.
 */
import { t } from "../i18n";
import {
	type GameMap,
	type Goods,
	type LineKind,
	type LinePlan,
	METERS_PER_TILE,
	type PlayerState,
	type StandingBuilding,
	type StandingKind,
	TERRAINS,
	type Tile,
	type WaySimClient,
} from "../sim/protocol";
import { gripPlace, type LineEnds } from "../world/line-ends";
import type { WorldView } from "../world/view";
import { goodsBlock } from "./rules";

type End = 0 | 1;

/** Lines that have a tile in the build bar. */
export type ShownLine = LineKind;

/** Tiles from one end of a new piece to the other: with both ends it is 20 m long. */
const FIRST_STEPS = 4;
/** Pixels around the middle of a grip in which it can be taken. */
const REACH = 22;
/** Where to look for free ground, in tiles around the middle of the picture. */
const SEARCH = 12;
const SEARCH_STEP = 3;

export interface LineWorld {
	sim: Pick<WaySimClient, "planLine">;
	world: WorldView;
	map: GameMap;
	sizeOf(kind: StandingKind): number;
	buildings(): readonly StandingBuilding[];
	player(): PlayerState | null;
	/** A price as it is really paid. */
	owed(cost: Goods): Goods;
	/** An end lies elsewhere, so the numbers on the page belong to the line before. */
	moved(): void;
}

export class LineWork {
	ends: LineEnds;
	active: End = 1;
	/** The last answer. It may lag behind the ends for a moment. */
	plan: LinePlan | null = null;
	/** The ends that answer belongs to. */
	private planned: LineEnds | null = null;
	/** The answer on its way. */
	private answer: Promise<void> = Promise.resolve();
	/** Pieces built since the tile was chosen. */
	pieces = 0;
	private hovered: End | null = null;
	private held = false;
	private request = 0;
	private isClosed = false;
	/** From the end to the pointer that carries it, in tiles. */
	private grip = { x: 0, y: 0 };

	constructor(
		readonly line: ShownLine,
		private readonly around: LineWorld,
		near: Tile,
		/** The ends are steered with keys. */
		private byKeys: boolean,
	) {
		this.ends = this.pieceAt(near);
		this.show();
		this.answer = this.findPlace(near);
	}

	close(): void {
		this.isClosed = true;
		this.around.world.setLine?.(null);
	}

	/** Length of the course in metres. */
	get meters(): number {
		return (this.plan?.tiles.length ?? FIRST_STEPS + 1) * METERS_PER_TILE;
	}

	/** Whether length, price and verdict belong to the ends as they lie. */
	get isCurrent(): boolean {
		return this.planned === this.ends;
	}

	/** Waits until they do. */
	async settle(): Promise<void> {
		while (!this.isCurrent && !this.isClosed) await this.answer;
	}

	get activeEnd(): Tile {
		return this.ends[this.active];
	}

	get isHeld(): boolean {
		return this.held;
	}

	get isOnGrip(): boolean {
		return this.held || this.hovered !== null;
	}

	/** Why the line cannot be built, or `null`. */
	get block(): string | null {
		const { plan } = this;
		if (!plan) return t("line.checking");
		switch (plan.reason) {
			case "ok":
				return null;
			case "blocked":
				return this.obstacle(plan);
			case "notOnWater":
				return t(`line.${this.line}.water`);
			case "notEnoughGoods": {
				const player = this.around.player();
				const missing =
					player && goodsBlock(player.goods, this.around.owed(plan.cost));
				return missing ?? t("reason.notEnoughGoods");
			}
			case "nothingToBuild":
				return t(`line.${this.line}.there`);
			default:
				return t(`reason.${plan.reason}`);
		}
	}

	/** The line can be built, but nobody could get out any more. */
	get isWarned(): boolean {
		return this.plan?.reason === "ok" && this.plan.locksIn === true;
	}

	/** What is good about a line that can be built, or what to mind. */
	get praise(): string {
		if (this.isWarned) return t("wall.locksIn");
		const there = this.plan?.tiles.filter(({ spot }) => spot !== "new").length;
		return there
			? t(`line.${this.line}.partly`, { meters: there * METERS_PER_TILE })
			: t(`line.${this.line}.free`);
	}

	private obstacle({ tiles }: LinePlan): string {
		const { map, buildings, sizeOf } = this.around;
		const blocked = tiles.filter(({ spot }) => spot === "blocked");
		const isBuiltOn = ({ x, y }: Tile) =>
			buildings().some((building) => {
				const size = sizeOf(building.kind);
				const [dx, dy] = [x - building.x, y - building.y];
				return dx >= 0 && dy >= 0 && dx < size && dy < size;
			});
		if (blocked.some(isBuiltOn)) return t(`line.${this.line}.building`);
		const kinds = blocked.map(
			({ x, y }) => TERRAINS[map.terrain[y * map.width + x] as number],
		);
		if (kinds.includes("stone")) return t("site.rock");
		return t(kinds.includes("iron") ? "line.ore" : "reason.blocked");
	}

	// ---------- The ends ----------

	private inside({ x, y }: Tile): Tile {
		const { width, height } = this.around.map;
		const clamp = (value: number, limit: number) =>
			Math.min(limit - 1, Math.max(0, Math.round(value)));
		return { x: clamp(x, width), y: clamp(y, height) };
	}

	/** A new piece around a tile, from left to right in the picture. */
	private pieceAt({ x, y }: Tile): LineEnds {
		const { angle } = this.around.world.camera();
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
		const isAlongX = Math.abs(cos) >= Math.abs(sin);
		const [dx, dy] = isAlongX ? [Math.sign(cos), 0] : [0, Math.sign(sin)];
		const half = FIRST_STEPS / 2;
		return [
			this.inside({ x: x - dx * half, y: y - dy * half }),
			this.inside({ x: x + dx * half, y: y + dy * half }),
		];
	}

	/** Moves the first piece to free ground: the picture often shows the castle in the middle. */
	private async findPlace(near: Tile): Promise<void> {
		this.request += 1;
		const { request } = this;
		const spots: Tile[] = [];
		for (let y = -SEARCH; y <= SEARCH; y += SEARCH_STEP) {
			for (let x = -SEARCH; x <= SEARCH; x += SEARCH_STEP) spots.push({ x, y });
		}
		// Rather before the castle than behind it, where walls and towers hide the ground.
		const { angle } = this.around.world.camera();
		const [towardsX, towardsY] = [-Math.sin(angle), Math.cos(angle)];
		const effort = ({ x, y }: Tile) =>
			Math.hypot(x, y) - (x * towardsX + y * towardsY) / 2;
		spots.sort((a, b) => effort(a) - effort(b));
		const found = await Promise.all(
			spots.map(async ({ x, y }) => {
				const ends = this.pieceAt({ x: near.x + x, y: near.y + y });
				const plan = await this.around.sim.planLine(this.line, ...ends);
				return { ends, plan };
			}),
		);
		if (request !== this.request || this.isClosed) return;
		const best =
			found.find(({ plan }) => {
				const isPayable = ["ok", "notEnoughGoods"].includes(plan.reason);
				return (
					isPayable &&
					plan.tiles.length > FIRST_STEPS &&
					plan.tiles.every(({ spot }) => spot === "new") &&
					plan.tiles.every((tile) => this.isSeen(tile))
				);
			}) ?? found[0];
		if (best) {
			this.ends = best.ends;
			this.planned = best.ends;
			this.plan = best.plan;
		}
		this.show();
	}

	/** Whether no building hides a tile from the viewer. */
	private isSeen({ x, y }: Tile): boolean {
		const { world } = this.around;
		const at = world.toScreen(x + 0.5, y + 0.5);
		return !at || world.pick(at.x, at.y)?.type !== "building";
	}

	/** Puts the active end on a tile. */
	setEnd(to: Tile): void {
		const tile = this.inside(to);
		const { x, y } = this.activeEnd;
		if (tile.x === x && tile.y === y) return;
		this.ends = this.active === 0 ? [tile, this.ends[1]] : [this.ends[0], tile];
		this.show();
		this.answer = this.ask();
		this.around.moved();
	}

	/** By whole tiles. */
	step(x: number, y: number): void {
		this.setEnd({ x: this.activeEnd.x + x, y: this.activeEnd.y + y });
	}

	switchEnd(): void {
		this.active = this.active === 0 ? 1 : 0;
		this.show();
	}

	/** Asks again, for example because there is more wood by now. */
	refresh(): void {
		// Until the first answer the search for a place goes on.
		if (this.plan) this.answer = this.ask();
	}

	private async ask(): Promise<void> {
		this.request += 1;
		const { request, ends } = this;
		const plan = await this.around.sim.planLine(this.line, ...ends);
		if (request !== this.request || this.isClosed) return;
		this.planned = ends;
		this.plan = plan;
		this.show();
	}

	/** After an order: the next piece goes on from the active end in the same direction. */
	goOn(): void {
		const last = this.activeEnd;
		const first = this.ends[this.active === 0 ? 1 : 0];
		const [dx, dy] = [last.x - first.x, last.y - first.y];
		const steps = Math.max(Math.abs(dx), Math.abs(dy));
		const [ux, uy] = steps === 0 ? [1, 0] : [dx / steps, dy / steps];
		const at = (count: number) =>
			this.inside({ x: last.x + ux * count, y: last.y + uy * count });
		this.ends = [at(1), at(1 + FIRST_STEPS)];
		this.active = 1;
		this.pieces += 1;
		this.show();
		this.answer = this.ask();
		this.around.moved();
	}

	// ---------- Grips ----------

	/** Points of both grips in tiles: at the outer edge of the last tiles. */
	private gripAt(end: End): { x: number; y: number } | null {
		const { x, y } = gripPlace(this.ends, end);
		return this.around.world.toScreen(x, y);
	}

	/** The grip at a point of the screen; the active one wins where both are. */
	private under(x: number, y: number): End | null {
		const other: End = this.active === 0 ? 1 : 0;
		for (const end of [this.active, other]) {
			const at = this.gripAt(end);
			if (at && Math.hypot(at.x - x, at.y - y) <= REACH) return end;
		}
		return null;
	}

	/** A click: on a grip it becomes active, elsewhere the active end goes there. */
	click(x: number, y: number): void {
		const grip = this.under(x, y);
		if (grip !== null) {
			this.active = grip;
			this.show();
			return;
		}
		const ground = this.around.world.groundAt(x, y);
		if (ground) {
			this.setEnd({ x: Math.floor(ground.x), y: Math.floor(ground.y) });
		}
	}

	hover(x: number, y: number): void {
		const grip = this.under(x, y);
		if (grip === this.hovered) return;
		this.hovered = grip;
		this.show();
	}

	/** Whether a drag from this point takes a grip along; then `carry` moves it. */
	grab(x: number, y: number): boolean {
		const grip = this.under(x, y);
		const ground = this.around.world.groundAt(x, y);
		if (grip === null || !ground) return false;
		this.active = grip;
		this.held = true;
		const end = this.activeEnd;
		this.grip = { x: ground.x - end.x, y: ground.y - end.y };
		this.show();
		return true;
	}

	carry(x: number, y: number): void {
		const ground = this.around.world.groundAt(x, y);
		if (!this.held || !ground) return;
		this.setEnd({ x: ground.x - this.grip.x, y: ground.y - this.grip.y });
	}

	letGo(): void {
		if (!this.held) return;
		this.held = false;
		this.show();
	}

	/** The red ring is for those who steer with keys. */
	useKeys(byKeys: boolean): void {
		if (byKeys === this.byKeys) return;
		this.byKeys = byKeys;
		if (byKeys) this.hovered = null;
		this.show();
	}

	private lookOf(end: End): "rest" | "hover" | "held" | "focus" {
		if (end === this.active && this.held) return "held";
		if (end === this.active && this.byKeys) return "focus";
		return this.hovered === end && !this.held ? "hover" : "rest";
	}

	private show(): void {
		const [from, to] = this.ends;
		const look = (end: End) => ({
			isActive: end === this.active,
			look: this.lookOf(end),
		});
		this.around.world.setLine?.({
			tiles: this.plan?.tiles ?? [],
			isAllowed: this.plan?.reason === "ok",
			kind: this.line,
			isWarned: this.isWarned,
			ends: [
				{ ...from, ...look(0) },
				{ ...to, ...look(1) },
			],
		});
	}
}
