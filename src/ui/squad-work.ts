/**
 * What a squad puts up by itself, away from the build bar: button, preview and order. Keys and
 * mouse: `docs/design/screens/CONTROLS.md`, section 3.4. Camps and outworks only differ in what
 * the subclasses tell.
 */
import { t } from "../i18n";
import type {
	Command,
	GameMap,
	Goods,
	PlayerState,
	Reason,
	SquadState,
	Tile,
} from "../sim/protocol";
import type { WorldView } from "../world/view";
import { goodsBlock } from "./rules";

/** Something that looks for its place. */
export interface PlaceAim {
	/** North-west tile. */
	at: Tile;
	/** `null` while the simulation is still thinking. */
	reason: Reason | null;
}

/** What the match lends to it. */
export interface SquadAround {
	plan(command: Command): Promise<Reason>;
	send(command: Command): Promise<Reason>;
	refuse(text: string): void;
	succeed(): void;
	world: WorldView;
	map: GameMap;
	/** Whether the step is known. */
	knowsHow(): boolean;
	player(): PlayerState | null;
	/** A price as it is really paid. */
	owed(cost: Goods): Goods;
	chosen(): SquadState[];
	/** Without those that flee; tells the reason when nobody is left. */
	hearing(): SquadState[];
}

/** From the tile of the squad to the site, tried one after the other when the preview opens. */
const BESIDE: readonly Tile[] = [
	{ x: 1, y: -1 },
	{ x: -2, y: -1 },
	{ x: 0, y: 1 },
	{ x: 0, y: -3 },
	{ x: 2, y: 2 },
	{ x: -3, y: 2 },
	{ x: 2, y: -3 },
	{ x: -3, y: -3 },
];
/** Camp and outwork stand on so many tiles each way. */
const SIZE = 2;

export abstract class SquadWork {
	aim: PlaceAim | null = null;
	private request = 0;
	/** The last answer: until the next one the colour stays. */
	private isAllowed = false;

	constructor(protected readonly around: SquadAround) {}

	/** `null` in a match without it. */
	abstract get cost(): Goods | null;
	/** Whether the own one stands or is being built. */
	protected abstract get isTaken(): boolean;
	protected abstract order(squad: number, at: Tile): Command;
	protected abstract draw(at: Tile | null, isAllowed: boolean): void;

	/** Chosen squads that could build one: riders do not. */
	get able(): SquadState[] {
		if (!this.around.knowsHow() || !this.cost) return [];
		return this.around.chosen().filter(({ kind }) => kind !== "mountedKnight");
	}

	/** Why none can be built now, wherever it would be. */
	get block(): string | null {
		if (this.isTaken) return t("reason.onlyOne");
		const player = this.around.player();
		const { cost } = this;
		return player && cost
			? goodsBlock(player.goods, this.around.owed(cost))
			: null;
	}

	/** Why not here, or `null`. */
	get placeBlock(): string | null {
		const { aim } = this;
		if (!aim || aim.reason === "ok") return null;
		if (aim.reason === null) return t("siege.checking");
		return this.block ?? t(`reason.${aim.reason}`);
	}

	/** The nearest chosen squad on foot. */
	private workerFor({ x, y }: Tile): SquadState | undefined {
		const away = (squad: SquadState) =>
			Math.hypot(squad.x - x - SIZE / 2, squad.y - y - SIZE / 2);
		return this.able.reduce<SquadState | undefined>(
			(best, one) => (!best || away(one) < away(best) ? one : best),
			undefined,
		);
	}

	async open(): Promise<void> {
		if (this.block) {
			this.around.refuse(this.block);
			return;
		}
		const ids = new Set(this.around.hearing().map(({ id }) => id));
		const lead = this.able.find(({ id }) => ids.has(id));
		if (!lead) return;
		this.isAllowed = false;
		const places = BESIDE.map(({ x, y }) =>
			this.inside({ x: Math.floor(lead.x) + x, y: Math.floor(lead.y) + y }),
		);
		for (const at of places) {
			this.aim = { at, reason: null };
			// Whoever aims himself or gives up meanwhile is not led on.
			if (!(await this.ask()) || this.isAllowed) return;
		}
		const [first] = places;
		if (first) this.moveTo(first);
	}

	/** After every state: a squad may have moved or be lost. */
	refresh(isNewSecond: boolean): void {
		if (!this.aim) return;
		if (!this.workerFor(this.aim.at)) this.leave();
		else if (isNewSecond) void this.ask();
	}

	leave(): void {
		if (!this.aim) return;
		this.aim = null;
		this.request += 1;
		this.show();
	}

	back(): void {
		this.leave();
	}

	/** It looks the same from all sides. */
	next(): void {}

	private inside({ x, y }: Tile): Tile {
		const { width, height } = this.around.map;
		return {
			x: Math.min(width - SIZE, Math.max(0, x)),
			y: Math.min(height - SIZE, Math.max(0, y)),
		};
	}

	hover(x: number, y: number): void {
		const ground = this.around.world.groundAt(x, y);
		if (!ground) return;
		this.moveTo({
			x: Math.round(ground.x - SIZE / 2),
			y: Math.round(ground.y - SIZE / 2),
		});
	}

	/** Returns the middle of the new place. */
	step(x: number, y: number): Tile {
		const { at } = this.aim ?? {};
		if (!at) return { x: 0, y: 0 };
		this.moveTo({ x: at.x + x, y: at.y + y });
		const { x: left, y: top } = this.aim?.at ?? at;
		return { x: left + SIZE / 2, y: top + SIZE / 2 };
	}

	private moveTo(to: Tile): void {
		const { aim } = this;
		const at = this.inside(to);
		if (!aim || (aim.at.x === at.x && aim.at.y === at.y)) return;
		this.aim = { at, reason: null };
		void this.ask();
	}

	private commandAt(at: Tile): Command | null {
		const worker = this.workerFor(at);
		return worker ? this.order(worker.id, at) : null;
	}

	/** Whether the answer still counts. */
	private async ask(): Promise<boolean> {
		const command = this.aim && this.commandAt(this.aim.at);
		if (!command) return false;
		this.show();
		this.request += 1;
		const { request } = this;
		const reason = await this.around.plan(command);
		if (request !== this.request || !this.aim) return false;
		this.aim = { ...this.aim, reason };
		this.isAllowed = reason === "ok";
		this.show();
		return true;
	}

	private show(): void {
		this.draw(this.aim?.at ?? null, this.isAllowed);
	}

	async confirm(): Promise<void> {
		const { aim } = this;
		const command = aim && this.commandAt(aim.at);
		if (!aim || !command) return;
		if (aim.reason !== null && aim.reason !== "ok") {
			this.around.refuse(this.placeBlock ?? "");
			return;
		}
		if ((await this.around.send(command)) !== "ok") return;
		this.around.succeed();
		this.leave();
	}
}
