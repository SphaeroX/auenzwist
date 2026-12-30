/** The letter of the first feud: what it says, what can be answered, and the peace behind it. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	CEDE_COINS,
	type FeudLetter,
	type GameEvent,
	type Houses,
	type Snapshot,
} from "../../src/sim/protocol";
import { Chronicle } from "../../src/ui/chronicle";
import { Match } from "../../src/ui/match";
import { newsBar } from "../../src/ui/parts/news";
import { textOf, type VNode } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	createMap,
	definitions,
	goods,
	player,
	snapshot,
	squad,
} from "../support/state";
import { answers, FakeWaySim, WayWorld } from "../support/way-fakes";

/** Steps of a day, and of the peace: three of them. */
const DAY = 300;
const ARRIVED = 4500;
const END = ARRIVED + 3 * DAY;

const houses: Houses = { own: "quendelstein", foe: "garbenau" };
const letter = (part: Partial<FeudLetter> = {}): FeudLetter => ({
	isOpen: true,
	from: 1,
	house: "garbenau",
	arrivedTick: ARRIVED,
	endTick: END,
	answer: null,
	hasGrace: true,
	isTruce: true,
	...part,
});
const accepted = letter({ isOpen: false, answer: "accept" });
const ceded = letter({ isOpen: false, answer: "cede", endTick: END + 600 });
const late = letter({
	isOpen: false,
	endTick: null,
	hasGrace: false,
	isTruce: false,
});
const over = letter({ isOpen: false, isTruce: false });
const event = (kind: GameEvent["kind"], owner = 1): GameEvent => ({
	kind,
	owner,
	x: 80,
	y: 30,
	a: kind === "feud" ? 60 : 0,
});

let sim: FakeSim;
let world: FakeWorld;
let match: Match;
let clock: number;

const send = (tick: number, part: Partial<Snapshot> = {}) =>
	sim.send(snapshot({ tick, letter: letter(), ...part }));
const arrive = (part: Partial<Snapshot> = {}) => {
	send(ARRIVED - 1, { letter: null });
	send(ARRIVED, { events: [event("feudLetter")], ...part });
};

const all = (node: VNode | string): VNode[] =>
	typeof node === "string" ? [] : [node, ...node.children.flatMap(all)];
const bar = () => newsBar(match, world, clock);
const buttons = () => all(bar()).filter(({ tag }) => tag === "button");
const nameOf = (node: VNode) =>
	String(node.attributes["aria-label"] ?? textOf(node));
const button = (name: string) => {
	const found = buttons().find((one) => nameOf(one).startsWith(name));
	if (!found) throw new Error(`no button ${name}`);
	return found;
};
const click = (name: string) =>
	(button(name).attributes.onClick as () => void)();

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
		houses,
	});
});

