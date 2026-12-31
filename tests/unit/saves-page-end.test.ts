/** What is saved when the page goes, whose save it is, and what is told of a failure. */
import { describe, expect, it, vi } from "vitest";
import { SaveKeeper } from "../../src/saves/keeper";
import { createSaveStore, type SavedMatch } from "../../src/saves/store";
import type { MatchSetup, Snapshot } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { FakeIndexedDb } from "../support/fake-indexed-db";
import { FakeSim, FakeWorld } from "../support/fakes";
import { saved } from "../support/saved-match";
import { createMap, definitions, snapshot } from "../support/state";

const SETUP: MatchSetup = {
	seed: 77,
	difficulty: "hard",
	land: { size: 256, seats: 2 },
	houses: { own: "garbenau", foe: "quendelstein" },
};

class SavingSim extends FakeSim {
	saves = 0;
	/** The page goes: the worker is gone and answers nothing any more. */
	isGone = false;
	async save() {
		this.saves += 1;
		if (this.isGone) await new Promise(() => {});
		return Int32Array.of(this.saves, 5);
	}
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

function begun(base = new FakeIndexedDb(), resumed?: SavedMatch) {
	const store = createSaveStore(() => base.factory);
	const sim = new SavingSim();
	let time = 0;
	const match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide: false,
		houses: SETUP.houses,
		now: () => time,
	});
	const keeper = new SaveKeeper({
		sim,
		match,
		store,
		setup: SETUP,
		ownsAuto: resumed !== undefined,
		...(resumed && { resumed }),
		leave() {},
		download() {},
		clock: () => 123_456,
	});
	const send = (part: Partial<Snapshot>) => sim.send(snapshot(part));
	const list = async () => {
		await settle();
		return store.list();
	};
	const wait = (ms: number) => {
		time += ms;
	};
	return { base, store, sim, match, keeper, send, list, wait, now: () => time };
}

describe("a page that goes", () => {
	it("keeps the words at hand, because the simulation answers no more", async () => {
		const { sim, keeper, send, list } = begun();
		send({ tick: 0 });
		send({ tick: 600 });
		await settle();
		send({ tick: 790 });
		await keeper.prepare();
		send({ tick: 800 });
		sim.isGone = true;
		keeper.go();
		keeper.hide();
		expect((await list()).map(({ tick, id }) => [id, tick])).toEqual([
			["auto", 790],
		]);
	});

	it("takes the words only when something has happened, also in a halted match", async () => {
		const { sim, keeper, send } = begun();
		send({ tick: 0 });
		await keeper.prepare();
		// The match has no save of its own yet, so nothing may take the place of another one.
		expect(sim.saves).toBe(0);
		send({ tick: 600 });
		await settle();
		await keeper.prepare();
		expect(sim.saves).toBe(1);
		// An order while the match is halted.
		send({ tick: 600 });
		await keeper.prepare();
		await keeper.prepare();
		expect(sim.saves).toBe(2);
	});

	it("never puts older words in place of newer ones, nor any after the end", async () => {
		const { sim, keeper, send, list } = begun();
		send({ tick: 0 });
		send({ tick: 600 });
		await settle();
		send({ tick: 700 });
		await keeper.prepare();
		send({ tick: 710 });
		keeper.hide();
		await settle();
		sim.isGone = true;
		keeper.go();
		expect((await list())[0]?.tick).toBe(710);
		send({ tick: 720, winner: 0 });
		keeper.go();
		expect(await list()).toEqual([]);
	});

	it("saves an order that was given in a halted match when it is hidden", async () => {
		const { sim, keeper, send } = begun();
		send({ tick: 0 });
		send({ tick: 600 });
		await settle();
		send({ tick: 600 });
		keeper.hide();
		await settle();
		expect(sim.saves).toBe(2);
	});
});

describe("two pages with one automatic save", () => {
	it("the end of one match leaves the save of the other", async () => {
		const base = new FakeIndexedDb();
		const [here, there] = [begun(base), begun(base)];
		here.send({ tick: 0 });
		here.send({ tick: 600 });
		await settle();
		there.send({ tick: 0 });
		there.send({ tick: 900 });
		await settle();
		here.send({ tick: 700, winner: 0 });
		expect((await there.list()).map(({ tick }) => tick)).toEqual([900]);
		there.send({ tick: 950, winner: 1 });
		expect(await there.list()).toEqual([]);
	});

	it("a match that was taken up knows the save it came from", async () => {
		const base = new FakeIndexedDb();
		const auto = saved({ id: "auto", kind: "auto", tick: 5000 });
		const { store, send, list } = begun(base, auto);
		await store.put({ ...auto, tick: 6000 });
		send({ tick: 5000 });
		send({ tick: 5001, winner: 0 });
		expect((await list()).map(({ tick }) => tick)).toEqual([6000]);
		const other = begun(base, { ...auto, tick: 6000 });
		other.send({ tick: 6000 });
		other.send({ tick: 6001, winner: 0 });
		expect(await other.list()).toEqual([]);
	});
});

describe("one after the other", () => {
	it("a save that is still on its way is gone after the end", async () => {
		const { store, send, list } = begun();
		let isPutting = false;
		const { put, remove } = store;
		store.put = async (save) => {
			isPutting = true;
			await new Promise((resolve) => setTimeout(resolve, 15));
			await put(save);
			isPutting = false;
		};
		const removed = vi.fn();
		store.remove = (...of) => {
			removed(isPutting);
			return remove(...of);
		};
		send({ tick: 0 });
		send({ tick: 600 });
		await new Promise((resolve) => setTimeout(resolve, 5));
		send({ tick: 601, winner: 0 });
		await vi.waitFor(() => expect(removed).toHaveBeenCalled());
		expect(await list()).toEqual([]);
		expect(removed).toHaveBeenCalledExactlyOnceWith(false);
	});

	it("pressing twice in the menu saves once", async () => {
		const { keeper, send, list } = begun();
		send({ tick: 50 });
		await Promise.all([keeper.save(), keeper.save()]);
		expect(await list()).toHaveLength(1);
	});
});

describe("the warning that nothing can be kept", () => {
	it("waits for the player when it fails behind his back", async () => {
		const { base, match, keeper, send, wait, now } = begun();
		send({ tick: 0 });
		send({ tick: 600 });
		await settle();
		base.isFull = true;
		send({ tick: 700 });
		keeper.hide();
		await settle();
		wait(120_000);
		keeper.show();
		expect(match.news.current(now())?.text).toMatch(/speichert hier nichts/);
		const warn = vi.spyOn(match.news, "warn");
		keeper.show();
		expect(warn).not.toHaveBeenCalled();
	});
});

describe("the connection to the browser", () => {
	it("is opened anew after the browser closed it", async () => {
		const { base, store } = begun();
		await store.list();
		base.connection?.onclose?.();
		await store.list();
		expect(base.opened).toHaveLength(2);
	});
});
