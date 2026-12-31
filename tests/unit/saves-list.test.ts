/** The list of saves while other pages change them. */
import { describe, expect, it } from "vitest";
import { SaveList } from "../../src/saves/list";
import { createSaveStore } from "../../src/saves/store";
import { FakeIndexedDb } from "../support/fake-indexed-db";
import { saved } from "../support/saved-match";

const AUTO = saved({ id: "auto", kind: "auto" });

async function filled() {
	const base = new FakeIndexedDb();
	const store = createSaveStore(() => base.factory);
	await store.put(AUTO);
	const list = new SaveList(store);
	await list.refresh();
	return { base, store, list };
}

describe("a sign of a save that could not be loaded", () => {
	it("does not stick to the next match under the same name", async () => {
		const { store, list } = await filled();
		list.fail("auto", "otherVersion");
		expect(list.resumable).toBeNull();
		const next = { ...AUTO, at: AUTO.at + 5000, tick: 700, seed: 9 };
		await store.put(next);
		await list.refresh();
		expect(list.markOf(next)).toBeNull();
		expect(list.resumable).toEqual(next);
	});

	it("belongs to the save that was tried, not to what lies there meanwhile", async () => {
		const { store, list } = await filled();
		const next = { ...AUTO, at: AUTO.at + 5000 };
		await store.put(next);
		await list.refresh();
		list.fail("auto", "damaged", AUTO);
		expect(list.markOf(AUTO)).toBe("damaged");
		expect(list.resumable).toEqual(next);
	});
});

describe("going on with a save", () => {
	it("takes what lies there now, because another page may have gone on", async () => {
		const { store, list } = await filled();
		const longer = { ...AUTO, at: AUTO.at + 60_000, tick: 19_210 };
		await store.put(longer);
		expect(await list.latest(AUTO)).toEqual(longer);
		expect(list.saves).toEqual([longer]);
	});

	it("finds nothing when the match has ended elsewhere", async () => {
		const { store, list } = await filled();
		await store.remove("auto");
		expect(await list.latest(AUTO)).toBeNull();
		expect(list.resumable).toBeNull();
	});

	it("takes what the page knows when the browser does not answer", async () => {
		const { base, list } = await filled();
		base.refuses = true;
		base.connection?.onversionchange?.();
		expect(await list.latest(AUTO)).toEqual(AUTO);
		expect(list.saves).toEqual([AUTO]);
	});
});
