import { SimClock } from "./clock";
import type {
	Engine,
	FeudAccess,
	FolkAccess,
	LandAccess,
	MarketAccess,
	ProofAccess,
	ResearchAccess,
	RightsAccess,
	SiegeAccess,
	StateAccess,
	TownPlanAccess,
	TradeAccess,
	WallAccess,
	WarAccess,
	WayAccess,
	WayFieldAccess,
} from "./engine";
import {
	COMMANDS,
	DIFFICULTIES,
	EVERY_BUILDING,
	type FromWorker,
	HUMAN,
	LAID_LINES,
	type Land,
	NAMED_REASONS,
	type Reason,
	SAVE_PROBLEMS,
	SNAPSHOT_HEADER,
	type ToWorker,
	tileOperand,
	WALL_PARTS,
} from "./protocol";

function messageOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** Runs the simulation in the worker: handles messages and the fixed step. */
export class SimHost {
	private readonly clock = new SimClock();
	private running = false;
	private hasMatch = false;
	/** Revision of the ways that the display knows. */
	private knownWays: number | undefined;
	private knownWalls: number | undefined;
	private knownSiege: number | undefined;
	/** Squad whose field somebody looks at. */
	private watched: number | null = null;
	private watchesTown = false;

	constructor(
		private readonly engine: Engine,
		private readonly send: (message: FromWorker) => void,
		private readonly state?: StateAccess &
			Partial<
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
			>,
	) {
		this.clock.speed = "paused";
	}

	receive(message: ToWorker): void {
		this.guard(() => this.handle(message));
	}

	/** Called by a timer; `now` in milliseconds. */
	wake(now: number): void {
		const steps = this.clock.advance(now);
		if (!this.running || steps === 0) return;
		this.guard(() => {
			for (let i = 0; i < steps; i++) this.engine.tick();
			this.sendSnapshot();
		});
	}

	private handle(message: ToWorker): void {
		switch (message.type) {
			case "start":
				this.engine.create(
					message.seed,
					DIFFICULTIES.indexOf(message.difficulty),
					message.land,
					message.houses,
					message.research,
				);
				this.begin(message.tempo);
				break;
			case "preview":
				this.preview(message.request, message.seed, message.land);
				break;
			case "save":
				if (!this.hasMatch) {
					this.send({ type: "notSaved", request: message.request });
					break;
				}
				// Events are not part of a save, so the display gets them first.
				this.sendSnapshot();
				this.send({
					type: "saved",
					request: message.request,
					data: this.access().save(),
				});
				break;
			case "load":
				this.takeUp(this.access().load(message.data), message.tempo);
				break;
			case "prove": {
				const id = this.state?.prove?.(message.data);
				if (id === undefined) throw new Error("no access to the proof");
				this.takeUp(id, message.tempo);
				break;
			}
			case "speed":
				this.clock.speed = message.speed;
				break;
			case "command": {
				const { kind, a = 0, b = 0, c = 0, d = 0 } = message.command;
				const id = this.engine.command(HUMAN, COMMANDS[kind], a, b, c, d);
				const isDone = NAMED_REASONS[id] === "ok";
				// Whoever reacts to the answer shall already see the new numbers.
				if (isDone) this.sendSnapshot();
				this.answer(message.request, id);
				if (!isDone) this.sendSnapshot();
				break;
			}
			case "watchWay":
				this.watched = message.squad;
				if (this.hasMatch) this.sendSnapshot();
				break;
			case "watchTown":
				this.watchesTown = message.on;
				if (this.hasMatch) this.sendSnapshot();
				break;
			case "canPlace":
				this.answer(
					message.request,
					this.engine.canPlace(
						HUMAN,
						EVERY_BUILDING.indexOf(message.building),
						message.x,
						message.y,
						message.rotation,
					),
				);
				break;
			case "planLine": {
				const { request, line, from, to } = message;
				const data = this.state?.planLine?.(
					HUMAN,
					LAID_LINES.indexOf(line),
					tileOperand(from),
					tileOperand(to),
				);
				if (!data) throw new Error("no access to the ways");
				this.send({ type: "planned", request, data });
				break;
			}
			case "planPart": {
				const { request, part, at } = message;
				const id = this.state?.planPart?.(
					HUMAN,
					WALL_PARTS.indexOf(part),
					tileOperand(at),
				);
				if (id === undefined) throw new Error("no access to the walls");
				this.answer(request, id);
				break;
			}
			case "planSiege": {
				const { kind, a = 0, b = 0, c = 0, d = 0 } = message.command;
				const id = this.state?.planSiege?.(HUMAN, COMMANDS[kind], a, b, c, d);
				if (id === undefined) throw new Error("no access to the siege");
				this.answer(message.request, id);
			}
		}
	}

