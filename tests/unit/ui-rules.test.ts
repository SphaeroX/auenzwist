import { describe, expect, it } from "vitest";
import { MOOD_FLAGS } from "../../src/sim/protocol";
import {
	buildBlock,
	costText,
	formationBlock,
	missingGoods,
	moodReasons,
	moraleLevel,
	trainBlock,
} from "../../src/ui/rules";
import { building, definitions, goods, player } from "../support/state";

const barracks = definitions.buildings.find((b) => b.kind === "barracks");
if (!barracks) throw new Error("no barracks");
const knight = definitions.troops[2];
if (!knight) throw new Error("no knight");

describe("costs and reasons", () => {
	it("names costs in words", () => {
		expect(costText(goods({ wood: 80, stone: 40 }))).toBe("80 Holz, 40 Stein");
		expect(costText(goods())).toBe("kostenlos");
	});

	it("says exactly what is missing for a building", () => {
		const poor = player({ goods: goods({ wood: 70, stone: 10 }) });
		expect(missingGoods(poor.goods, barracks.cost)).toEqual(
			goods({ wood: 10, stone: 50 }),
		);
		expect(buildBlock(barracks, poor)).toBe("Es fehlen 10 Holz, 50 Stein");
		const almost = player({ goods: goods({ wood: 79, stone: 60 }) });
		expect(buildBlock(barracks, almost)).toBe("Es fehlt 1 Holz");
		expect(buildBlock(barracks, player())).toBeNull();
	});

	it("says why a troop cannot be trained", () => {
		const place = building({ kind: "barracks", stall: "none" });
		const rich = player({ goods: goods({ iron: 40 }), freeWorkers: 12 });
		expect(trainBlock(knight, rich, place)).toBeNull();
		expect(trainBlock(knight, player(), place)).toBe("Es fehlen 40 Eisen");
		expect(trainBlock(knight, { ...rich, freeWorkers: 11 }, place)).toBe(
			"Es fehlt ein freier Bewohner",
		);
		expect(trainBlock(knight, { ...rich, freeWorkers: 9 }, place)).toBe(
			"Es fehlen 3 freie Bewohner",
		);
		expect(trainBlock(knight, rich, { ...place, progress: 0.4 })).toBe(
			"Das Gebäude ist noch im Bau.",
		);
	});

	it("keeps archers in line", () => {
		expect(formationBlock("archer", "wedge")).toBe(
			"Bogenschützen stehen nur in Linie.",
		);
		expect(formationBlock("archer", "line")).toBeNull();
		expect(formationBlock("spearman", "shieldWall")).toBeNull();
	});
});

describe("mood and morale", () => {
	it("lists the reasons, good and bad", () => {
		expect(moodReasons(MOOD_FLAGS.tavern | MOOD_FLAGS.crowded)).toEqual([
			{ text: "Die Schenke ist offen", good: true },
			{ text: "Die Häuser sind zu eng", good: false },
		]);
	});

	it("names morale by the agreed steps", () => {
		expect([70, 69, 40, 39, 20, 19].map(moraleLevel)).toEqual([
			"firm",
			"uneasy",
			"uneasy",
			"wavering",
			"wavering",
			"fleeing",
		]);
	});
});
