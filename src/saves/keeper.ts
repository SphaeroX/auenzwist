/** Saves a running match: every minute, on request, while leaving and when the page goes. */
import { t } from "../i18n";
import {
	type MatchSetup,
	type SavingSimClient,
	TICKS_PER_SECOND,
} from "../sim/protocol";
import type { Dialog, Match, Saving } from "../ui/match";
import { fileName } from "./file";
import { AUTO_ID, isSameSave, type SavedMatch, type SaveStore } from "./store";

const AUTO_TICKS = 60 * TICKS_PER_SECOND;

export interface KeeperOptions {
	sim: Pick<SavingSimClient, "save">;
	match: Match;
	store: SaveStore;
	setup: MatchSetup;
	/** The match was taken up from the save that the game makes by itself. */
	ownsAuto: boolean;
	/** That save. */
	resumed?: SavedMatch;
	/** Ends the match without an evaluation. */
	leave(): void;
	download(name: string, words: Int32Array): void;
	/** Milliseconds since 1970. */
	clock?(): number;
}

export class SaveKeeper implements Saving {
	/** The window in which the player saved, and how it went. */
	private last: { dialog: Dialog | null; isKept: boolean } | null = null;
	/** The automatic save belongs to this match and not to another one. */
	private ownsAuto: boolean;
	/** What this match put there last, or came from. Another page may replace it. */
	private auto: SavedMatch | null;
	/** Counts the states of the match; an order changes a halted one, too. */
	private state = 0;
	/** The state that the automatic save holds. */
	private autoState = 0;
	/** At hand for a page that goes, because then nobody can be asked any more. */
	private spare: { save: SavedMatch; state: number } | null = null;
	private hasWarned = false;
	private isHidden = false;
	/** Failed while nobody was looking. */
	private owesWarning = false;
	private isOver = false;
	private isLeaving = false;
	private isSaving = false;
	/** Step of the last automatic save, at first that of the beginning. */
	private autoTick: number | null = null;
	/** One change of the automatic save after the other. */
	private work: Promise<void> = Promise.resolve();
	private ownSaves = 0;
	private readonly clock: () => number;

	constructor(private readonly options: KeeperOptions) {
		this.ownsAuto = options.ownsAuto;
		this.auto = options.resumed ?? null;
		this.clock = options.clock ?? Date.now;
		options.match.onStep = () => {
			this.state += 1;
			this.follow();
		};
		this.follow();
	}

	get isSaved(): boolean {
		return this.lastHere?.isKept === true;
	}

	get hasFailed(): boolean {
		return this.lastHere?.isKept === false;
	}

	/** The page is hidden and may never come back. */
	hide(): void {
		this.isHidden = true;
		if (this.ownsAuto && this.state !== this.autoState) this.keepAuto();
	}

	/** The player is back. */
	show(): void {
		this.isHidden = false;
		if (this.owesWarning) this.warn();
	}

	/** To be called every now and then: fetches the words that `go` needs. */
	async prepare(): Promise<void> {
		const known = Math.max(this.autoState, this.spare?.state ?? 0);
		if (!this.ownsAuto || this.isOver || this.state === known) return;
		try {
			this.spare = await this.pack(AUTO_ID, "auto");
		} catch {
			// The next save by itself tells it.
		}
	}

	/** The page goes. Whatever has to wait for an answer now is lost. */
	go(): void {
		const { spare } = this;
		if (!spare || this.isOver || spare.state <= this.autoState) return;
		this.auto = spare.save;
		this.autoState = spare.state;
		this.options.store.put(spare.save).catch(() => {
			// Nobody is there any more to be told.
		});
	}

	async save(): Promise<void> {
		if (this.isSaving) return;
		this.isSaving = true;
		const { dialog } = this.options.match;
		this.ownSaves += 1;
		const id = `own-${this.clock()}-${this.ownSaves}-${Math.random().toString(36).slice(2)}`;
		const isKept = await this.pack(id, "own")
			.then(({ save }) => this.options.store.put(save))
			.then(
				() => true,
				() => false,
			);
		this.last = { dialog, isKept };
		this.isSaving = false;
	}

	async leave(): Promise<void> {
		if (this.isLeaving) return;
		this.isLeaving = true;
		const { match, leave } = this.options;
		const { dialog } = match;
		const isKept = await this.chain(() => this.putAuto()).then(
			() => true,
			() => false,
		);
		this.isLeaving = false;
		// The player went back meanwhile.
		if (match.dialog !== dialog) return;
		if (isKept) leave();
		else match.setDialog({ type: "leave", isUnsaved: true });
	}

	/** Leaves without saving. An older automatic save stays. */
	quit(): void {
		this.options.leave();
	}

	async toFile(): Promise<void> {
		const { sim, match, setup, download } = this.options;
		try {
			const words = await sim.save();
			download(fileName(setup.houses.own, match.snapshot?.tick ?? 0), words);
		} catch (error) {
			// Only a broken simulation gives no words, and that has a page of its own.
			console.warn(error);
		}
	}

	private get lastHere() {
		return this.last?.dialog === this.options.match.dialog ? this.last : null;
	}

	private get tick(): number {
		return this.options.match.snapshot?.tick ?? 0;
	}

	private follow(): void {
		const { match, store } = this.options;
		if (!match.snapshot || this.isOver) return;
		if (match.outcome) {
			this.isOver = true;
			this.chain(async () => {
				const { auto } = this;
				if (!this.ownsAuto) return;
				// Without knowing it, whatever lies there counts as its own.
				if (auto) await store.remove(AUTO_ID, (one) => isSameSave(one, auto));
				else await store.remove(AUTO_ID);
			}).catch(() => {
				// Then it stays in the list, where it can be deleted.
			});
			return;
		}
		this.autoTick ??= this.tick;
		if (this.tick - this.autoTick >= AUTO_TICKS) this.keepAuto();
	}

	private keepAuto(): void {
		this.autoTick = this.tick;
		this.autoState = this.state;
		this.chain(() => this.putAuto()).catch(() => {
			// Tried again as soon as the page is hidden.
			this.autoState = -1;
			if (this.hasWarned) return;
			this.hasWarned = true;
			if (this.isHidden) this.owesWarning = true;
			else this.warn();
		});
	}

	private warn(): void {
		this.owesWarning = false;
		this.options.match.warn(t("saves.noStore"));
	}

	private async putAuto(): Promise<void> {
		const { save, state } = await this.pack(AUTO_ID, "auto");
		// A match that is decided cannot be continued.
		if (this.isOver) return;
		await this.options.store.put(save);
		this.auto = save;
		this.autoState = state;
		this.ownsAuto = true;
	}

	private async pack(
		id: string,
		kind: SavedMatch["kind"],
	): Promise<{ save: SavedMatch; state: number }> {
		const { sim, match, setup } = this.options;
		const data = await sim.save();
		// The simulation sends its state along, so both are of the same step.
		const save = {
			...setup,
			id,
			kind,
			at: this.clock(),
			tick: this.tick,
			data,
			view: match.view,
		};
		return { save, state: this.state };
	}

	private chain(work: () => Promise<void>): Promise<void> {
		const result = this.work.then(work);
		this.work = result.catch(() => undefined);
		return result;
	}
}
