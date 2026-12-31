/** Saving a running match: by itself, from the menu, and while leaving. */
import { describe, expect, it, vi } from "vitest";
import { SaveKeeper } from "../../src/saves/keeper";
import { createSaveStore } from "../../src/saves/store";
import type { MatchSetup, Snapshot } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { FakeIndexedDb } from "../support/fake-indexed-db";
import { FakeSim, FakeWorld } from "../support/fakes";
import { saved } from "../support/saved-match";
import { createMap, definitions, snapshot, squad } from "../support/state";

const SETUP: MatchSetup = {
	seed: 77,
	difficulty: "hard",
	land: { size: 256, seats: 2 },
	houses: { own: "garbenau", foe: "quendelstein" },
};
const NO_STORE =
	"Dein Browser speichert hier nichts. Sichere die Partie als Datei.";

class SavingSim extends FakeSim {
	saves = 0;
	/** Called while the words are on their way. */
	meanwhile: (() => void) | null = null;
	breaks = false;
	async save() {
		this.saves += 1;
		await Promise.resolve();
		this.meanwhile?.();
		if (this.breaks) throw new Error("no match");
		return Int32Array.of(this.saves, 5);
	}
}

function begun(ownsAuto = false) {
	const base = new FakeIndexedDb();
	const store = createSaveStore(() => base.factory);
	const sim = new SavingSim();
	const match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide: false,
		houses: SETUP.houses,
		now: () => 0,
	});
	const leave = vi.fn();
	const download = vi.fn();
	const keeper = new SaveKeeper({
		sim,
		match,
		store,
		setup: SETUP,
		ownsAuto,
		leave,
		download,
		clock: () => 123_456,
	});
	match.saving = keeper;
	const send = (part: Partial<Snapshot>) => sim.send(snapshot(part));
	/** Until everything on its way has arrived. */
	const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
	const list = async () => {
		await settle();
		return store.list();
	};
	return { base, store, sim, match, keeper, leave, download, send, list };
}

describe("saving by itself", () => {
	it("happens every minute of the match under the same name", async () => {
		const { sim, send, list } = begun();
		send({ tick: 0 });
		send({ tick: 599 });
		expect(await list()).toEqual([]);
		send({ tick: 600, squads: [squad({ id: 4 })] });
		expect(await list()).toEqual([
			{
				...SETUP,
				id: "auto",
				kind: "auto",
				at: 123_456,
				tick: 600,
				data: Int32Array.of(1, 5),
				view: expect.objectContaining({ groups: [[], [], []] }),
			},
		]);
		send({ tick: 1199 });
		await list();
		expect(sim.saves).toBe(1);
		send({ tick: 1201 });
		expect((await list()).map(({ tick }) => tick)).toEqual([1201]);
	});

	it("counts from the loaded step, so another match is kept for a minute", async () => {
		const { store, keeper, send, list } = begun();
		await store.put(saved({ id: "auto", kind: "auto", seed: 1 }));
		send({ tick: 5000 });
		send({ tick: 5590 });
		keeper.hide();
		expect((await list())[0]?.seed).toBe(1);
		send({ tick: 5600 });
		expect((await list())[0]?.seed).toBe(77);
	});

	it("happens when the page is hidden, once the match has its own save", async () => {
		const { sim, keeper, send, list } = begun(true);
		send({ tick: 5000 });
		send({ tick: 5010 });
		keeper.hide();
		expect((await list())[0]?.tick).toBe(5010);
		keeper.hide();
		await list();
		expect(sim.saves).toBe(1);
	});

	it("tells once that nothing can be kept, and the match goes on", async () => {
		const { base, match, send, list } = begun();
		base.refuses = true;
		const warn = vi.spyOn(match.news, "warn");
		send({ tick: 0 });
		send({ tick: 600 });
		await expect(list()).rejects.toThrow();
		expect(match.news.current(0)?.text).toBe(NO_STORE);
		send({ tick: 1200 });
		await expect(list()).rejects.toThrow();
		expect(warn).toHaveBeenCalledTimes(1);
		expect(match.isHalted).toBe(false);
	});
});

