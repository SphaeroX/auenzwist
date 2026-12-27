/** A way that is closed while squads are on it. */
import { describe, expect, it } from "vitest";
import { EVENTS, type GameEvent } from "../../src/sim/protocol";
import { News } from "../../src/ui/news";

const noWay = (part: Partial<GameEvent> = {}): GameEvent => ({
	kind: "noWay",
	owner: 0,
	x: 40,
	y: 50,
	a: 0,
	...part,
});

describe("a squad whose way is closed", () => {
	it("has the number that the simulation sends", () => {
		expect(EVENTS.indexOf("noWay")).toBe(10);
	});

	it("tells it with the words of a refused order and shows the place", () => {
		const news = new News();
		news.add([noWay()], 0);
		expect(news.current(0)).toMatchObject({
			tone: "warning",
			text: "Dorthin führt kein Weg.",
			place: { x: 40, y: 50 },
		});
	});

	it("speaks once for a whole army, and again after a while", () => {
		const news = new News();
		const army = Array.from({ length: 36 }, (_, i) => noWay({ x: i }));
		news.add(army, 0);
		expect(news.current(0)?.place).toEqual({ x: 0, y: 50 });
		news.close();
		news.add([noWay()], 20_000);
		expect(news.current(20_000)).toBeNull();
		news.add([noWay()], 70_000);
		expect(news.current(70_000)).not.toBeNull();
	});

	it("keeps quiet about squads of the opponent", () => {
		const news = new News();
		news.add([noWay({ owner: 1 })], 0);
		expect(news.current(0)).toBeNull();
	});
});
