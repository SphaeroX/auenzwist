/** The advice about the markets must not push aside what keeps the castle standing. */
import { describe, expect, it } from "vitest";
import type { MarketRight, Snapshot } from "../../src/sim/protocol";
import { Guide } from "../../src/ui/guide";
import {
	building,
	castles,
	createMap,
	snapshot,
	squad,
} from "../support/state";

const right = (owner: number | null): MarketRight => ({
	owner,
	claimant: null,
	progress: 0,
	isContested: false,
});
const settled = snapshot({
	buildings: [
		...castles,
		...(["woodcutter", "fisher", "house", "barracks"] as const).map((kind, i) =>
			building({ id: 20 + i, kind }),
		),
	],
});

function told() {
	const guide = new Guide(createMap());
	const at = (
		tick: number,
		squads: number,
		{ isOpen = true, owner = null as number | null, food = 100 } = {},
	) => {
		const [own, other] = settled.players;
		if (!own || !other) throw new Error("two players expected");
		const state: Snapshot = {
			...settled,
			tick,
			players: [{ ...own, goods: { ...own.goods, food } }, other],
			squads: Array.from({ length: squads }, (_, id) => squad({ id })),
			rights: {
				isOpen,
				markets: [right(owner), right(null), right(null)],
				held: [0, 0],
			},
		};
		guide.update(state);
		return guide.topic;
	};
	return at;
}

describe("the advice about the markets", () => {
	it("waits until an army stands and then has its two minutes", () => {
		const at = told();
		expect(at(10, 1, { isOpen: false })).toBe("army");
		expect(at(11, 1)).toBe("army");
		expect(at(3000, 4)).toBe("army");
		expect(at(3001, 5)).toBe("rights");
		expect(at(3001 + 1199, 5)).toBe("rights");
		expect(at(3001 + 1200, 5)).toBe("enemy");
	});

	it("comes at once if the army stands already", () => {
		const at = told();
		at(10, 5, { isOpen: false });
		expect(at(11, 5)).toBe("rights");
	});

	it("gives way to hunger and to a beaten army", () => {
		const at = told();
		at(10, 5, { isOpen: false });
		expect(at(11, 5, { food: 0 })).toBe("hunger");
		expect(at(12, 5)).toBe("rights");
		expect(at(13, 1)).toBe("army");
	});

	it("is not needed any more after the first own right", () => {
		const at = told();
		at(10, 1, { isOpen: false });
		expect(at(11, 1, { owner: 0 })).toBe("army");
		expect(at(12, 5)).toBe("enemy");
	});
});
