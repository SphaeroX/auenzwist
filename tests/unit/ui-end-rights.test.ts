/** The end of a match that the market rights decided, and what the evaluation tells of them. */
import { describe, expect, it } from "vitest";
import {
	DECAY_FROM_TICK,
	DECAY_STEP_TICKS,
	type GameEvent,
	type MarketRight,
	type MarketRights,
	RIGHT_TERM_TICKS,
	type Snapshot,
} from "../../src/sim/protocol";
import { BESIDE_END } from "../../src/ui/camera";
import { Match } from "../../src/ui/match";
import { endPanel } from "../../src/ui/parts/end-panel";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { castles, createMap, definitions, snapshot } from "../support/state";

const of = (owner: number | null): MarketRight => ({
	owner,
	claimant: null,
	progress: 0,
	isContested: false,
});
const rights = (
	owners: (number | null)[],
	held: [number, number] = [0, 0],
): MarketRights => ({ isOpen: true, markets: owners.map(of), held });
const MARKETS = [
	{ x: 50, y: 40 },
	{ x: 20, y: 30 },
	{ x: 60, y: 70 },
];

function begun() {
	const sim = new FakeSim();
	const world = new FakeWorld();
	const match = new Match({
		sim,
		world,
		map: { ...createMap(), markets: MARKETS },
		definitions,
		guide: false,
		now: () => 0,
		houses: { own: "binsenfurt", foe: "sturmhut" },
	});
	const send = (part: Partial<Snapshot>) => sim.send(snapshot(part));
	const panel = () => {
		if (!match.outcome) throw new Error("no outcome");
		return endPanel(match, match.outcome, { again() {}, home() {} });
	};
	return { match, world, send, panel };
}

const all = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];
const course = (node: VNode) =>
	all(node)
		.filter(({ tag }) => tag === "li")
		.map(({ children }) => textOf(children[1] ?? ""));
const rows = (node: VNode) =>
	all(node)
		.filter(({ tag }) => tag === "tr")
		.map((row) => row.children.map(textOf).join(" "));
const event = (part: Partial<GameEvent>): GameEvent => ({
	kind: "underAttack",
	owner: 0,
	x: 12,
	y: 62,
	a: 0,
	...part,
});

const WON = rights([0, 0, 0], [RIGHT_TERM_TICKS, 0]);
const LOST = rights([1, 1, 1], [0, RIGHT_TERM_TICKS]);

describe("a match decided by the market rights", () => {
	it("tells the victory and its reason, without words about a fallen castle", () => {
		const { send, panel } = begun();
		send({ tick: 900, winner: 0, rights: WON });
		const text = textOf(panel());
		expect(text).toContain("Binsenfurt hat gesiegt.");
		expect(text).toContain(
			"Du hast alle drei Marktrechte insgesamt zehn Minuten gehalten.",
		);
		expect(text).not.toContain("erobert");
		expect(text).not.toContain("„");
	});

	it("tells the defeat and its reason", () => {
		const { send, panel } = begun();
		send({ tick: 900, winner: 1, rights: LOST });
		const text = textOf(panel());
		expect(text).toContain("Sturmhut hat gesiegt.");
		expect(text).toContain(
			"Sturmhut hat alle drei Marktrechte insgesamt zehn Minuten gehalten.",
		);
		expect(text).not.toContain("gefallen.");
		expect(text).not.toContain("„");
	});

	it("is no decay, also on a step on which castles decay", () => {
		const tick = DECAY_FROM_TICK + 7 * DECAY_STEP_TICKS;
		const { match, send, panel } = begun();
		send({ tick, winner: 1, rights: LOST });
		expect(match.isDecayed).toBe(false);
		expect(textOf(panel())).not.toContain("verfallen");
		const other = begun();
		other.send({ tick, winner: 1, rights: rights([1, 1, 0], [0, 5000]) });
		expect(other.match.isDecayed).toBe(true);
	});

	it("is not claimed after giving up", () => {
		const { match, send, panel } = begun();
		match.surrender();
		send({ tick: 900, winner: 1, rights: rights([1, 1, 1], [0, 5000]) });
		expect(textOf(panel())).toContain("Du hast aufgegeben.");
	});

	it("keeps the words of the house after a storm", () => {
		const { send, panel } = begun();
		send({ tick: 900, winner: 0, rights: rights([0, 1, null]) });
		expect(textOf(panel())).toContain("Du hast die Marktburg von Sturmhut");
		expect(textOf(panel())).toContain("„");
	});
});

