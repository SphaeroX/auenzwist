import { describe, expect, it } from "vitest";
import { type GameEvent, TROOPS } from "../../src/sim/protocol";
import { News } from "../../src/ui/news";

const event = (part: Partial<GameEvent>): GameEvent => ({
	kind: "hungry",
	owner: 0,
	x: 5,
	y: 6,
	a: 0,
	...part,
});

describe("News", () => {
	it("turns an event into a message with its place", () => {
		const news = new News();
		news.add([event({ kind: "buildingFinished", a: 2 })], 1000);
		expect(news.current(1000)).toMatchObject({
			tone: "success",
			text: "Holzfäller ist fertig.",
			place: { x: 5, y: 6 },
		});
	});

	it("keeps quiet about what the player cannot know or need", () => {
		const news = new News();
		news.add(
			[
				event({ kind: "buildingFinished", owner: 1, a: 1 }),
				event({ kind: "hungry", owner: 1 }),
				event({ kind: "squadReady", owner: 1 }),
				event({ kind: "underAttack", owner: 1 }),
				event({ kind: "residentArrived" }),
			],
			0,
		);
		expect(news.current(0)).toBeNull();
	});

	it("reports the losses of the opponent", () => {
		const news = new News();
		news.add(
			[event({ kind: "squadLost", owner: 1, a: TROOPS.indexOf("archer") })],
			0,
		);
		expect(news.current(0)?.text).toBe(
			"Ein Trupp von Sturmhut ist geschlagen: Bogenschützen.",
		);
	});

	it("does not let small news push away an attack", () => {
		const news = new News();
		news.add([event({ kind: "underAttack" })], 0);
		news.add([event({ kind: "buildingFinished", a: 1 })], 500);
		expect(news.current(600)?.text).toBe("Sturmhut greift an.");
	});

	it("tells an attack on the castle from a fight in the field", () => {
		const news = new News((x) =>
			x < 10 ? "castle" : x < 20 ? "town" : "field",
		);
		news.add([event({ kind: "underAttack", x: 30 })], 0);
		expect(news.current(0)).toMatchObject({
			tone: "info",
			text: "Deine Trupps stehen im Kampf.",
		});
		news.add([event({ kind: "underAttack", x: 15 })], 1);
		expect(news.current(1)?.text).toBe("Sturmhut greift an.");
		news.add([event({ kind: "underAttack", x: 5 })], 2);
		expect(news.current(2)).toMatchObject({
			tone: "warning",
			text: "Deine Marktburg wird bestürmt.",
		});
	});

	it("does not repeat a fight in the field all the time", () => {
		const news = new News(() => "field");
		news.add([event({ kind: "underAttack" })], 0);
		expect(news.current(10_000)).toBeNull();
		news.add([event({ kind: "underAttack" })], 15_000);
		expect(news.current(15_000)).toBeNull();
		news.add([event({ kind: "underAttack" })], 70_000);
		expect(news.current(70_000)).not.toBeNull();
	});

	it("forgets a refusal as soon as the order succeeds", () => {
		const news = new News();
		news.refuse("Dorthin führt kein Weg.", 0);
		news.succeed();
		expect(news.current(1)).toBeNull();
		news.add([event({ kind: "hungry" })], 2);
		news.succeed();
		expect(news.current(3)).not.toBeNull();
	});

	it("shows a refused order at once and lets it fade", () => {
		const news = new News();
		news.add([event({ kind: "underAttack" })], 0);
		news.refuse("Dorthin führt kein Weg.", 100);
		expect(news.current(200)).toMatchObject({ tone: "error", place: null });
		expect(news.current(60_000)).toBeNull();
	});

	it("can be closed", () => {
		const news = new News();
		news.add([event({ kind: "hungry" })], 0);
		news.close();
		expect(news.current(1)).toBeNull();
	});
});
