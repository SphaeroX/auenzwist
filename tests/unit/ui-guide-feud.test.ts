/** Once the peace is over, the introduction calls for squads before it sends anybody to study. */
import { expect, it } from "vitest";
import type { MarketRight } from "../../src/sim/protocol";
import { Guide } from "../../src/ui/guide";
import { researchSnapshot } from "../support/research-state";
import { building, castles, createMap, squad } from "../support/state";

const right: MarketRight = {
	owner: null,
	claimant: null,
	progress: 0,
	isContested: false,
};
const buildings = [
	...castles,
	...(["woodcutter", "fisher", "house", "barracks"] as const).map((kind, i) =>
		building({ id: 20 + i, kind }),
	),
];

function topicWith(isOpen: boolean, squads: number, figures = 12) {
	const guide = new Guide(createMap());
	guide.update(
		researchSnapshot(
			{ hasDesk: false },
			{
				buildings,
				squads: Array.from({ length: squads }, (_, id) =>
					squad({ id, figures }),
				),
				rights: { isOpen, markets: [right, right, right], held: [0, 0] },
			},
		),
	);
	return guide.topic;
}

it("advises on research while the peace lasts", () => {
	expect(topicWith(false, 1)).toBe("scriptorium");
});

it("advises on the army first once the peace is over", () => {
	expect(topicWith(true, 1)).toBe("army");
	expect(topicWith(true, 1, 4)).toBe("refill");
});

it("comes back to research when enough squads stand", () => {
	expect(topicWith(true, 5)).toBe("scriptorium");
});
