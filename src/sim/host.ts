import { SimClock } from "./clock";
import type { Engine, LandAccess, StateAccess } from "./engine";
import {
	BUILDINGS,
	COMMANDS,
	DIFFICULTIES,
	type FromWorker,
	HUMAN,
	type Land,
	REASONS,
	type Reason,
	SAVE_PROBLEMS,
	SNAPSHOT_HEADER,
	type ToWorker,
} from "./protocol";

function messageOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** Runs the simulation in the worker: handles messages and the fixed step. */
export class SimHost {
	private readonly clock = new SimClock();
	private running = false;
	private hasMatch = false;

	constructor(
		private readonly engine: Engine,
		private readonly send: (message: FromWorker) => void,
		private readonly state?: StateAccess & Partial<LandAccess>,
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
			case "load": {
				const id = this.access().load(message.data);
				const problem = SAVE_PROBLEMS[id];
				if (!problem) throw new Error(`unknown save problem ${id}`);
				if (problem === "ok") this.begin(message.tempo);
				else this.send({ type: "refused", problem });
				break;
			}
			case "speed":
				this.clock.speed = message.speed;
				break;
			case "command": {
				const { kind, a = 0, b = 0, c = 0, d = 0 } = message.command;
				this.answer(
					message.request,
					this.engine.command(HUMAN, COMMANDS[kind], a, b, c, d),
				);
				this.sendSnapshot();
				break;
			}
			case "canPlace":
				this.answer(
					message.request,
					this.engine.canPlace(
						HUMAN,
						BUILDINGS.indexOf(message.building),
						message.x,
						message.y,
						message.rotation,
					),
				);
		}
	}

	private begin(tempo = 1): void {
		this.clock.tempo = tempo;
		this.running = true;
		this.hasMatch = true;
		this.send({
			type: "started",
			map: this.engine.map(),
			definitions: this.engine.definitions(),
			places: this.state?.places?.(),
		});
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
		const reason: Reason | undefined = REASONS[id];
		if (!reason) throw new Error(`unknown reason ${id}`);
		this.send({ type: "answer", request, reason });
	}

	private sendSnapshot(): void {
		const data = this.engine.snapshot();
		if (data[SNAPSHOT_HEADER.winner] !== -1) this.running = false;
		this.send({ type: "snapshot", data });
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
