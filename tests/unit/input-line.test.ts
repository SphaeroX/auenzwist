/** Mouse, finger and keys while a line is laid. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keyAction } from "../../src/input/keys";
import { PointerGestures, type WorldGesture } from "../../src/input/pointer";
import { openPage } from "../support/input-page";
import { answers, FakeWaySim, WayWorld } from "../support/way-fakes";

describe("keys in Z3", () => {
	it("switch the end, build and finish, but call no groups", () => {
		expect(keyAction("KeyR", false, "Z3")).toBe("rotatePreview");
		expect(keyAction("Enter", false, "Z3")).toBe("confirm");
		expect(keyAction("Escape", false, "Z3")).toBe("cancel");
		expect(keyAction("KeyK", false, "Z3")).toBe("toggleMap");
		for (const code of ["KeyB", "KeyN", "Digit1", "KeyO", "Delete"]) {
			expect(keyAction(code, false, "Z3")).toBeNull();
		}
	});
});

describe("a left drag that begins on a grip", () => {
	const at = (x: number) => ({ x, y: 5, shift: false });
	const record = (carries: boolean) => {
		const seen: WorldGesture[] = [];
		const gestures = new PointerGestures(
			(gesture) => seen.push(gesture),
			() => carries,
		);
		gestures.down(0, at(10));
		gestures.move(at(13), 1);
		gestures.move(at(40), 1);
		gestures.up(0, at(50));
		return seen.map(({ type }) => type);
	};
	it("carries it, any other draws a frame", () => {
		expect(record(true)).toEqual(["carry", "carry"]);
		expect(record(false)).toEqual(["frame", "frame"]);
	});
});

describe("the page", () => {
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

	const open = async () => {
		const page = openPage(new WayWorld());
		const ways = new FakeWaySim();
		Object.assign(page.sim, { planLine: ways.planLine.bind(ways) });
		page.match.act("openBuild");
		page.match.chooseLine("way");
		await answers();
		return page;
	};
	/** Where a grip lies on the screen: 10 pixels per tile, at the outer edge. */
	const grip = ({ match }: Awaited<ReturnType<typeof open>>) => {
		const end = match.line?.ends[1] ?? { x: 0, y: 0 };
		return [end.x * 10 + 10, end.y * 10 + 5] as const;
	};

	it.each([
		["the mouse", { pointerType: "mouse", button: 0, buttons: 1 }],
		["a finger", { pointerType: "touch", pointerId: 7 }],
	])("drags the end with %s", async (_, fields) => {
		const page = await open();
		const before = page.match.line?.ends[1] ?? { x: 0, y: 0 };
		const [x, y] = grip(page);
		page.pointer("down", x, y, fields);
		page.pointer("move", x + 15, y, fields);
		page.pointer("move", x + 40, y, fields);
		page.pointer("up", x + 40, y, { ...fields, buttons: 0 });
		expect(page.match.line?.ends[1]).toEqual({ x: before.x + 4, y: before.y });
		expect(page.world.line?.ends[1].look).not.toBe("held");
		expect(page.world.moves).toEqual([]);
		expect(page.sim.commands).toEqual([]);
	});

	it("shows the ring of the focus with keys only", async () => {
		const page = await open();
		page.key("down", "ArrowRight");
		expect(page.world.line?.ends[1].look).toBe("focus");
		page.key("up", "ArrowRight");
		page.pointer("move", 5, 5, { buttons: 0 });
		expect(page.world.line?.ends[1].look).toBe("rest");
	});
});
