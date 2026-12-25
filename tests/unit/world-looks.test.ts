import { describe, expect, it } from "vitest";
import { ACTIVITIES, TROOPS } from "../../src/sim/protocol";
import { damageOf, facing } from "../../src/world/building-look";
import { clipOf, cycleOf, kindOfTroop } from "../../src/world/figure-look";
import { createGround } from "../../src/world/ground";
import { CLIPS } from "../../src/world/skeleton";
import { riverMap } from "./world-fixtures";

const activity = (name: (typeof ACTIVITIES)[number]) =>
	ACTIVITIES.indexOf(name);

describe("figure look", () => {
	it("maps troops and civilians", () => {
		expect(kindOfTroop(-1)).toBe("civilian");
		expect(kindOfTroop(TROOPS.indexOf("archer"))).toBe("archer");
	});

	it("chooses a movement for every activity", () => {
		expect(clipOf("civilian", activity("walk"), false)).toBe("walk");
		expect(clipOf("civilian", activity("walk"), true)).toBe("carry");
		expect(clipOf("civilian", activity("work"), false)).toBe("work");
		expect(clipOf("spearman", activity("fight"), false)).toBe("spearFight");
		expect(clipOf("archer", activity("shoot"), false)).toBe("shoot");
		expect(clipOf("footKnight", activity("walk"), false)).toBe("swordWalk");
		for (const kind of [
			"civilian",
			"spearman",
			"archer",
			"footKnight",
		] as const) {
			for (let i = 0; i < ACTIVITIES.length; i++) {
				expect(CLIPS).toHaveProperty(clipOf(kind, i, false));
			}
		}
	});

	it("walks by distance and works by time", () => {
		expect(cycleOf("walk", 0, 100, 0)).toBe(cycleOf("walk", 0, 900, 0));
		expect(cycleOf("walk", 0.1, 0, 0)).not.toBe(cycleOf("walk", 0.2, 0, 0));
		expect(cycleOf("work", 0, 1, 0)).not.toBe(cycleOf("work", 0, 3, 0));
		for (const time of [0, 7.3, 1e6]) {
			const share = cycleOf("stand", 3, time, 12);
			expect(share).toBeGreaterThanOrEqual(0);
			expect(share).toBeLessThan(1);
		}
	});
});

describe("building look", () => {
	it("shows damage in stages", () => {
		expect(damageOf(100, 100)).toEqual({
			burnt: 0,
			smokes: false,
			burns: false,
		});
		const [a, b, c] = [damageOf(70, 100), damageOf(40, 100), damageOf(10, 100)];
		expect(a.burnt).toBeGreaterThan(0);
		expect(b.burnt).toBeGreaterThan(a.burnt);
		expect(c.burnt).toBeGreaterThan(b.burnt);
		expect([a.smokes, b.smokes, c.smokes]).toEqual([false, true, true]);
		expect([a.burns, b.burns, c.burns]).toEqual([false, false, true]);
	});

	it("turns the front by the rotation, the fisher's jetty to the water", () => {
		const ground = createGround(riverMap());
		expect(facing(ground, "house", 2, 2, 2, 0)).toBeCloseTo(0);
		expect(facing(ground, "house", 2, 2, 2, 1)).toBeCloseTo(Math.PI / 2);
		expect(facing(ground, "fisher", 9, 12, 2, 0)).toBeCloseTo(Math.PI / 2);
	});
});
