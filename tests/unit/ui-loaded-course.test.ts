/** What is told after a match was loaded: nothing that nobody can know any more. */
import { describe, expect, it } from "vitest";
import { readView } from "../../src/saves/view";
import type { GameEvent, MarketRights, Snapshot } from "../../src/sim/protocol";
import { RIGHT_TERM_TICKS } from "../../src/sim/protocol";
import { BESIDE_END } from "../../src/ui/camera";
import { Chronicle } from "../../src/ui/chronicle";
import { Match } from "../../src/ui/match";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	createMap,
	definitions,
	player,
	snapshot,
	squad,
} from "../support/state";

const event = (kind: GameEvent["kind"]): GameEvent => ({
	kind,
	owner: 0,
	x: 12,
	y: 62,
	a: 0,
});
const rights = (
	owners: (number | null)[],
	held: [number, number] = [0, 0],
): MarketRights => ({
	isOpen: true,
	markets: owners.map((owner) => ({
		owner,
		claimant: null,
		progress: 0,
		isContested: false,
	})),
	held,
});
const ofFile = () => new Chronicle(() => "town", "sturmhut", null);

describe("the course of a match out of a file", () => {
	it("calls nothing the first that is only the first since loading", () => {
		const chronicle = ofFile();
		chronicle.add(snapshot({ tick: 18_010 }));
		for (const kind of [
			"squadReady",
			"underAttack",
			"hungry",
			"feud",
		] as const) {
			chronicle.add(snapshot({ tick: 18_100, events: [event(kind)] }));
		}
		chronicle.add(snapshot({ tick: 19_000, events: [event("decay")] }));
		chronicle.add(snapshot({ tick: 20_000, winner: 0 }));
		expect(chronicle.course()).toEqual([
			{ key: "decay", tick: 19_000 },
			{ key: "over", tick: 20_000 },
		]);
	});

	it("tells no beginning of the rights that lies before the file", () => {
		const chronicle = ofFile();
		// Held for a while, then lost for a while: nobody knows when it began.
		chronicle.add(
			snapshot({ tick: 18_010, rights: rights([0, 1, 0], [900, 0]) }),
		);
		chronicle.add(
			snapshot({ tick: 18_100, rights: rights([0, 0, 0], [901, 0]) }),
		);
		expect(chronicle.course()).toEqual([]);
		// What begins now is known.
		chronicle.add(
			snapshot({ tick: 19_003, rights: rights([1, 1, 1], [901, 3]) }),
		);
		expect(chronicle.course()).toEqual([{ key: "foeRights", tick: 19_000 }]);
	});

	it("keeps what it was told before it was saved again in the browser", () => {
		const first = ofFile();
		first.add(snapshot({ tick: 100, rights: rights([1, 1, 1], [0, 0]) }));
		const again = new Chronicle(() => "town", "sturmhut", first.view);
		again.add(snapshot({ tick: 200, rights: rights([1, 1, 1], [0, 100]) }));
		expect(again.course()).toEqual([{ key: "foeRights", tick: 100 }]);
	});
});

describe("the last market", () => {
	const MARKETS = [
		{ x: 50, y: 40 },
		{ x: 20, y: 30 },
		{ x: 60, y: 70 },
	];
	function begun(view?: Match["view"]) {
		const sim = new FakeSim();
		const world = new FakeWorld();
		const match = new Match({
			sim,
			world,
			map: { ...createMap(), markets: MARKETS },
			definitions,
			guide: false,
			now: () => 0,
			...(view && { view }),
		});
		return {
			match,
			world,
			send: (part: Partial<Snapshot>) => sim.send(snapshot(part)),
		};
	}

	it("is saved along, so the camera rides there after loading as well", () => {
		const first = begun();
		first.send({ tick: 100, rights: rights([0, 0, null]) });
		first.send({ tick: 200, rights: rights([0, 0, 0]) });
		const view = readView(structuredClone(first.match.view));
		if (!view) throw new Error("no view");
		const { world, send } = begun(view);
		send({ tick: 200, rights: rights([0, 0, 0]) });
		send({
			tick: 900,
			winner: 0,
			rights: rights([0, 0, 0], [RIGHT_TERM_TICKS, 0]),
		});
		const { angle } = world.camera();
		expect(world.looks.at(-1)).toEqual([
			60.5 - Math.cos(angle) * BESIDE_END,
			70.5 - Math.sin(angle) * BESIDE_END,
		]);
	});

	it("may be missing in an older save and is dropped when it makes no sense", () => {
		const view = begun().match.view;
		const { lastMarket: _, ...older } = view;
		expect(readView(older)).toEqual(older);
		for (const lastMarket of [-1, 3, "1", 0.5]) {
			expect(readView({ ...older, lastMarket })).toEqual(older);
		}
	});
});

describe("the last words of the introduction", () => {
	it("wait until a warning is read", () => {
		let time = 0;
		const sim = new FakeSim();
		const match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions,
			guide: true,
			now: () => time,
			view: {
				groups: [[], [], []],
				chronicle: new Chronicle().view,
				guide: ["woodcutter", "food", "house", "barracks", "squad"],
			},
		});
		match.warn("Der Friede ist vorbei.");
		const [, castle] = createMap().castles;
		const { x = 0, y = 0 } = castle ?? {};
		sim.send(
			snapshot({ tick: 5000, players: [player()], squads: [squad({ x, y })] }),
		);
		expect(match.guide).toBeNull();
		expect(match.news.current(time)?.text).toBe("Der Friede ist vorbei.");
		time = 10_000;
		expect(match.news.current(time)?.text).toMatch(
			/^Die ersten Schritte sind getan\./,
		);
	});
});
