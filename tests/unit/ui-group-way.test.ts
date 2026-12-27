/** A group sent to a point without a way stays together. */
import { beforeEach, describe, expect, it } from "vitest";
import {
	type Command,
	tileOperand,
	UNITS_PER_TILE,
} from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	castles,
	createMap,
	definitions,
	snapshot,
	squad,
} from "../support/state";

const answered = () => new Promise((resolve) => setTimeout(resolve));
const ids = [50, 51, 52, 53, 54];
/** Tile of the click. */
const lake = { x: 30, y: 40 };
let sim: FakeSim;
let match: Match;
const sendAll = async () => {
	match.chooseSquads(ids);
	match.order(lake.x * 10 + 5, lake.y * 10 + 5);
	await answered();
};
const word = () => match.news.current(0)?.text;

beforeEach(() => {
	sim = new FakeSim();
	match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	const squads = ids.map((id, at) => squad({ id, x: 20 + 3 * at, y: 20 }));
	sim.send(snapshot({ buildings: castles, squads }));
});

describe("a group on its way", () => {
	it("tells the simulation which point was meant", async () => {
		await sendAll();
		expect(sim.commands.map(({ a }) => a).sort()).toEqual(ids);
		const beside = sim.commands.filter(
			({ b, c }) => b !== 30.5 * UNITS_PER_TILE || c !== 40.5 * UNITS_PER_TILE,
		);
		expect(beside).toHaveLength(4);
		for (const { d } of beside) expect(d).toBe(tileOperand(lake));
	});

	it("stays as a whole if no way leads to the point", async () => {
		// Places beside the point could be reached, the point itself cannot.
		const isLake = ({ b = 0, c = 0, d }: Command) =>
			d === tileOperand(lake) ||
			(b === 30.5 * UNITS_PER_TILE && c === 40.5 * UNITS_PER_TILE);
		const gone: Command[] = [];
		sim.answer = (command) => {
			if (isLake(command)) return "unreachable";
			gone.push(command);
			return "ok";
		};
		await sendAll();
		expect(gone).toEqual([]);
		expect(word()).toBe("Dorthin führt kein Weg.");
	});

	it("goes to the point without a word if only places beside it are shut", async () => {
		const gone = new Set<number | undefined>();
		sim.answer = ({ a, b = 0 }) => {
			if (b > 33 * UNITS_PER_TILE) return "unreachable";
			gone.add(a);
			return "ok";
		};
		await sendAll();
		expect(gone.size).toBe(ids.length);
		expect(match.news.current(0)).toBeNull();
	});
});
