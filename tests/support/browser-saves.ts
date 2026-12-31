/** What lies in the browser under "auenzwist", seen and set from a test. */
import type { Page } from "@playwright/test";
import type { SavedMatch } from "../../src/saves/store";

export type Stored = Omit<SavedMatch, "data"> & { data: number[] };

/** The newest first; empty as long as the game has saved nothing. */
export const storedIn = (page: Page): Promise<Stored[]> =>
	page.evaluate(
		() =>
			new Promise((resolve, reject) => {
				const open = indexedDB.open("auenzwist", 1);
				// The page itself makes the database, not the test that looks.
				open.onupgradeneeded = () => open.transaction?.abort();
				open.onerror = () => resolve([]);
				open.onsuccess = () => {
					const all = open.result
						.transaction("saves")
						.objectStore("saves")
						.getAll();
					all.onerror = () => reject(all.error);
					all.onsuccess = () => {
						open.result.close();
						const list = all.result as { at: number; data: Int32Array }[];
						list.sort((a, b) => b.at - a.at);
						resolve(
							list.map((save) => ({ ...save, data: [...save.data] })) as never,
						);
					};
				};
			}),
	);

/** As if another tab had put it there: the page is not loaded anew. */
export const putInto = (page: Page, save: Stored): Promise<void> =>
	page.evaluate(
		(one) =>
			new Promise<void>((resolve, reject) => {
				const open = indexedDB.open("auenzwist", 1);
				open.onupgradeneeded = () =>
					open.result.createObjectStore("saves", { keyPath: "id" });
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const work = open.result.transaction("saves", "readwrite");
					const data = Int32Array.from(one.data);
					work.objectStore("saves").put({ ...one, data });
					work.oncomplete = () => {
						open.result.close();
						resolve();
					};
				};
			}),
		save,
	);
