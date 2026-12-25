import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
	ACTIVITIES,
	DECAY_FROM_TICK,
	DECAY_STEP_TICKS,
	type GameEvent,
	type SquadState,
	WALLS_WEAR_FROM_TICK,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { News } from "../../src/ui/news";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { endPanel } from "../../src/ui/parts/end-panel";
import { newsBar } from "../../src/ui/parts/news";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	player,
	snapshot,
	squad,
} from "../support/state";
import { snapshotOf } from "./world-fixtures";

const event = (part: Partial<GameEvent>): GameEvent => ({
	kind: "decay",
	owner: 0,
	x: 5,
	y: 6,
	a: 0,
	...part,
});

let sim: FakeSim;
let world: FakeWorld;
let match: Match;
let clock = 0;

beforeEach(() => {
	sim = new FakeSim();
	world = new FakeWorld();
	clock = 0;
	match = new Match({
		sim,
		world,
		map: createMap(),
		definitions,
		guide: false,
		now: () => clock,
	});
});

describe("news that comes only once", () => {
	it("waits behind a refusal", () => {
		for (const once of [
			event({}),
			event({ a: 300 }),
			event({ kind: "feud" }),
		]) {
			const news = new News();
			news.refuse("Dorthin führt kein Weg.", 0);
			news.add([once], 1000);
			expect(news.current(2000)?.tone).toBe("error");
			expect(news.current(4100)?.tone).toBe("warning");
			// And stays as long as any other.
			expect(news.current(13_000)).not.toBeNull();
			expect(news.current(14_000)).toBeNull();
		}
	});

	it("comes back when something else pushed it away", () => {
		const news = new News();
		news.add([event({})], 0);
		news.refuse("Dorthin führt kein Weg.", 500);
		expect(news.current(600)?.tone).toBe("error");
		expect(news.current(4600)?.text).toContain("verfallen");
		const other = new News();
		other.add([event({})], 0);
		other.add([event({ kind: "underAttack" })], 500);
		expect(other.current(600)?.text).toBe("Sturmhut greift an.");
		expect(other.current(9600)?.text).toContain("verfallen");
	});

	it("does not come back when it was read or closed", () => {
		const news = new News();
		news.add([event({})], 0);
		news.refuse("Dorthin führt kein Weg.", 8000);
		expect(news.current(12_100)).toBeNull();
		news.add([event({})], 20_000);
		news.close();
		expect(news.current(20_001)).toBeNull();
	});

	it("is dropped when it is old", () => {
		const news = new News();
		news.refuse("Dorthin führt kein Weg.", 0);
		news.add([event({ kind: "feud" })], 10);
		expect(news.current(90_000)).toBeNull();
	});

	it("keeps other news in the order of their weight as before", () => {
		const news = new News();
		news.refuse("Dorthin führt kein Weg.", 0);
		news.add([event({ kind: "hungry" })], 10);
		expect(news.current(4100)).toBeNull();
	});

	it("includes the brittle walls", () => {
		sim.send(snapshot({ tick: WALLS_WEAR_FROM_TICK - 1 }));
		match.news.refuse("Dorthin führt kein Weg.", 0);
		sim.send(snapshot({ tick: WALLS_WEAR_FROM_TICK }));
		expect(match.news.current(4100)?.text).toContain("mürbe");
	});
});

describe("the decay of the castles", () => {
	const fallen = (winner: 0 | 1) => castles.filter((c) => c.owner === winner);
	const end = (tick: number, winner: 0 | 1) => {
		sim.send(snapshot({ tick: DECAY_FROM_TICK, events: [event({})] }));
		sim.send(snapshot({ tick, winner, buildings: fallen(winner) }));
		const { outcome } = match;
		if (!outcome) throw new Error("no outcome");
		return textOf(endPanel(match, outcome, { again() {}, home() {} }));
	};
	const step = DECAY_FROM_TICK + 7 * DECAY_STEP_TICKS;

	it("follows the numbers of the simulation", () => {
		const rust = readFileSync("crates/sim/src/data.rs", "utf8");
		const [, minutes] = /DECAY_FROM: i32 = (\d+) \* MINUTE;/.exec(rust) ?? [];
		const [, seconds] = /DECAY_TICKS: i32 = (\d+) \* SECOND;/.exec(rust) ?? [];
		expect(DECAY_FROM_TICK).toBe(Number(minutes) * 600);
		expect(DECAY_STEP_TICKS).toBe(Number(seconds) * 10);
	});

	it("is named at the end when it brought down the own castle", () => {
		const text = end(step, 1);
		expect(text).not.toContain("Sturmhut hat deine Burg genommen.");
		expect(text).toContain("Deine Marktburg ist verfallen.");
		expect(text).toContain("Beide Burgen beginnen zu verfallen.");
		expect(text).toContain("Deine Burg hatte mehr Schaden genommen");
	});

	it("is named at the end when it brought down the other castle", () => {
		const text = end(step, 0);
		expect(text).not.toContain("erobert");
		expect(text).toContain("Die Marktburg von Sturmhut ist verfallen.");
		expect(text).not.toContain("Deine Burg hatte mehr Schaden genommen");
	});

	it("is not named when the castle was stormed", () => {
		expect(end(step + 3, 1)).toContain("Sturmhut hat deine Burg genommen.");
	});

	it("is not named when the player gave up", () => {
		match.surrender();
		expect(end(step, 1)).toContain("Du hast aufgegeben.");
	});

	it("stays in view with the state of both castles", () => {
		const bar = () => textOf(newsBar(match, world, clock));
		sim.send(snapshot({ tick: DECAY_FROM_TICK - 1 }));
		expect(bar()).not.toContain("verfallen");
		const [own, other] = castles as [(typeof castles)[0], (typeof castles)[0]];
		sim.send(
			snapshot({
				tick: DECAY_FROM_TICK + 1,
				buildings: [
					{ ...own, hp: 100, maxHp: 400 },
					{ ...other, hp: 200, maxHp: 400 },
				],
			}),
		);
		expect(bar()).toContain("Die Burgen verfallen: deine 25 %, Sturmhut 50 %");
	});
});

