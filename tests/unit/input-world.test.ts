/** Events of mouse, fingers, pen and keys on their way through `WorldInput` to the match. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UNITS_PER_TILE } from "../../src/sim/protocol";
import { FakeWorld } from "../support/fakes";
import { CameraWorld, openPage } from "../support/input-page";

beforeEach(() => {
	vi.useFakeTimers({
		toFake: ["setTimeout", "clearTimeout", "performance"],
		now: 1000,
	});
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

type Page = ReturnType<typeof openPage<FakeWorld>>;
const flat = () => openPage(new FakeWorld());
const [LEFT, RIGHT, MIDDLE] = [1, 2, 4];

const click = ({ pointer }: Page, x: number, y: number, fields = {}) => {
	pointer("down", x, y, { button: 0, buttons: LEFT, ...fields });
	pointer("up", x, y, { button: 0, ...fields });
};
const rightClick = ({ pointer }: Page, x: number, y: number) => {
	pointer("down", x, y, { button: 2, buttons: RIGHT });
	pointer("up", x, y, { button: 2 });
};
const finger = { pointerType: "touch", pointerId: 7 };
const second = { pointerType: "touch", pointerId: 8 };
const pen = { pointerType: "pen", pointerId: 9 };
const under = ({ world }: Page, type: "squad" | "building", id: number) => {
	world.under = { type, id, x: 30, y: 30 };
};

describe("the same intention", () => {
	const orders: Record<string, (page: Page) => void> = {
		"a right click": (page) => rightClick(page, 300, 400),
		"a finger": (page) => click(page, 300, 400, finger),
		"a pen": (page) => click(page, 300, 400, pen),
		"the crosshair": (page) => {
			page.match.aim(30 - 12, 40 - 62);
			page.key("down", "Enter");
		},
	};

	it.each(Object.entries(orders))("moves and attacks by %s", (_, order) => {
		const page = flat();
		page.match.chooseSquads([50]);
		order(page);
		under(page, "squad", 60);
		order(page);
		const [move, attack] = page.sim.commands;
		expect(move).toEqual({
			kind: "move",
			a: 50,
			b: 30 * UNITS_PER_TILE,
			c: 40 * UNITS_PER_TILE,
		});
		expect(attack).toEqual({ kind: "attackSquad", a: 50, b: 60 });
		expect(page.match.squads).toEqual([50]);
	});

	it("chooses by a left click, which never sends anybody", () => {
		const page = flat();
		under(page, "squad", 50);
		click(page, 300, 300);
		under(page, "squad", 51);
		click(page, 300, 300, { shiftKey: true });
		expect(page.match.squads).toEqual([50, 51]);
		page.world.under = null;
		click(page, 300, 300);
		expect(page.match.squads).toEqual([]);
		expect(page.sim.commands).toEqual([]);
	});

	it.each([
		["mouse", { button: 0, buttons: LEFT }],
		["finger", finger],
	])("draws a frame by %s", (_, fields) => {
		const page = flat();
		page.world.inFrame = [50, 51];
		page.key("down", "KeyV");
		page.pointer("down", 100, 100, fields);
		page.pointer("move", 300, 200, fields);
		expect(page.match.marquee).toMatchObject({ x0: 100, y1: 200 });
		page.pointer("up", 300, 200, { ...fields, buttons: 0 });
		expect(page.match.squads).toEqual([50, 51]);
		expect(page.match.marquee).toBeNull();
	});
});

describe("fingers", () => {
	it("zoom and turn without choosing or ordering", () => {
		const page = flat();
		page.match.chooseSquads([50]);
		page.pointer("down", 300, 300, finger);
		page.pointer("down", 500, 300, second);
		page.pointer("move", 600, 300, second);
		expect(page.world.moves.some((move) => /^zoom 0\.\d/.test(move))).toBe(
			true,
		);
		page.world.moves.length = 0;
		// Clockwise on the screen: the ground turns with the fingers, the eye against them.
		page.pointer("move", 550, 450, second);
		page.pointer("move", 450, 550, second);
		const turns = page.world.moves.filter((move) => /^rotate/.test(move));
		expect(turns.length).toBeGreaterThan(0);
		expect(turns.every((turn) => turn.startsWith("rotate -"))).toBe(true);
		page.pointer("up", 450, 550, second);
		page.pointer("up", 300, 300, finger);
		expect(page.sim.commands).toEqual([]);
		expect(page.match.squads).toEqual([50]);
	});

	it("start afresh after the browser took them away", () => {
		const page = flat();
		page.pointer("down", 300, 300, finger);
		page.pointer("cancel", 300, 300, finger);
		under(page, "squad", 50);
		click(page, 300, 300, second);
		expect(page.match.squads).toEqual([50]);
		expect(page.world.moves).toEqual([]);
	});

	it("drop a frame when a second one comes", () => {
		const page = flat();
		page.world.inFrame = [50];
		page.key("down", "KeyV");
		page.pointer("down", 100, 100, finger);
		page.pointer("move", 300, 200, finger);
		page.pointer("down", 500, 300, second);
		expect(page.match.marquee).toBeNull();
		page.pointer("up", 300, 200, finger);
		page.pointer("up", 500, 300, second);
		expect(page.match.squads).toEqual([]);
	});
});

describe("two buttons of the mouse", () => {
	it.each([
		["middle", 1, MIDDLE],
		["right", 2, RIGHT],
	])("leave nothing behind when the %s one goes first", (_, button, mask) => {
		const page = flat();
		page.pointer("down", 300, 300, { button, buttons: mask });
		// A browser reports only the first press and the last release as such.
		page.pointer("move", 300, 300, { button: 0, buttons: mask + LEFT });
		page.pointer("move", 300, 300, { button, buttons: LEFT });
		page.pointer("up", 300, 300, { button: 0 });
		page.world.moves.length = 0;
		page.pointer("move", 400, 300);
		expect(page.world.moves).toEqual([]);
		under(page, "squad", 50);
		click(page, 300, 300);
		expect(page.match.squads).toEqual([50]);
	});

	it("forget a button whose release never came", () => {
		const page = flat();
		page.pointer("down", 300, 300, { button: 1, buttons: MIDDLE });
		page.pointer("move", 340, 300);
		expect(page.world.moves).toEqual([]);
	});
});

describe("keys", () => {
	it("move the world as long as they are held", () => {
		const page = flat();
		page.key("down", "KeyD");
		page.run(200);
		expect(page.world.moves[0]).toMatch(/^pan -/);
		page.key("up", "KeyD");
		page.run(1000);
		page.world.moves.length = 0;
		page.run(200);
		expect(page.world.moves).toEqual([]);
	});

	it.each(["ctrlKey", "altKey", "metaKey"])(
		"with %s are the browser's",
		(held) => {
			const page = flat();
			const events = ["KeyB", "KeyD"].map((code) =>
				page.key("down", code, { [held]: true }),
			);
			page.run(100);
			expect(events.map((event) => event.defaultPrevented)).toEqual([
				false,
				false,
			]);
			expect(page.match.state).toBe("Z0");
			expect(page.world.moves).toEqual([]);
		},
	);

	it("write in a field instead of steering", () => {
		const page = flat();
		page.key("down", "KeyB", { target: page.field });
		page.key("down", "KeyD", { target: page.field });
		page.run(100);
		expect(page.match.state).toBe("Z0");
		expect(page.world.moves).toEqual([]);
	});
});

describe("a journey of the camera", () => {
	const CASTLE = { x: 13, y: 63 };
	const away = () => {
		const page = openPage(new CameraWorld());
		page.world.lookAt(70, 30, true);
		return page;
	};
	const expectAt = ({ world }: ReturnType<typeof away>, to: typeof CASTLE) => {
		expect(world.camera().x).toBeCloseTo(to.x, 0);
		expect(world.camera().y).toBeCloseTo(to.y, 0);
	};

	it.each([
		["W", "KeyW", 60],
		["W", "KeyW", 200],
		["T", "KeyT", 60],
		["Q", "KeyQ", 60],
	])(
		"to the castle outlasts the run-out of %s (%s, %i ms)",
		(_, code, pause) => {
			const page = away();
			page.key("down", code);
			page.run(300);
			page.key("up", code);
			page.run(pause);
			page.key("down", "KeyC");
			page.run(3000);
			expectAt(page, CASTLE);
		},
	);

	const throwMap = (page: ReturnType<typeof away>) => {
		page.pointer("down", 700, 400, { button: 1, buttons: MIDDLE });
		for (let i = 1; i <= 8; i++) {
			page.run(16);
			page.pointer("move", 700 + 12 * i, 400, { buttons: MIDDLE });
		}
		page.pointer("up", 796, 400, { button: 1 });
	};

	it("to the castle outlasts a thrown map", () => {
		const page = away();
		throwMap(page);
		const { x } = page.world.camera();
		page.run(100);
		// The map really runs on.
		expect(page.world.camera().x).toBeLessThan(x - 0.2);
		page.key("down", "KeyC");
		page.run(3000);
		expectAt(page, CASTLE);
	});

	it("to a group and to a point of the map outlast it too", () => {
		const page = away();
		page.match.groups = [[50], [], []];
		throwMap(page);
		page.run(50);
		page.key("down", "Digit1");
		page.run(3000);
		expectAt(page, { x: 22, y: 24 });
		throwMap(page);
		page.run(50);
		page.world.lookAt(40, 50);
		page.run(3000);
		expectAt(page, { x: 40, y: 50 });
	});

	it("still ends when the player holds a key", () => {
		const page = away();
		page.key("down", "KeyC");
		page.run(30);
		page.key("down", "KeyW");
		page.run(200);
		page.key("up", "KeyW");
		page.run(3000);
		expect(page.world.camera().x).toBeGreaterThan(30);
	});
});

describe("a frame", () => {
	it("by mouse goes away with a window and does not come back", () => {
		const page = flat();
		page.world.inFrame = [50];
		page.pointer("down", 100, 100, { button: 0, buttons: LEFT });
		page.pointer("move", 300, 200, { buttons: LEFT });
		page.key("down", "KeyM");
		expect(page.match.marquee).toBeNull();
		page.run(50);
		page.key("down", "Escape");
		page.pointer("move", 320, 210, { buttons: LEFT });
		expect(page.match.marquee).toBeNull();
		page.pointer("up", 320, 210, { button: 0 });
		expect(page.match.state).toBe("Z0");
	});

	const byKeys = () => {
		const page = flat();
		page.world.inFrame = [50];
		page.key("down", "ArrowRight", { shiftKey: true });
		page.run(100);
		expect(page.match.marquee).not.toBeNull();
		return page;
	};

	it("by keys goes away with a window", () => {
		const page = byKeys();
		page.key("down", "KeyM", { shiftKey: true });
		expect(page.match.marquee).toBeNull();
		page.key("up", "ShiftLeft");
		expect(page.match.squads).toEqual([]);
	});

	it("by keys goes away when the page loses the keys", () => {
		const page = byKeys();
		page.blur();
		expect(page.match.marquee).toBeNull();
		page.run(50);
		expect(page.match.marquee).toBeNull();
		expect(page.match.squads).toEqual([]);
	});
});
