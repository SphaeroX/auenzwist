/** The castle may grow; nothing in the interface relies on its edge length. */
import { describe, expect, it } from "vitest";
import { startZoom } from "../../src/ui/camera";
import { Guide } from "../../src/ui/guide";
import { Match } from "../../src/ui/match";
import { footprint } from "../../src/ui/minimap";
import { wallDistance } from "../../src/ui/wall";
import { FakeSim, FakeWorld } from "../support/fakes";
import {
	building,
	castles,
	createMap,
	definitions,
	snapshot,
	squad,
} from "../support/state";

const withCastle = (size: number) => ({
	...definitions,
	buildings: definitions.buildings.map((definition) =>
		definition.kind === "castle" ? { ...definition, size } : definition,
	),
});

describe("size of the castle", () => {
	it("measures from the wall", () => {
		const castle = building({ kind: "castle", x: 10, y: 60 });
		expect(wallDistance(castle, 8, 14, 64)).toBe(0);
		expect(wallDistance(castle, 8, 21, 72)).toBe(5);
		expect(wallDistance(castle, 4, 10, 57)).toBe(3);
	});

	it("shows on the map in its true size, with a small rim", () => {
		const size = { width: 96, height: 96 };
		const draw = (edge: number) => footprint(size, 960, { x: 10, y: 60 }, edge);
		expect(draw(4)).toEqual({ x: 98, y: 598, size: 44 });
		expect(draw(8)).toEqual({ x: 98, y: 598, size: 84 });
	});

	it.each([4, 8])("tells an assault at every corner of %i tiles", (size) => {
		const sim = new FakeSim();
		const match = new Match({
			sim,
			world: new FakeWorld(),
			map: createMap(),
			definitions: withCastle(size),
			guide: false,
			now: () => 0,
		});
		const attack = (x: number, y: number) => {
			match.news.close();
			sim.send(
				snapshot({
					events: [{ kind: "underAttack", owner: 0, x, y, a: 0 }],
				}),
			);
			return match.news.current(0)?.text;
		};
		const { x = 0, y = 0 } = castles[0] ?? {};
		expect(attack(x - 1, y - 1)).toBe("Deine Marktburg wird bestürmt.");
		expect(attack(x + size + 1, y + size + 1)).toBe(
			"Deine Marktburg wird bestürmt.",
		);
		expect(attack(x + size + 8, y)).toBe("Sturmhut greift an.");
		expect(attack(x + size + 16, y)).toBe("Deine Trupps stehen im Kampf.");
	});

	it.each([4, 8])("ends the guide on all sides of %i tiles", (size) => {
		const { x = 0, y = 0 } = castles[1] ?? {};
		const done = (at: { x: number; y: number }) => {
			const guide = new Guide(createMap(), size);
			const kinds = ["woodcutter", "fisher", "house", "barracks"] as const;
			guide.update(
				snapshot({
					buildings: kinds.map((kind, id) => building({ id, kind })),
					squads: [squad(at)],
				}),
			);
			return guide.current === null;
		};
		expect(done({ x: x - 11, y })).toBe(true);
		expect(done({ x: x + size, y: y + size + 11 })).toBe(true);
		expect(done({ x: x - 13, y })).toBe(false);
	});

	it("begins farther away from a larger castle", () => {
		expect(startZoom(4)).toBeCloseTo(-0.15);
		expect(startZoom(8)).toBeLessThan(startZoom(4));
	});
});

describe("guide after the first losses", () => {
	const guide = () => new Guide(createMap(), 4);
	const state = (...squads: Parameters<typeof squad>[0][]) =>
		snapshot({
			buildings: (["woodcutter", "fisher", "house", "barracks"] as const).map(
				(kind, id) => building({ id, kind }),
			),
			squads: squads.map((part, id) => squad({ id, ...part })),
		});

	it("explains filling up while a squad has lost many men", () => {
		const it = guide();
		it.update(state({ figures: 11 }));
		expect(it.topic).toBe("army");
		it.update(state({}, { figures: 7 }));
		expect(it.topic).toBe("refill");
		it.update(
			state({}, { figures: 7, refill: { progress: 0, waitsFor: null } }),
		);
		expect(it.topic).toBe("army");
	});

	it("does not hold back an army on its march", () => {
		const it = guide();
		it.update(state({}, {}, {}, {}, { figures: 4 }));
		expect(it.topic).toBe("enemy");
	});
});
