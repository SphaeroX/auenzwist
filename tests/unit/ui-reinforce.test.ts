import { describe, expect, it } from "vitest";
import { mergeSteps, refillBlock, refillPrice } from "../../src/ui/reinforce";
import { building, definitions, goods, player, squad } from "../support/state";

const [spearman] = definitions.troops;
if (!spearman) throw new Error("no spearman");
const sizeOf = () => 2;
/** Its east wall stands at x 22. */
const barracks = building({ kind: "barracks", x: 20, y: 24 });
const block = (
	part: Parameters<typeof squad>[0],
	have = player(),
	homes = [barracks],
) => refillBlock(squad({ figures: 7, ...part }), spearman, have, homes, sizeOf);

describe("filling up", () => {
	it("costs the share of the missing men, added up over all squads", () => {
		const squads = [
			squad({ figures: 6 }),
			squad({ figures: 9 }),
			squad({ figures: 12 }),
		];
		expect(refillPrice(squads, definitions.troops)).toEqual(
			goods({ wood: 15, coins: 15 }),
		);
	});

	it("is possible at the castle or a finished barracks", () => {
		expect(block({ x: 29, y: 25 })).toBeNull();
		expect(block({ x: 29.1, y: 25 })).toBe(
			"Dafür muss der Trupp bei deiner Burg oder einem Waffenhaus stehen.",
		);
		const castle = building({ kind: "castle", x: 20, y: 24 });
		expect(block({}, player(), [castle])).toBeNull();
		for (const wrong of [
			{ ...barracks, progress: 0.9 },
			{ ...barracks, owner: 1 },
			{ ...barracks, kind: "house" as const },
		]) {
			expect(block({}, player(), [wrong])).not.toBeNull();
		}
	});

	it("needs a squad that lacks men and stands", () => {
		expect(block({ figures: 12 })).toBe("Dem Trupp fehlt niemand.");
		expect(block({ order: "move" })).toBe(
			"Der Trupp kämpft oder ist unterwegs.",
		);
		expect(block({ order: "hold" })).toBeNull();
	});

	it("starts when goods and people reach for the next man", () => {
		const poor = player({ goods: goods({ wood: 2, coins: 1 }) });
		// The eighth man costs 2 of each: 13 of 20 for eight men, 11 for seven.
		expect(block({}, poor)).toBe("Es fehlt 1 Münzen");
		const enough = player({ goods: goods({ wood: 2, coins: 2 }) });
		expect(block({}, enough)).toBeNull();
		expect(block({}, player({ freeWorkers: 0 }))).toBe(
			"Es fehlt ein freier Bewohner",
		);
	});
});

describe("merging", () => {
	const weak = (id: number, figures: number, part = {}) =>
		squad({ id, figures, ...part });

	it("fills the strongest first and takes from the weakest", () => {
		expect(mergeSteps([weak(1, 4), weak(2, 9)])).toEqual([{ a: 2, b: 1 }]);
		expect(mergeSteps([weak(1, 5), weak(2, 8), weak(3, 6)])).toEqual([
			{ a: 2, b: 1 },
			{ a: 3, b: 1 },
		]);
	});

	it("keeps the kinds apart and leaves full squads alone", () => {
		const archer = { kind: "archer" as const };
		expect(
			mergeSteps([
				weak(1, 4),
				weak(2, 5, archer),
				weak(3, 6),
				weak(4, 7, archer),
				weak(5, 12),
			]),
		).toEqual([
			{ a: 4, b: 2 },
			{ a: 3, b: 1 },
		]);
	});

	it("goes on with near squads if others are far away", () => {
		expect(mergeSteps([weak(1, 9, { x: 60 }), weak(2, 6), weak(3, 5)])).toEqual(
			[{ a: 2, b: 3 }],
		);
	});

	it("says why nothing can be merged", () => {
		expect(mergeSteps([weak(1, 5)])).toBe("squad.mergeNeedsTwo");
		expect(mergeSteps([weak(1, 5), weak(2, 5, { kind: "archer" })])).toBe(
			"reason.differentTroops",
		);
		expect(mergeSteps([weak(1, 5), weak(2, 12)])).toBe("squad.mergeNeedsWeak");
		expect(mergeSteps([weak(1, 5), weak(2, 5, { order: "retreat" })])).toBe(
			"reason.squadBusy",
		);
		expect(mergeSteps([weak(1, 5), weak(2, 5, { x: 28.1 })])).toBe(
			"reason.squadsTooFarApart",
		);
	});
});
