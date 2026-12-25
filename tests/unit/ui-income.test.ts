import { describe, expect, it } from "vitest";
import { Income } from "../../src/ui/income";
import { building, definitions, player, snapshot } from "../support/state";

describe("Income", () => {
	it("adds up the own working buildings and the food of the people", () => {
		const income = new Income(definitions);
		income.add(
			snapshot({
				buildings: [
					building({ output: 12 }),
					building({ output: 5 }),
					building({ owner: 1, output: 99 }),
					building({ kind: "fisher", output: 4 }),
				],
			}),
		);
		expect(income.perMinute).toMatchObject({ wood: 17, stone: 0, food: -2 });
	});

	it("measures coins over the last minute", () => {
		const income = new Income(definitions);
		for (let second = 0; second <= 120; second++) {
			const earned = second < 60 ? 0 : (second - 60) / 2;
			income.add(
				snapshot({
					tick: second * 10,
					players: [player({ coinsEarned: Math.floor(earned) }), player()],
				}),
			);
		}
		expect(income.perMinute.coins).toBe(30);
	});
});