describe("free residents in the barracks", () => {
	const barracks = building({
		id: 10,
		kind: "barracks",
		workers: 0,
		maxWorkers: 0,
	});
	const panel = (part: Parameters<typeof player>[0]) => {
		sim.send(
			snapshot({
				buildings: [...castles, barracks],
				players: [player(part), player()],
			}),
		);
		return textOf(buildingPanel(match, barracks));
	};

	it("come from houses only when the houses are full", () => {
		expect(panel({ residents: 20, housing: 20, freeWorkers: 0 })).toContain(
			"Mehr kommen durch Wohnhäuser.",
		);
	});

	it("are bound by open workplaces while houses stand empty", () => {
		const text = panel({ residents: 54, housing: 94, freeWorkers: 0 });
		expect(text).not.toContain("Wohnhäuser");
		expect(text).toContain("Freie Bewohner: 0.");
		expect(text).toContain("Arbeitsplätze");
	});
});

describe("dismissing squads that are busy", () => {
	const home = { x: 12, y: 70 };
	const ask = (state: SquadState, activity: (typeof ACTIVITIES)[number]) => {
		const { figures, figureCount } = snapshotOf(1, [
			{
				id: 1,
				x: 12,
				y: 70,
				squad: 50,
				activity: ACTIVITIES.indexOf(activity),
			},
		]);
		sim.send(snapshot({ squads: [state], figures, figureCount }));
		match.chooseSquads([50]);
		match.act("askDismiss");
	};

	it("is refused before the question", () => {
		for (const order of ["attack", "move", "retreat"] as const) {
			ask(squad({ ...home, order }), "stand");
			expect(match.dialog, order).toBeNull();
			expect(match.news.current(0)?.text).toBe(
				"Der Trupp kämpft oder ist unterwegs.",
			);
		}
	});

	it("is refused in a fight without an order", () => {
		for (const activity of ["fight", "shoot"] as const) {
			ask(squad(home), activity);
			expect(match.dialog, activity).toBeNull();
		}
		ask(squad(home), "stand");
		expect(match.dialog).toEqual({ type: "dismiss", ids: [50] });
	});
});

describe("an order with the right button", () => {
	it("looks past own squads", () => {
		const asked: unknown[] = [];
		world.pick = (x, y, passOwn) => {
			asked.push(passOwn);
			return passOwn
				? { type: "building", id: 2, x, y }
				: { type: "squad", id: 50, x, y };
		};
		sim.send(snapshot({ squads: [squad()] }));
		match.select(5, 5, false);
		match.order(5, 5);
		expect(asked).toEqual([undefined, true]);
		expect(sim.commands).toEqual([{ kind: "attackBuilding", a: 50, b: 2 }]);
	});
});

describe("small screens", () => {
	const eyeOf = () => {
		const looks: [number, number][] = [];
		class Eye extends FakeWorld {
			override lookAt(x: number, y: number) {
				looks.push([x, y]);
			}
		}
		return { looks, world: new Eye() };
	};

	it("shows the square before the gate above the orders of a selected squad", () => {
		const { looks, world } = eyeOf();
		const match = new Match({
			sim,
			world,
			map: createMap(),
			definitions,
			guide: false,
			now: () => 0,
		});
		match.act("showCastle");
		const free = looks.at(-1) as [number, number];
		sim.send(snapshot({ squads: [squad({ id: 1 })] }));
		world.under = { type: "squad", id: 1, x: 5, y: 5 };
		match.select(5, 5, false);
		match.act("showCastle");
		const covered = looks.at(-1) as [number, number];
		expect(covered[0]).toBeCloseTo(free[0]);
		expect(covered[1] - free[1]).toBeGreaterThan(2);
		expect(covered[1] - free[1]).toBeLessThan(4);
	});
});

describe("news beside the map", () => {
	it("keep to the width that the panel leaves free", () => {
		const place = () => newsBar(match, world, clock).attributes.class;
		sim.send(snapshot({ tick: 1 }));
		expect(place()).toBe("azs-dnews");
		match.act("toggleMap");
		expect(place()).toBe("azs-dnews ui-beside-map");
	});
});
