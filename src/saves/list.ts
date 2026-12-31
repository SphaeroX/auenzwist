/** The saves as the start page shows them, and what is open there. */
import type { Trouble } from "./load";
import { AUTO_ID, isSameSave, type SavedMatch, type SaveStore } from "./store";

export class SaveList {
	/** The newest first. */
	saves: readonly SavedMatch[] = [];
	isOpen = false;
	/** The save that the player is asked about before it is deleted. */
	asked: SavedMatch | null = null;
	/** Told in the open window. */
	trouble: Trouble | "notDeleted" | null = null;
	onChange: (() => void) | null = null;
	/** What went wrong with a save, until the page is loaded anew. */
	private marks: { save: SavedMatch; trouble: Trouble }[] = [];

	constructor(private readonly store: SaveStore) {}

	/** The match to go on with. */
	get resumable(): SavedMatch | null {
		const auto = this.saves.find(({ id }) => id === AUTO_ID);
		return auto && !this.markOf(auto) ? auto : null;
	}

	markOf(save: SavedMatch): Trouble | null {
		const mark = this.marks.find((one) => isSameSave(one.save, save));
		return mark?.trouble ?? null;
	}

	/** A browser that keeps nothing has no saves. */
	async refresh(): Promise<void> {
		this.saves = await this.store.list().catch(() => []);
		this.onChange?.();
	}

	/**
	 * The save as it lies there now: another page may have gone on with the match. `null` if it
	 * is gone.
	 */
	async latest(save: SavedMatch): Promise<SavedMatch | null> {
		try {
			this.saves = await this.store.list();
		} catch {
			return save;
		}
		return this.saves.find(({ id }) => id === save.id) ?? null;
	}

	open(): void {
		this.isOpen = true;
		this.onChange?.();
	}

	close(): void {
		this.isOpen = false;
		this.asked = null;
		this.trouble = null;
		this.onChange?.();
	}

	/** `null` stands for a file. */
	fail(
		id: string | null,
		trouble: Trouble,
		save = this.saves.find((one) => one.id === id),
	): void {
		if (save) this.marks = [...this.marks, { save, trouble }];
		this.trouble = trouble;
		this.open();
	}

	/** Tells again why a marked save cannot be loaded. */
	explain(save: SavedMatch): void {
		this.trouble = this.markOf(save);
		this.onChange?.();
	}

	ask(save: SavedMatch | null): void {
		this.asked = save;
		this.trouble = null;
		this.onChange?.();
	}

	async remove(): Promise<void> {
		const { asked } = this;
		if (!asked) return;
		try {
			await this.store.remove(asked.id);
			this.asked = null;
			await this.refresh();
		} catch {
			this.asked = null;
			this.trouble = "notDeleted";
			this.onChange?.();
		}
	}
}