describe("the end of a match", () => {
	it("takes its own save away and no other", async () => {
		const { store, send, list } = begun();
		await store.put(saved({ id: "mine" }));
		send({ tick: 0 });
		send({ tick: 600 });
		expect(await list()).toHaveLength(2);
		send({ tick: 700, winner: 0 });
		send({ tick: 700, winner: 0 });
		expect((await list()).map(({ id }) => id)).toEqual(["mine"]);
	});

	it("leaves the save of another match alone", async () => {
		const { store, keeper, send, list } = begun();
		await store.put(saved({ id: "auto", kind: "auto", seed: 1 }));
		send({ tick: 0 });
		send({ tick: 300, winner: 1 });
		keeper.hide();
		expect(await list()).toHaveLength(1);
	});

	it("is not saved when it comes while the words are on their way", async () => {
		const { sim, send, list } = begun();
		send({ tick: 0 });
		sim.meanwhile = () => send({ tick: 601, winner: 0 });
		send({ tick: 600 });
		expect(await list()).toEqual([]);
	});
});

describe("saving from the menu", () => {
	it("keeps every save and tells so in the open menu only", async () => {
		const { match, keeper, send, list } = begun();
		send({ tick: 50 });
		match.act("openMenu");
		expect(keeper.isSaved).toBe(false);
		await keeper.save();
		expect(keeper.isSaved).toBe(true);
		await keeper.save();
		const saves = await list();
		expect(saves).toHaveLength(2);
		expect(new Set(saves.map(({ id }) => id)).size).toBe(2);
		expect(saves[0]).toMatchObject({ kind: "own", tick: 50, seed: 77 });
		match.act("cancel");
		match.act("openMenu");
		expect(keeper.isSaved).toBe(false);
	});

	it("tells when it fails, until it works again", async () => {
		const { base, match, keeper, send } = begun();
		send({ tick: 50 });
		match.act("openMenu");
		base.isFull = true;
		await keeper.save();
		expect([keeper.hasFailed, keeper.isSaved]).toEqual([true, false]);
		base.isFull = false;
		await keeper.save();
		expect([keeper.hasFailed, keeper.isSaved]).toEqual([false, true]);
	});

	it("gives the match as a file", async () => {
		const { keeper, download, send } = begun();
		send({ tick: 22_900 });
		await keeper.toFile();
		expect(download).toHaveBeenCalledExactlyOnceWith(
			"auenzwist-garbenau-38-10.auenzwist",
			Int32Array.of(1, 5),
		);
	});
});

describe("leaving", () => {
	it("saves in place of any other match, then leaves", async () => {
		const { store, match, keeper, leave, send, list } = begun();
		await store.put(saved({ id: "auto", kind: "auto", seed: 1 }));
		send({ tick: 10 });
		match.setDialog({ type: "leave" });
		await keeper.leave();
		expect(leave).toHaveBeenCalledOnce();
		expect(await list()).toMatchObject([{ seed: 77, tick: 10, kind: "auto" }]);
	});

	it("asks again when it cannot be saved", async () => {
		const { base, match, keeper, leave, send } = begun();
		base.refuses = true;
		send({ tick: 10 });
		match.setDialog({ type: "leave" });
		await keeper.leave();
		expect(leave).not.toHaveBeenCalled();
		expect(match.dialog).toEqual({ type: "leave", isUnsaved: true });
		keeper.quit();
		expect(leave).toHaveBeenCalledOnce();
	});

	it("asks again when the simulation gives no words", async () => {
		const { sim, match, keeper, leave, send } = begun();
		sim.breaks = true;
		send({ tick: 10 });
		match.setDialog({ type: "leave" });
		await keeper.leave();
		expect(leave).not.toHaveBeenCalled();
		expect(match.dialog).toEqual({ type: "leave", isUnsaved: true });
	});

	it("stays when the player goes back meanwhile, and leaves only once", async () => {
		const { match, keeper, leave, send } = begun();
		send({ tick: 10 });
		match.setDialog({ type: "leave" });
		const first = keeper.leave();
		const second = keeper.leave();
		await Promise.all([first, second]);
		expect(leave).toHaveBeenCalledOnce();

		const other = begun();
		other.send({ tick: 10 });
		other.match.setDialog({ type: "leave" });
		const leaving = other.keeper.leave();
		other.match.act("cancel");
		await leaving;
		expect(other.leave).not.toHaveBeenCalled();
		expect(other.match.dialog).toEqual({ type: "menu" });
	});
});
