/** The market tells how much iron the other side bought there; the computer reads the same. */
import { expect, it } from "vitest";
import { Match } from "../../src/ui/match";
import { marketPanel } from "../../src/ui/parts/market-panel";
import { textOf } from "../../src/ui/vdom";
import { FakeSim, FakeWorld } from "../support/fakes";
import { createMap } from "../support/state";
import { tradeDefinitions, tradeSnapshot } from "../support/trade-state";

function shown(boughtIron?: readonly [number, number]): string {
	const sim = new FakeSim();
	const match = new Match({
		sim,
		world: new FakeWorld(),
		map: createMap(),
		definitions: tradeDefinitions,
		guide: false,
		now: () => 0,
	});
	sim.send({ ...tradeSnapshot({}), ...(boughtIron && { boughtIron }) });
	const panel = marketPanel(match);
	if (!panel) throw new Error("no window");
	return textOf(panel);
}

it("names the iron of the other side, not the own", () => {
	expect(shown([90, 40])).toContain("Sturmhut hat hier 40 Eisen gekauft.");
	expect(shown([90, 40])).not.toContain("90 Eisen");
});

it("says nothing before the first purchase", () => {
	expect(shown([10, 0])).not.toContain("Eisen gekauft");
	expect(shown()).not.toContain("Eisen gekauft");
});