	/** After loading or proving a save. */
	private takeUp(id: number, tempo?: number): void {
		const problem = SAVE_PROBLEMS[id];
		if (!problem) throw new Error(`unknown save problem ${id}`);
		if (problem === "ok") this.begin(tempo);
		else this.send({ type: "refused", problem });
	}

	private begin(tempo = 1): void {
		this.clock.tempo = tempo;
		this.running = true;
		this.hasMatch = true;
		const houses = this.state?.houses?.();
		const setup = this.state?.setup?.();
		const research = this.state?.researchDefinitions?.();
		this.send({
			type: "started",
			map: this.engine.map(),
			definitions: this.engine.definitions(),
			places: this.state?.places?.(),
			...(houses && { houses }),
			...(setup && { setup }),
			...(research && { research }),
		});
		this.knownWays = undefined;
		this.knownWalls = undefined;
		this.knownSiege = undefined;
		this.sendSnapshot();
	}

	/** An impossible land is no reason to end the running match. */
	private preview(request: number, seed: number, land: Land): void {
		try {
			const drawn = this.state?.preview?.(seed, land);
			if (!drawn) throw new Error("no access to the lands");
			this.send({ type: "previewed", request, ...drawn });
		} catch (error) {
			this.send({ type: "notPreviewed", request, message: messageOf(error) });
		}
	}

	private access(): StateAccess {
		if (!this.state) throw new Error("no access to the state");
		return this.state;
	}

	private answer(request: number, id: number): void {
		const reason: Reason | undefined = NAMED_REASONS[id];
		if (!reason) throw new Error(`unknown reason ${id}`);
		this.send({ type: "answer", request, reason });
	}

	/** Only when a stretch was added or removed: the list is long and seldom changes. */
	private changedWays(): Int32Array | undefined {
		const revision = this.state?.waysRevision?.();
		if (revision === this.knownWays) return undefined;
		this.knownWays = revision;
		return this.state?.ways?.();
	}

	private changedWalls(): Int32Array | undefined {
		const revision = this.state?.wallsRevision?.();
		if (revision === this.knownWalls) return undefined;
		this.knownWalls = revision;
		return this.state?.walls?.();
	}

	private changedSiege(): Int32Array | undefined {
		const revision = this.state?.siegeRevision?.();
		if (revision === this.knownSiege) return undefined;
		this.knownSiege = revision;
		return this.state?.siege?.();
	}

	private sendSnapshot(): void {
		const ways = this.changedWays();
		const walls = this.changedWalls();
		const siege = this.changedSiege();
		const data = this.engine.snapshot();
		if (data[SNAPSHOT_HEADER.winner] !== -1) this.running = false;
		const folk = this.state?.folk?.();
		const trade = this.state?.trade?.();
		const war = this.state?.war?.();
		const letter = this.state?.letter?.();
		const rights = this.state?.rights?.();
		const research = this.state?.research?.();
		const tradeRights = this.state?.tradeRights?.();
		const fieldCraft = this.state?.fieldCraft?.();
		const strongholds = this.state?.strongholds?.();
		const commerce = this.state?.commerce?.();
		const campaign = this.state?.campaign?.();
		const bastions = this.state?.bastions?.();
		const { watched } = this;
		const wayField =
			watched === null ? undefined : this.state?.wayField?.(watched);
		const boughtIron = this.state?.boughtIron && [
			this.state.boughtIron(0),
			this.state.boughtIron(1),
		];
		const townPlan = this.watchesTown ? this.state?.townPlan?.() : undefined;
		this.send({
			type: "snapshot",
			data,
			...(ways && { ways }),
			...(walls && { walls }),
			...(siege && { siege }),
			...(folk && { folk }),
			...(trade && { trade }),
			...(war && { war }),
			...(letter && { letter }),
			...(rights && { rights }),
			...(research && { research }),
			...(tradeRights && { tradeRights }),
			...(fieldCraft && { fieldCraft }),
			...(strongholds && { strongholds }),
			...(commerce && { commerce }),
			...(campaign && { campaign }),
			...(bastions && { bastions }),
			...(wayField && { wayField }),
			...(boughtIron && { boughtIron }),
			...(townPlan && { townPlan }),
		});
	}

	private guard(work: () => void): void {
		try {
			work();
		} catch (error) {
			this.running = false;
			this.send({
				type: "failed",
				message: messageOf(error),
			});
		}
	}
}
