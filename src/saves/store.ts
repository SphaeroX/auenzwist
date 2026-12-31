/** The saves in the browser. They stay on this computer. */
import { DIFFICULTIES, isLand, type MatchSetup } from "../sim/protocol";
import { isHouse } from "../ui/houses";
import { type MatchView, readView } from "./view";

const DATABASE = "auenzwist";
const VERSION = 1;
const STORE = "saves";
/** There is only one save that the game makes by itself. */
export const AUTO_ID = "auto";

export interface SavedMatch extends MatchSetup {
	id: string;
	/** Milliseconds since 1970. */
	at: number;
	kind: "auto" | "own";
	tick: number;
	data: Int32Array;
	view: MatchView | null;
}

/** Tells one state of a match from every other one, also under the same id. */
export const isSameSave = (a: SavedMatch, b: SavedMatch): boolean =>
	a.id === b.id && a.at === b.at && a.tick === b.tick && a.seed === b.seed;

/** Everything rejects if the browser keeps nothing. */
export interface SaveStore {
	/** The newest first. */
	list(): Promise<SavedMatch[]>;
	/** Replaces the save with the same id. */
	put(save: SavedMatch): Promise<void>;
	/** Leaves a save alone that `isMeant` turns down: another page may have put it there. */
	remove(id: string, isMeant?: (save: SavedMatch) => boolean): Promise<void>;
}

const isStep = (value: unknown): value is number =>
	Number.isSafeInteger(value) && (value as number) >= 0;

/** Another version of the game may have written it. */
function readSave(value: unknown): SavedMatch | null {
	if (typeof value !== "object" || value === null) return null;
	const save = value as SavedMatch;
	const isWhole =
		typeof save.id === "string" &&
		isStep(save.at) &&
		(save.kind === "auto" || save.kind === "own") &&
		isStep(save.tick) &&
		isStep(save.seed) &&
		DIFFICULTIES.includes(save.difficulty) &&
		isHouse(save.houses?.own) &&
		isHouse(save.houses?.foe) &&
		typeof save.land === "object" &&
		save.land !== null &&
		isLand(save.land) &&
		save.data instanceof Int32Array;
	return isWhole ? { ...save, view: readView(save.view) } : null;
}

export function createSaveStore(
	factory: () => IDBFactory | undefined = () => indexedDB,
): SaveStore {
	let connection: Promise<IDBDatabase> | null = null;
	const forget = () => {
		connection = null;
	};

	const connect = () =>
		new Promise<IDBDatabase>((resolve, reject) => {
			const base = factory();
			if (!base) throw new Error("this browser has no storage");
			const request = base.open(DATABASE, VERSION);
			request.onupgradeneeded = () => {
				request.result.createObjectStore(STORE, { keyPath: "id" });
			};
			request.onblocked = () => reject(new Error("held by another tab"));
			request.onerror = () => reject(request.error);
			request.onsuccess = () => {
				const database = request.result;
				// Else a newer version of the game in another tab would wait for ever.
				database.onversionchange = () => {
					database.close();
					forget();
				};
				database.onclose = forget;
				resolve(database);
			};
		});

	const open = () => {
		connection ??= connect().catch((error) => {
			forget();
			throw error;
		});
		return connection;
	};

	/** Resolves when it is kept for good: a full disk only shows at the end. */
	const run = async <T>(
		mode: IDBTransactionMode,
		work: (store: IDBObjectStore) => IDBRequest<T>,
		/** Nothing more is asked once the first answer is there. */
		isLast = true,
	): Promise<T> => {
		const database = await open();
		return new Promise((resolve, reject) => {
			const transaction = database.transaction(STORE, mode);
			const request = work(transaction.objectStore(STORE));
			// Else a page that goes takes the unfinished work with it.
			if (mode === "readwrite" && isLast) transaction.commit?.();
			transaction.oncomplete = () => resolve(request.result);
			transaction.onabort = () =>
				reject(transaction.error ?? new Error("not kept"));
		});
	};

	return {
		async list() {
			const all = await run<unknown[]>("readonly", (store) => store.getAll());
			return all
				.map(readSave)
				.filter((save) => save !== null)
				.sort((a, b) => b.at - a.at);
		},
		async put(save) {
			await run("readwrite", (store) => store.put(save));
		},
		async remove(id, isMeant) {
			if (!isMeant) {
				await run("readwrite", (store) => store.delete(id));
				return;
			}
			// Both in one go, so that nothing comes in between.
			const look = (store: IDBObjectStore) => {
				const request = store.get(id);
				request.onsuccess = () => {
					const save = readSave(request.result);
					if (save && isMeant(save)) store.delete(id);
				};
				return request;
			};
			await run("readwrite", look, false);
		},
	};
}