describe("the letter", () => {
	it("opens when it arrives and tells who wants what until when", () => {
		arrive();
		expect(match.overlay).toBe("letter");
		const text = textOf(bar());
		expect(text).toContain("Fehdebrief vom Haus Garbenau");
		expect(text).toContain("Garbenau fordert die Weiden am Fluss");
		expect(text).toContain("In drei Tagen endet der Friede.");
		expect(text).toContain("„Wir haben gerechnet.");
	});

	it("counts the days, and on the last one the seconds", () => {
		arrive();
		for (const [tick, words] of [
			[END - 2 * DAY - 1, "In drei Tagen"],
			[END - 2 * DAY, "In zwei Tagen"],
			[END - DAY - 1, "In zwei Tagen"],
			[END - DAY, "In 0:30"],
			[END - 95, "In 0:10"],
		] as const) {
			send(tick);
			expect(textOf(bar()), String(tick)).toContain(
				`${words} endet der Friede.`,
			);
		}
	});

	it("quotes the house on the first day only: one of them speaks of three days", () => {
		arrive();
		send(END - 2 * DAY - 1);
		expect(textOf(bar())).toContain("„");
		send(END - 2 * DAY);
		expect(textOf(bar())).not.toContain("„");
	});

	it("becomes a tab with the time that is left", () => {
		arrive();
		click("Später antworten");
		expect(match.overlay).toBeNull();
		expect(sim.commands).toEqual([]);
		const tabAt = (tick: number) => {
			send(tick);
			return nameOf(button("Fehdebrief"));
		};
		expect(tabAt(ARRIVED + 1)).toContain("Fehdebrief: noch 3 Tage");
		expect(tabAt(END - 2 * DAY)).toContain("Fehdebrief: noch 2 Tage");
		expect(tabAt(END - DAY)).toContain("Fehdebrief: noch 0:30");
		click("Fehdebrief");
		expect(match.overlay).toBe("letter");
	});

	it("opens and closes with its key, and closes with Escape", () => {
		arrive();
		match.act("cancel");
		expect(match.overlay).toBeNull();
		match.act("toggleLetter");
		expect(match.overlay).toBe("letter");
		match.act("toggleLetter");
		expect(match.overlay).toBeNull();
		expect(sim.commands).toEqual([]);
	});

	it("leads from the title over the cross to both answers", () => {
		arrive();
		const [title] = all(bar()).filter(
			({ attributes }) => attributes["data-overlay-focus"],
		);
		expect(title && textOf(title)).toBe("Fehdebrief vom Haus Garbenau");
		expect(buttons().map(nameOf)).toEqual([
			"Später antworten",
			"Fehde annehmen",
			"Weiden abtreten",
		]);
	});

	it("does not open over something else that is open", () => {
		match.act("toggleMap");
		arrive();
		expect(match.overlay).toBe("map");
		expect(nameOf(button("Fehdebrief"))).toContain("noch 3 Tage");
	});

	it("does not open while a building is being placed", () => {
		send(ARRIVED - 1, { letter: null });
		match.act("openBuild");
		match.chooseBuilding("house");
		send(ARRIVED, { events: [event("feudLetter")] });
		expect(match.state).toBe("Z2");
		expect(match.overlay).toBeNull();
	});

	it("does not open behind a question", () => {
		match.dialog = { type: "surrender" };
		arrive();
		expect(match.overlay).toBeNull();
		expect(match.dialog).toEqual({ type: "surrender" });
	});

	it("does not open over an explanation that the player holds open", () => {
		send(ARRIVED - 1, { letter: null });
		match.explainBuilding("house", 0, 0);
		send(ARRIVED, { events: [event("feudLetter")] });
		expect(match.explanation?.stays).toBe(true);
		expect(match.overlay).toBeNull();
	});

	it("does not open while a way is being laid", async () => {
		const ways = new FakeWaySim();
		const laying = new Match({
			sim: ways,
			world: new WayWorld(),
			map: createMap(),
			definitions,
			guide: false,
			now: () => clock,
			houses,
		});
		ways.send(snapshot({ tick: ARRIVED - 1 }));
		laying.act("openBuild");
		laying.chooseLine("way");
		await answers();
		expect(laying.state).toBe("Z3");
		ways.send(
			snapshot({
				tick: ARRIVED,
				letter: letter(),
				events: [event("feudLetter")],
			}),
		);
		expect(laying.feud?.stage).toBe("open");
		expect(laying.overlay).toBeNull();
	});

	it("takes the focus only when the player opens it", () => {
		arrive();
		expect(match.hasLetterCome).toBe(true);
		match.act("toggleLetter");
		match.act("toggleLetter");
		expect(match.hasLetterCome).toBe(false);
	});

	it("waits as a tab in a loaded match", () => {
		send(ARRIVED + 100);
		expect(match.overlay).toBeNull();
		expect(nameOf(button("Fehdebrief"))).toContain("noch 3 Tage");
		match.act("toggleLetter");
		expect(buttons()).toHaveLength(3);
	});

	it("stays and can be answered while the match is halted", () => {
		arrive();
		match.act("togglePause");
		expect(match.overlay).toBe("letter");
		click("Fehde annehmen");
		expect(sim.commands).toEqual([{ kind: "answerFeud", a: 0 }]);
		// The simulation answers with the same step.
		send(ARRIVED, { letter: accepted });
		expect(nameOf(button("Friede"))).toContain("Friede noch 1:30");
	});

	it("is gone at the end of the match", () => {
		arrive();
		send(ARRIVED + 5, { winner: 1 });
		expect(match.overlay).toBeNull();
		expect(match.feud).toBeNull();
		match.act("toggleLetter");
		expect(match.overlay).toBeNull();
	});

	it("does not open with the end of the match", () => {
		arrive({ winner: 0 });
		expect(match.overlay).toBeNull();
	});
});

