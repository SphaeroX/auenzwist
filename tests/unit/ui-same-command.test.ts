/** Mouse, keyboard and touch send the same command for the same intention. */
import { beforeEach, describe, expect, it } from "vitest";
import { UNITS_PER_TILE } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
	squad,
} from "../support/state";

const answered = () => new Promise((resolve) => setTimeout(resolve));

function start() {
	const sim = new FakeSim();
	const world = new FakeWorld();
	const match = new Match({
		sim,
		world,
		map: createMap(),
		definitions,
		guide: false,
		now: () => 0,
	});
	sim.send(
		snapshot({
			buildings: [...castles, building({ id: 10 })],
			squads: [
				squad({ id: 50 }),
				squad({ id: 51, x: 26 }),
				squad({ id: 60, owner: 1, x: 70, y: 30 }),
			],
		}),
	);
	return { sim, world, match };
}
type Game = ReturnType<typeof start>;
const under = ({ world }: Game, type: "squad" | "building", id: number) => {
	world.under = { type, id, x: 30, y: 30 };
};
/** The crosshair of the keyboard at a point of the screen. */
const aimAt = ({ match, world }: Game, x: number, y: number) => {
	const from = world.crosshair ?? world.camera();
	match.aim(x / 10 - from.x, y / 10 - from.y);
};

const orders: Record<string, (game: Game) => void> = {
	mouse: ({ match }) => match.order(300, 400),
	touch: ({ match }) => match.tap(300, 400),
	keyboard: (game) => {
		aimAt(game, 300, 400);
		game.match.act("confirm");
	},
};

describe.each(Object.entries(orders))("an order by %s", (_, order) => {
	let game: Game;
	beforeEach(() => {
		game = start();
		game.match.chooseSquads([50]);
	});

	it("moves the squad to the point", async () => {
		order(game);
		await answered();
		expect(game.sim.commands).toEqual([
			{ kind: "move", a: 50, b: 30 * UNITS_PER_TILE, c: 40 * UNITS_PER_TILE },
		]);
	});

	it("attacks a squad or a building of the opponent", () => {
		under(game, "squad", 60);
		order(game);
		under(game, "building", 2);
		order(game);
		expect(game.sim.commands).toEqual([
			{ kind: "attackSquad", a: 50, b: 60 },
			{ kind: "attackBuilding", a: 50, b: 2 },
		]);
	});
});

describe("choosing", () => {
	const ways: Record<string, (game: Game) => void> = {
		mouse: ({ match }) => match.select(300, 300, false),
		touch: ({ match }) => match.tap(300, 300),
		keyboard: (game) => {
			aimAt(game, 300, 300);
			game.match.act("confirm");
		},
	};
	it.each(Object.entries(ways))("works the same by %s", (_, choose) => {
		const game = start();
		under(game, "squad", 50);
		choose(game);
		expect(game.match.squads).toEqual([50]);
		under(game, "squad", 51);
		choose(game);
		expect(game.match.squads).toEqual([51]);
		game.match.act("toggleSeveral");
		under(game, "squad", 50);
		choose(game);
		expect(game.match.squads).toEqual([51, 50]);
		game.match.act("cancel");
		under(game, "building", 10);
		choose(game);
		expect(game.match.selectedBuilding?.id).toBe(10);
		expect(game.sim.commands).toEqual([]);
	});

	it("with shift and enter never moves a squad", () => {
		const game = start();
		game.match.chooseSquads([50]);
		aimAt(game, 300, 300);
		game.match.act("confirmAdd");
		under(game, "building", 10);
		game.match.act("confirmAdd");
		under(game, "squad", 60);
		game.match.act("confirmAdd");
		expect(game.sim.commands).toEqual([]);
		expect(game.match.squads).toEqual([50]);
		under(game, "squad", 51);
		game.match.act("confirmAdd");
		expect(game.match.squads).toEqual([50, 51]);
	});
});

describe("the preview under a finger", () => {
	const place = async () => {
		const game = start();
		game.match.act("openBuild");
		game.match.chooseBuilding("house");
		game.match.tap(300, 400);
		await answered();
		return game;
	};

	it("is set by a tap, which never builds", async () => {
		const { sim, world, match } = await place();
		match.tap(300, 400);
		await answered();
		expect(world.preview).toMatchObject({ x: 29, y: 39 });
		expect(sim.commands).toEqual([]);
		match.act("confirm");
		expect(sim.commands[0]).toMatchObject({ kind: "build", b: 29, c: 39 });
	});

	it("does not jump when it is taken at its edge", async () => {
		const { world, match } = await place();
		expect(match.grab(500, 100)).toBe(false);
		expect(match.grab(309, 409)).toBe(true);
		match.carry(309, 409);
		expect(world.preview).toMatchObject({ x: 29, y: 39 });
		match.carry(359, 409);
		expect(world.preview).toMatchObject({ x: 34, y: 39 });
	});
});

describe("explanations", () => {
	it("tell what lies there and close before anything else", () => {
		const game = start();
		const { match } = game;
		match.chooseSquads([50]);
		under(game, "squad", 60);
		match.explainAt(300, 300, true);
		expect(match.explanation?.title).toBe("Spießknechte von Sturmhut");
		match.act("cancel");
		expect(match.explanation).toBeNull();
		expect(match.squads).toEqual([50]);
		match.act("cancel");
		expect(match.squads).toEqual([]);
	});

	it("under a resting mouse vanish when it moves and hold up nothing", () => {
		const game = start();
		const { match } = game;
		match.chooseSquads([50]);
		under(game, "building", 10);
		match.explainAt(300, 300, false);
		expect(match.explanation?.title).toBe("Holzfäller");
		match.hover(310, 300);
		expect(match.explanation).toBeNull();
		match.explainAt(300, 300, false);
		match.act("cancel");
		expect(match.squads).toEqual([]);
	});

	it("under a resting mouse vanish when it leaves the world, others stay", () => {
		const game = start();
		const { match } = game;
		under(game, "building", 10);
		match.explainAt(300, 300, false);
		match.leaveWorld();
		expect(match.explanation).toBeNull();
		match.explainAt(300, 300, true);
		match.leaveWorld();
		expect(match.explanation).not.toBeNull();
	});

	it("stay away where there is nothing to tell", () => {
		const { match } = start();
		match.explainAt(300, 300, true);
		expect(match.explanation).toBeNull();
	});
});

describe("groups", () => {
	it("are saved with a word and only close their own choice", () => {
		const { match } = start();
		match.chooseSquads([50, 51]);
		match.toggleOverlay("groups");
		match.act("saveGroup3");
		expect(match.overlay).toBeNull();
		expect(match.news.current(0)?.text).toBe(
			"Gruppe 3 gemerkt: 2 Trupps, 24 Mann.",
		);
		match.toggleOverlay("map");
		match.act("saveGroup1");
		expect(match.overlay).toBe("map");
	});

	it("stay locked while a building is placed", () => {
		const { match } = start();
		match.chooseSquads([50]);
		match.act("saveGroup1");
		match.act("openBuild");
		match.chooseBuilding("house");
		match.recallGroup(0);
		expect(match.state).toBe("Z2");
		expect(match.news.current(0)?.text).toBe("Beende zuerst den Bau.");
	});
});