describe("the numbers and the course", () => {
	it("count the markets of both houses in the last row", () => {
		const { send, panel } = begun();
		send({ tick: 900, winner: 0, rights: rights([0, 1, 0]) });
		expect(rows(panel()).at(-1)).toBe("Marktrechte am Ende 2 1");
		const without = begun();
		without.send({ tick: 900, winner: 0 });
		expect(textOf(without.panel())).not.toContain("Marktrecht");
	});

	it("tell when a house got all three, once for each", () => {
		const { send, panel, match } = begun();
		send({ tick: 100, rights: rights([0, 0, null]) });
		send({ tick: 200, rights: rights([0, 0, 0]) });
		send({ tick: 210, rights: rights([0, 0, 0], [10, 0]) });
		send({ tick: 300, rights: rights([0, 1, 0], [90, 0]) });
		send({ tick: 400, rights: rights([1, 1, 1], [90, 0]) });
		send({ tick: 500, rights: rights([0, 0, 0], [90, 80]) });
		send({ tick: 900, winner: 0, rights: WON });
		expect(match.chronicle.course()).toEqual([
			{ key: "ownRights", tick: 200 },
			{ key: "foeRights", tick: 400 },
			{ key: "over", tick: 900 },
		]);
		expect(course(panel())).toEqual([
			"Du hältst alle drei Marktrechte.",
			"Sturmhut hält alle drei Marktrechte.",
			"Die Fehde ist entschieden.",
		]);
	});

	it("reach back behind a loaded save", () => {
		const { send, match } = begun();
		send({ tick: 7000, rights: rights([1, 1, 1], [0, 4000]) });
		expect(match.chronicle.course()).toEqual([
			{ key: "foeRights", tick: 3000 },
		]);
	});

	it("drop the least important lines beyond five", () => {
		const { send, panel } = begun();
		const tell = (tick: number, ...events: GameEvent[]) =>
			send({ tick, events, rights: rights([null, null, null]) });
		tell(1, event({ kind: "squadReady" }));
		tell(2, event({ kind: "feud" }));
		tell(3, event({ kind: "underAttack" }));
		tell(4, event({ kind: "hungry" }));
		send({ tick: 5, rights: rights([0, 0, 0]) });
		send({ tick: 9, winner: 0, rights: WON });
		expect(course(panel())).toEqual([
			"Sturmhut sagt dir Fehde an.",
			"Sturmhut greift zum ersten Mal an.",
			"Deinem Volk geht die Nahrung aus.",
			"Du hältst alle drei Marktrechte.",
			"Die Fehde ist entschieden.",
		]);
		const both = begun();
		both.send({ tick: 1, events: [event({ kind: "squadReady" })] });
		both.send({ tick: 2, events: [event({ kind: "feud" })] });
		both.send({ tick: 3, events: [event({})] });
		both.send({ tick: 4, events: [event({ kind: "hungry" })] });
		both.send({ tick: 5, rights: rights([0, 0, 0]) });
		both.send({ tick: 6, rights: rights([1, 1, 1], [1, 0]) });
		both.send({ tick: 7, events: [event({ kind: "decay" })] });
		both.send({ tick: 9, winner: 1, rights: LOST });
		expect(course(both.panel())).toEqual([
			"Sturmhut sagt dir Fehde an.",
			"Du hältst alle drei Marktrechte.",
			"Sturmhut hält alle drei Marktrechte.",
			"Beide Burgen beginnen zu verfallen.",
			"Die Fehde ist entschieden.",
		]);
	});
});

describe("the ride behind the end page", () => {
	/** `FakeWorld` looks east, angle 0: the place lies beside the page. */
	const beside = ({ x, y }: { x: number; y: number }) => [
		x + 0.5 - BESIDE_END,
		y + 0.5,
	];

	it("goes to the market that was won last", () => {
		const { world, send } = begun();
		send({ tick: 100, rights: rights([0, null, 0]) });
		send({ tick: 200, rights: rights([0, 0, 0]) });
		send({ tick: 900, winner: 0, rights: WON });
		send({ tick: 900, winner: 0, rights: WON });
		expect(world.looks).toEqual([beside(MARKETS[1] ?? { x: 0, y: 0 })]);
	});

	it("goes there as well if the opponent won it", () => {
		const { world, send } = begun();
		send({ tick: 100, rights: rights([1, 1, 0]) });
		send({ tick: 200, rights: rights([1, 1, 1]) });
		send({ tick: 900, winner: 1, rights: LOST });
		expect(world.looks).toEqual([beside(MARKETS[2] ?? { x: 0, y: 0 })]);
	});

	it("goes to the bridge if nobody saw which one was last", () => {
		const { world, send } = begun();
		send({ tick: 800, rights: rights([1, 1, 1], [0, 5900]) });
		send({ tick: 900, winner: 1, rights: LOST });
		expect(world.looks).toEqual([beside(MARKETS[0] ?? { x: 0, y: 0 })]);
	});

	it("still goes to a castle that fell", () => {
		const { world, send } = begun();
		const buildings = castles.filter(({ owner }) => owner === 0);
		send({ tick: 900, winner: 0, buildings, rights: rights([0, 0, 1]) });
		expect(world.looks).toHaveLength(1);
		expect(world.looks[0]?.[0]).toBeGreaterThan(70);
	});
});
