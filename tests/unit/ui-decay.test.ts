import { describe, expect, it } from "vitest";
import { EVENTS, type GameEvent } from "../../src/sim/protocol";
import { News } from "../../src/ui/news";

const decay = (a: number): GameEvent => ({
	kind: "decay",
	owner: 0,
	x: 5,
	y: 6,
	a,
});

describe("Decay of the castles in a long feud", () => {
	it("is the last event of the simulation", () => {
		expect(EVENTS.indexOf("decay")).toBe(9);
	});

	it("is announced with its time and the rule", () => {
		const news = new News();
		news.add([decay(300)], 0);
		expect(news.current(0)).toMatchObject({
			tone: "warning",
			text: "In 5 Minuten beginnen beide Burgen zu verfallen. Dann fällt zuerst, wer mehr Schaden nahm.",
			place: null,
		});
	});

	it("is told when it begins", () => {
		const news = new News();
		news.add([decay(0)], 0);
		expect(news.current(0)?.text).toBe(
			"Beide Burgen verfallen. Führe deine Trupps vor die Mauern von Sturmhut!",
		);
	});
});