describe("the answers", () => {
	it("accept once and close the letter", () => {
		arrive();
		const accept = button("Fehde annehmen").attributes.onClick as () => void;
		accept();
		accept();
		expect(sim.commands).toEqual([{ kind: "answerFeud", a: 0 }]);
		expect(match.overlay).toBeNull();
	});

	it("tell what ceding brings and what it costs, before anybody chooses it", () => {
		arrive();
		const cede = button("Weiden abtreten");
		const hint = all(bar()).find(
			({ attributes }) => attributes.id === cede.attributes["aria-describedby"],
		);
		const text = hint ? textOf(hint) : "";
		expect(text).toContain("zwei Tage länger");
		expect(text).toContain("1 Minute");
		expect(text).toContain(`${CEDE_COINS} Münzen`);
		expect(text).toContain("bis zum Ende der Partie keine Nahrung mehr");
	});

	it("cede for coins", () => {
		arrive();
		click("Weiden abtreten");
		expect(sim.commands).toEqual([{ kind: "answerFeud", a: 1 }]);
		expect(match.overlay).toBeNull();
	});

	it("block ceding without the coins and name what is missing", () => {
		const poor = player({ goods: goods({ coins: CEDE_COINS - 12 }) });
		arrive({ players: [poor, player()] });
		const cede = button("Weiden abtreten");
		expect(cede.attributes["aria-disabled"]).toBe("true");
		expect(textOf(bar())).toContain("Es fehlen 12 Münzen");
		click("Weiden abtreten");
		expect(sim.commands).toEqual([]);
		expect(match.overlay).toBe("letter");
		const enough = player({ goods: goods({ coins: CEDE_COINS }) });
		send(ARRIVED + 1, { players: [enough, player()] });
		expect(button("Weiden abtreten").attributes["aria-disabled"]).toBeNull();
		expect(textOf(bar())).not.toContain("Es fehlen");
	});

	it("are gone once one is given; the tab counts the peace", () => {
		arrive();
		click("Weiden abtreten");
		send(END - 100, { letter: ceded });
		expect(nameOf(button("Friede"))).toContain("Friede noch 1:10");
		click("Friede");
		expect(buttons().map(nameOf)).toEqual(["Brief schließen", "Zur Burg"]);
		expect(textOf(bar())).toContain("Du hast die Weiden abgetreten.");
		expect(textOf(bar())).toContain("In 1:10 endet der Friede.");
		send(END - 90, { letter: accepted });
		expect(textOf(bar())).toContain("Du hast die Fehde angenommen.");
	});
});

describe("a letter without grace", () => {
	it("says why and offers no answer", () => {
		arrive({ letter: late });
		expect(match.overlay).toBe("letter");
		const text = textOf(bar());
		expect(text).toContain(
			"Du hast ohne Absage zu den Waffen gegriffen. Garbenau gewährt dir keine Frist.",
		);
		expect(text).not.toContain("Tagen");
		expect(buttons().map(nameOf)).toEqual(["Brief schließen", "Zur Burg"]);
		click("Brief schließen");
		expect(nameOf(button("Fehdebrief"))).toContain("Fehdebrief: keine Frist");
	});

	it("is put away when its grace would have ended", () => {
		arrive({ letter: late });
		send(END - 1, { letter: late });
		expect(match.feud?.stage).toBe("late");
		send(END, { letter: late });
		expect(match.feud).toBeNull();
		expect(match.overlay).toBeNull();
	});

	it("makes room for the first march", () => {
		arrive({ letter: late });
		send(ARRIVED + DAY, { letter: late, feudTick: ARRIVED + DAY + 600 });
		expect(match.overlay).toBeNull();
		expect(nameOf(button("Garbenau"))).toContain(
			"Garbenau rückt an: noch 1:00",
		);
	});
});

