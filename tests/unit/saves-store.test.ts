/** The saves in the browser. */
import { beforeEach, describe, expect, it } from "vitest";
import { createSaveStore, type SaveStore } from "../../src/saves/store";
import { FakeIndexedDb } from "../support/fake-indexed-db";
import { saved } from "../support/saved-match";

let base: FakeIndexedDb;
let store: SaveStore;
beforeEach(() => {
	base = new FakeIndexedDb();
	store = createSaveStore(() => base.factory);
});

const ids = async () => (await store.list()).map(({ id }) => id);

describe("the saves in the browser", () => {
	it("lie in a store of their own name, because other pages share the address", async () => {
		await expect(store.list()).resolves.toEqual([]);
		expect(base.opened).toEqual([["auenzwist", 1]]);
		expect([...base.stores.keys()]).toEqual(["saves"]);
	});

	it("are kept whole, the newest first", async () => {
		const old = saved({ id: "a", at: 1000 });
		const young = saved({
			id: "b",
			at: 2000,
			data: Int32Array.of(7, 8),
			view: {
				groups: [[3], [], []],
				guide: ["woodcutter"],
				chronicle: {
					points: [["feud", 900]],
					lowestMood: 41,
					residentsLeft: 2,
					buildingsLost: 0,
					attackedWithoutSquads: true,
					isPartial: false,
				},
			},
		});
		await store.put(old);
		await store.put(young);
		await expect(store.list()).resolves.toEqual([young, old]);
	});

	it("are replaced under the same id and deleted one by one", async () => {
		await store.put(saved({ id: "auto", tick: 600 }));
		await store.put(saved({ id: "own" }));
		await store.put(saved({ id: "auto", tick: 1200 }));
		const list = await store.list();
		expect(list).toHaveLength(2);
		expect(list.find(({ id }) => id === "auto")?.tick).toBe(1200);
		await store.remove("auto");
		expect(await ids()).toEqual(["own"]);
		await expect(store.remove("nobody")).resolves.toBeUndefined();
	});

	it("open the browser's store only once", async () => {
		await store.put(saved());
		await store.list();
		expect(base.opened).toHaveLength(1);
	});

	it("reject when the browser keeps nothing, and try again the next time", async () => {
		base.refuses = true;
		await expect(store.put(saved())).rejects.toThrow("not allowed");
		await expect(store.list()).rejects.toThrow("not allowed");
		base.refuses = false;
		await expect(store.put(saved())).resolves.toBeUndefined();

		const none = createSaveStore(() => {
			throw new Error("forbidden");
		});
		await expect(none.list()).rejects.toThrow("forbidden");
		const missing = createSaveStore(() => undefined);
		await expect(missing.put(saved())).rejects.toThrow();
	});

	it("reject when another tab blocks them", async () => {
		base.blocks = true;
		await expect(store.list()).rejects.toThrow();
	});

	it("reject when the disk is full, which only shows at the end", async () => {
		await store.put(saved({ id: "a" }));
		base.isFull = true;
		await expect(store.put(saved({ id: "b" }))).rejects.toThrow("quota");
		base.isFull = false;
		expect(await ids()).toEqual(["a"]);
	});

	it("give way to a newer version in another tab", async () => {
		await store.list();
		base.connection?.onversionchange?.();
		expect(base.closed).toBe(1);
		await store.list();
		expect(base.opened).toHaveLength(2);
	});

	it("leave out what is no save", async () => {
		await store.put(saved({ id: "good" }));
		const saves = base.stores.get("saves");
		const foreign: Record<string, unknown>[] = [
			{ id: "nothing" },
			{ ...saved(), id: "words", data: [1, 2, 3] },
			{ ...saved(), id: "house", houses: { own: "nobody", foe: "sturmhut" } },
			{ ...saved(), id: "houses", houses: null },
			{ ...saved(), id: "level", difficulty: "cruel" },
			{ ...saved(), id: "land", land: { size: 96, seats: 2 } },
			{ ...saved(), id: "noLand", land: undefined },
			{ ...saved(), id: "kind", kind: "other" },
			{ ...saved(), id: "tick", tick: -1 },
			{ ...saved(), id: "at", at: "today" },
			{ ...saved(), id: "seed", seed: 0.5 },
		];
		for (const one of foreign) saves?.set(String(one.id), one);
		saves?.set("null", null);
		expect(await ids()).toEqual(["good"]);
	});

	it("forget a view that makes no sense, but keep the match", async () => {
		await store.put(saved());
		const kept = base.stores.get("saves");
		kept?.set("own-1", { ...saved(), view: { groups: "all" } });
		const [one] = await store.list();
		expect(one?.view).toBeNull();
	});
});
