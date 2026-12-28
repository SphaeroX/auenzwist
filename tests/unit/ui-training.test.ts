/** Six kinds of troops in the barracks. Boards: `DeskTraining`, `DeskTrainingLocked`. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	ALL_TROOPS,
	type BuildingState,
	type PlayerState,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { buildingPanel } from "../../src/ui/parts/building-panel";
import { needBlock, STRONG_AGAINST } from "../../src/ui/troops";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { buttonIn, every, isBlocked, press } from "../support/match-pages";
import {
	building,
	castles,
	createMap,
	goods,
	player,
	snapshot,
} from "../support/state";
import { warDefinitions } from "../support/war-state";

const barracks = building({
	id: 10,
	kind: "barracks",
	workers: 0,
	maxWorkers: 0,
});
const smithy = building({ id: 11, kind: "smithy" });
const field = building({ id: 12, kind: "grainField" });
const RICH = {
	goods: goods({ wood: 240, stone: 118, iron: 80, food: 164, coins: 512 }),
	freeWorkers: 14,
};

let sim: FakeSim;
let match: Match;

function show(
	more: BuildingState[] = [smithy, field],
	part: Partial<PlayerState> = {},
	house: Partial<BuildingState> = {},
) {
	const chosen = { ...barracks, ...house };
	sim.send(
		snapshot({
			buildings: [...castles, chosen, ...more],
			players: [player({ ...RICH, ...part }), player()],
		}),
	);
	return buildingPanel(match, chosen);
}

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: warDefinitions,
		guide: false,
		now: () => 0,
	});
	show();
	match.useKeys(false);
	// As after a click on the barracks.
	const world = (match as unknown as { world: FakeWorld }).world;
	world.under = { type: "building", id: 10, x: 0, y: 0 };
	match.select(0, 0, false);
});

const troop = (name: string, node = show()) =>
	buttonIn(node, new RegExp(`^${name}: `));

describe("arming a squad", () => {
	it("offers all six kinds in the order of the board", () => {
		const names = every(show())
			.filter(({ attributes }) =>
				String(attributes.class).split(" ").includes("azs-war-troop"),
			)
			.map(({ attributes }) => String(attributes["aria-label"]).split(":")[0]);
		expect(names).toEqual([
			"Spießknechte",
			"Bogenschützen",
			"Pioniere",
			"Schildknechte",
			"Ritter zu Fuß",
			"Ritter zu Pferd",
		]);
	});

	it("orders any of them", () => {
		for (const name of ["Pioniere", "Schildknechte", "Ritter zu Pferd"]) {
			press(troop(name));
		}
		expect(sim.commands.map(({ kind, a, b }) => [kind, a, b])).toEqual([
			["train", 10, ALL_TROOPS.indexOf("sapper")],
			["train", 10, ALL_TROOPS.indexOf("shieldBearer")],
			["train", 10, ALL_TROOPS.indexOf("mountedKnight")],
		]);
	});

	it("tells first which buildings are missing, then goods, then people", () => {
		const none = show([]);
		expect(textOf(troop("Schildknechte", none))).toContain("Schmiede fehlt");
		expect(textOf(troop("Ritter zu Pferd", none))).toContain(
			"Schmiede und Kornfeld fehlen",
		);
		expect(textOf(troop("Ritter zu Pferd", show([smithy])))).toContain(
			"Kornfeld fehlt",
		);
		const unfinished = show([{ ...smithy, progress: 0.5 }, field]);
		expect(isBlocked(troop("Schildknechte", unfinished))).toBe(true);
		const poor = show([], { goods: goods({ iron: 36, food: 99, coins: 99 }) });
		expect(textOf(troop("Ritter zu Fuß", poor))).toContain("Es fehlen 4 Eisen");
		const few = show([], { freeWorkers: 9 });
		expect(textOf(troop("Spießknechte", few))).toContain(
			"Es fehlen 3 freie Bewohner",
		);
		press(troop("Schildknechte", none));
		expect(sim.commands).toEqual([]);
		expect(match.news.current(0)?.text).toBe(
			"Dafür brauchst du eine fertige Schmiede.",
		);
	});

	it("explains the kind that was touched last, and stays with it", () => {
		const about = (node = show()) => {
			const found = every(node).find(
				({ attributes }) => attributes.class === "azs-war-about",
			);
			return found ? textOf(found) : "";
		};
		expect(about()).toContain("Spießknechte");
		const rider = troop("Ritter zu Pferd");
		(rider.attributes.onPointerenter as () => void)();
		expect(about()).toContain("Ritter zu Pferd");
		expect(about()).toContain("6 Mann, in 50 Sekunden gerüstet");
		expect(about(show([]))).toContain(
			"Dafür brauchst du ein fertiges Kornfeld.",
		);
		(troop("Pioniere").attributes.onFocus as () => void)();
		expect(about()).toContain("Gebäude");
	});

	it("shows the running order, the queue and the free people", () => {
		const text = (part: Partial<BuildingState>) =>
			textOf(show([smithy], {}, part));
		expect(text({})).toContain("Kein Auftrag");
		expect(text({})).toContain("14 frei");
		const busy = { training: "archer", trainingProgress: 0.4 } as const;
		expect(text({ ...busy, queue: 1 })).toContain("Bogenschützen, 40 % bereit");
		expect(text({ ...busy, queue: 1 })).toContain("nichts in der Reihe");
		expect(text({ ...busy, queue: 2 })).toContain("1 weiterer in der Reihe");
		expect(text({ ...busy, queue: 4 })).toContain("3 weitere in der Reihe");
	});

	it("has no priority, because nobody works there", () => {
		expect(textOf(show())).not.toContain("Vorrang");
	});
});

describe("strong and weak", () => {
	it("never contradict each other nor the simulation", () => {
		const { troops } = warDefinitions.war;
		for (const { kind, counter } of troops) {
			expect(STRONG_AGAINST[counter], `${counter} beats ${kind}`).toContain(
				kind,
			);
			expect(STRONG_AGAINST[kind]).not.toContain(counter);
		}
		for (const [kind, foes] of Object.entries(STRONG_AGAINST)) {
			for (const foe of foes) {
				expect(STRONG_AGAINST[foe], `${kind} and ${foe}`).not.toContain(kind);
			}
		}
	});

	it("name whom a kind beats in the measured fights of docs/demo.md", () => {
		// Row against column in percent, from the table "Siege in Prozent bei gleichen Kosten".
		expect(STRONG_AGAINST.archer).toContain("footKnight");
		expect(STRONG_AGAINST.footKnight).not.toContain("archer");
	});

	it("ask for no building where none is needed", () => {
		const [spearman] = warDefinitions.war.troops;
		expect(spearman && needBlock(spearman, [])).toBeNull();
	});
});