describe("peace and what follows", () => {
	it("tells of the feud only once: the announcement in peace is no news", () => {
		arrive();
		match.act("cancel");
		send(ARRIVED + DAY, { feudTick: END, events: [event("feud")] });
		expect(match.news.current(clock)).toBeNull();
		expect(nameOf(button("Fehdebrief"))).toContain("noch 2 Tage");
		send(ARRIVED + DAY + 1, {
			letter: accepted,
			feudTick: END,
			events: [event("feud")],
		});
		expect(match.news.current(clock)).toBeNull();
		expect(nameOf(button("Friede"))).toContain("Friede noch");
	});

	it("tells when the peace is over, and closes the letter", () => {
		arrive();
		send(END - 1);
		send(END, { letter: over });
		expect(match.overlay).toBeNull();
		expect(match.news.current(clock)?.text).toBe(
			"Der Friede ist vorbei. Nun gilt die Fehde mit Garbenau.",
		);
	});

	it("closes the letter instead of changing it under the hand of the player", () => {
		arrive();
		send(END - 1, { feudTick: END + 200 });
		send(END, { letter: over, feudTick: END + 200 });
		expect(match.overlay).toBeNull();
		expect(nameOf(button("Garbenau"))).toContain("rückt an: noch 0:20");
	});

	it("does not speak of peace when the match ends in it", () => {
		arrive();
		send(ARRIVED + 9, { letter: over, winner: 1 });
		expect(match.news.current(clock)).toBeNull();
	});

	it("announces later attacks as before", () => {
		send(9000, { letter: over });
		send(9001, {
			letter: over,
			feudTick: 9601,
			events: [event("feud")],
		});
		expect(match.news.current(clock)?.text).toBe("Garbenau sagt dir Fehde an.");
		expect(match.overlay).toBeNull();
		expect(nameOf(button("Garbenau"))).toContain(
			"Garbenau rückt an: noch 1:00",
		);
		match.act("toggleLetter");
		expect(buttons().map(nameOf)).toEqual(["Brief schließen", "Zur Burg"]);
		expect(textOf(bar())).toContain("In 1:00 rücken seine Trupps aus.");
	});

	it("does not call a later announcement a letter: the one letter has come", () => {
		send(9000, { letter: over });
		send(9001, { letter: over, feudTick: 9601 });
		match.act("toggleLetter");
		const text = textOf(bar());
		expect(text).toContain("Garbenau rückt an");
		expect(text).toContain("Die Fehde mit Garbenau dauert an.");
		expect(text).toContain("Sammle deine Trupps");
		expect(text).not.toMatch(/Fehdebrief|gesiegelt|sagt dir Fehde an/);
	});

	it("tells why an attack in peace is refused, beside the open letter too", async () => {
		arrive({ squads: [squad(), squad({ id: 60, owner: 1, x: 70 })] });
		sim.answer = () => "truce";
		world.under = { type: "squad", id: 50, x: 22, y: 24 };
		match.select(0, 0, false);
		world.under = { type: "squad", id: 60, x: 70, y: 24 };
		match.order(0, 0);
		await Promise.resolve();
		await Promise.resolve();
		expect(match.overlay).toBe("letter");
		expect(textOf(bar())).toContain("Bis zum Ende der Frist herrscht Friede.");
		match.news.close();
		match.news.hint("Tempo", clock);
		expect(textOf(bar())).not.toContain("Tempo");
	});

	it("puts the letter into the course of the match, once", () => {
		const chronicle = new Chronicle(undefined, "garbenau");
		chronicle.add(snapshot({ tick: 4500, events: [event("feudLetter")] }));
		chronicle.add(snapshot({ tick: 4900, events: [event("feud")] }));
		expect(chronicle.course()).toEqual([{ tick: 4500, key: "feud" }]);
	});

	it("tells when a letter came that was there before the match was loaded", () => {
		const chronicle = new Chronicle(undefined, "garbenau");
		const told = letter({ isOpen: false, isTruce: false });
		chronicle.add(snapshot({ tick: END - 150, letter: letter() }));
		const attack = event("underAttack", 0);
		chronicle.add(
			snapshot({ tick: END + 900, letter: told, events: [attack] }),
		);
		chronicle.add(
			snapshot({ tick: END + 1800, letter: told, events: [event("feud")] }),
		);
		expect(chronicle.course()).toEqual([
			{ tick: ARRIVED, key: "feud" },
			{ tick: END + 900, key: "attack" },
		]);
	});
});
