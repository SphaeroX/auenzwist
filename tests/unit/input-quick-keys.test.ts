/** Enter that follows an arrow key before the next image. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FakeWorld } from "../support/fakes";
import { openPage } from "../support/input-page";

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

const open = () => {
	const page = openPage(new FakeWorld());
	page.match.chooseSquads([50]);
	return page;
};

it("sends the squad to the place of the arrow key", () => {
	const page = open();
	const from = page.world.camera().x;
	page.key("down", "ArrowRight");
	page.key("up", "ArrowRight");
	page.key("down", "Enter");
	expect(page.world.crosshair?.x).toBeGreaterThan(from);
	expect(page.sim.commands).toMatchObject([{ kind: "move", a: 50 }]);
});

it("counts the arrow key only once", () => {
	const page = open();
	page.key("down", "ArrowRight");
	page.key("up", "ArrowRight");
	page.key("down", "Enter");
	const at = page.world.crosshair?.x;
	page.run(100);
	expect(page.world.crosshair?.x).toBe(at);
});

it("goes on while the arrow key is held", () => {
	const page = open();
	page.key("down", "ArrowRight");
	page.key("down", "Enter");
	const at = page.world.crosshair?.x ?? Number.NaN;
	page.run(100);
	expect(page.world.crosshair?.x).toBeGreaterThan(at);
});
