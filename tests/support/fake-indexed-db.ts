/**
 * The few parts of IndexedDB that `src/saves/store.ts` uses, in memory. Answers come later, as
 * in a browser, and what is kept is a copy.
 */

type Listener = (() => void) | null;

class Request {
	result: unknown;
	error: Error | null = null;
	onsuccess: Listener = null;
	onerror: Listener = null;
	onupgradeneeded: Listener = null;
	onblocked: Listener = null;
}

const later = (work: () => void) => setTimeout(work, 0);

export class FakeIndexedDb {
	readonly stores = new Map<string, Map<string, unknown>>();
	/** Names and versions that were asked for. */
	opened: [string, number][] = [];
	closed = 0;
	/** Set to let opening fail, as in some private windows. */
	refuses = false;
	/** Another tab holds an older version open. */
	blocks = false;
	/** Set to let writing fail at its end, as on a full disk. */
	isFull = false;
	connection: { onversionchange: Listener; onclose: Listener } | null = null;

	/** What the code gets as `indexedDB`. */
	get factory(): IDBFactory {
		return this as unknown as IDBFactory;
	}

	open(name: string, version: number): Request {
		this.opened.push([name, version]);
		const request = new Request();
		later(() => {
			if (this.blocks) {
				request.onblocked?.();
				return;
			}
			if (this.refuses) {
				request.error = new Error("not allowed");
				request.onerror?.();
				return;
			}
			request.result = this.connect();
			if (this.stores.size === 0) request.onupgradeneeded?.();
			request.onsuccess?.();
		});
		return request;
	}

	private connect() {
		const { stores } = this;
		const connection = {
			onversionchange: null as Listener,
			onclose: null as Listener,
			createObjectStore: (name: string, { keyPath }: { keyPath: string }) => {
				if (keyPath !== "id") throw new Error("another key");
				stores.set(name, new Map());
			},
			transaction: (name: string) => this.transact(stores.get(name)),
			close: () => {
				this.closed += 1;
			},
		};
		this.connection = connection;
		return connection;
	}

	private transact(store: Map<string, unknown> | undefined) {
		if (!store) throw new Error("no such store");
		const transaction = {
			error: null as Error | null,
			oncomplete: null as Listener,
			onabort: null as Listener,
			onerror: null as Listener,
			objectStore: () => ({
				put: (value: { id: string }) => {
					const copy = structuredClone(value);
					return answer(() => {
						if (!this.isFull) store.set(value.id, copy);
					});
				},
				delete: (id: string) => answer(() => store.delete(id)),
				get: (id: string) => answer(() => structuredClone(store.get(id))),
				getAll: () => answer(() => structuredClone([...store.values()])),
			}),
		};
		let writes = false;
		const answer = (work: () => unknown) => {
			const request = new Request();
			writes = true;
			later(() => {
				request.result = work();
				request.onsuccess?.();
				later(() => {
					if (writes && this.isFull) {
						transaction.error = new Error("quota");
						transaction.onabort?.();
					} else transaction.oncomplete?.();
				});
			});
			return request;
		};
		return transaction;
	}
}
