import { describe, expect, it } from "vitest";
import { Guide } from "../../src/ui/guide";
import {
	building,
	castles,
	createMap,
	snapshot,
	squad,
} from "../support/state";

const map = createMap();
const withBuildings = (...list: Parameters<typeof building>[0][]) =>
	snapshot({
		buildings: [
			...castles,
			...list.map((part, i) => building({ id: 20 + i, ...part })),
		],
	});

describe("Guide", () => {
	it("starts with the woodcutter and has six goals", () => {
		const guide = new Guide(map);
		expect([guide.current, guide.step, guide.total]).toEqual([
			"woodcutter",
			1,
			6,
		]);
	});

	it("checks goals off by the state of the match", () => {
		const guide = new Guide(map);
		guide.update(withBuildings({ kind: "woodcutter", progress: 0.9 }));
		expect(guide.current).toBe("woodcutter");
		guide.update(withBuildings({ kind: "woodcutter" }));
		expect(guide.current).toBe("food");
		guide.update(withBuildings({ kind: "garden" }));
		expect(guide.current).toBe("house");
	});

	it("does not count the buildings of the opponent", () => {
		const guide = new Guide(map);
		guide.update(withBuildings({ kind: "woodcutter", owner: 1 }));
		expect(guide.current).toBe("woodcutter");
	});

	it("skips goals that were reached early and keeps them when lost", () => {
		const guide = new Guide(map);
		guide.update(withBuildings({ kind: "house" }));
		guide.update(withBuildings({ kind: "woodcutter" }, { kind: "fisher" }));
		expect(guide.current).toBe("barracks");
	});

	it("sends the player to the attack only with an army", () => {
		const guide = new Guide(map);
		const all = withBuildings(
			{ kind: "woodcutter" },
			{ kind: "fisher" },
			{ kind: "house" },
			{ kind: "barracks" },
		);
		const army = (count: number) => ({
			...all,
			squads: Array.from({ length: count }, (_, id) => squad({ id })),
		});
		guide.update(army(1));
		expect([guide.topic, guide.squads]).toEqual(["army", 1]);
		guide.update(army(4));
		expect(guide.topic).toBe("army");
		guide.update(army(5));
		expect(guide.topic).toBe("enemy");
		// Losses on the way do not call the army back at once.
		guide.update(army(3));
		expect(guide.topic).toBe("enemy");
		guide.update(army(2));
		expect(guide.topic).toBe("army");
	});

	it("ends when a squad stands before the castle of the opponent", () => {
		const guide = new Guide(map);
		const all = withBuildings(
			{ kind: "woodcutter" },
			{ kind: "fisher" },
			{ kind: "house" },
			{ kind: "barracks" },
		);
		guide.update({ ...all, squads: [squad()] });
		expect(guide.current).toBe("enemy");
		guide.update({ ...all, squads: [squad({ x: 76, y: 38 })] });
		expect(guide.current).toBeNull();
	});

	it("speaks of the empty larder before it calls for more soldiers", () => {
		const guide = new Guide(map);
		const all = withBuildings(
			{ kind: "woodcutter" },
			{ kind: "fisher" },
			{ kind: "house" },
			{ kind: "barracks" },
		);
		const [own, other] = all.players;
		if (!own || !other) throw new Error("two players expected");
		const hungry = {
			...all,
			players: [{ ...own, goods: { ...own.goods, food: 0 } }, other],
			squads: [squad()],
		};
		guide.update(hungry);
		expect(guide.topic).toBe("hunger");
		guide.update({ ...all, squads: [squad()] });
		expect(guide.topic).toBe("army");
	});
});
