/**
 * The question before tearing down an outwork or hoardings under construction names the coins
 * that paid for them. Where the shares come from: `tests/sim/research_shown_refund.rs`.
 */
import { expect, it } from "vitest";
import type { Bastions, Goods, WallPiece } from "../../src/sim/protocol";
import { Match } from "../../src/ui/match";
import { dialog } from "../../src/ui/parts/dialogs";
import type { KeySettings } from "../../src/ui/settings";
import { textOf } from "../../src/ui/vdom";
import { bastions, outwork } from "../support/bastion-state";
import { researchDefinitions, researchState } from "../support/research-state";
import { FakeSiegeSim, SiegeWorld } from "../support/siege-fakes";
import { createMap, goods } from "../support/state";
import { tradeSnapshot } from "../support/trade-state";
import { piece, row, wallsOf } from "../support/wall-fakes";

function question(
	pieces: WallPiece[],
	own: Partial<Bastions>,
	shares: [number, Goods][],
): string {
	const sim = new FakeSiegeSim();
	const match = new Match({
		sim,
		world: new SiegeWorld(),
		map: createMap(),
		definitions: researchDefinitions,
		guide: false,
		now: () => 0,
	});
	sim.send({
		...tradeSnapshot({}),
		research: researchState({}),
		bastions: bastions(own),
		tradeRights: {
			presets: {} as never,
			exchange: { isOn: true, perThousand: { wood: 1120, stone: 1820 } },
			pile: 60,
			staples: new Map(),
			shares: new Map(shares),
		},
	});
	sim.changeWalls(wallsOf({ pieces }));
	match.dialog = { type: "demolish", id: pieces[1]?.id ?? 0 };
	const shown = dialog(match, {} as KeySettings);
	if (!shown) throw new Error("no question");
	return textOf(shown).replaceAll("\u00a0", " ");
}

it("names the coins of an outwork that is being built", () => {
	const block = [0, 1, 2, 3].map((i) =>
		piece({
			id: 300 + i,
			line: 7,
			x: 30 + (i % 2),
			y: 40 + (i >> 1),
			isUp: false,
		}),
	);
	const text = question(block, { outworks: [outwork({ buildTicks: 90 })] }, [
		[300, goods({ wood: 20, stone: 70, coins: 151 })],
	]);
	expect(text).toContain("10 Holz, 50 Stein und 151 Münzen");
});

it("names the coins of hoardings that are being built", () => {
	const wall = row();
	const hung = new Map(
		wall.map(({ id }) => [id, { readyTicks: 9, burnTicks: 0 }]),
	);
	const text = question(wall, { hoardings: hung }, [
		[200, goods({ wood: 10, coins: 12 })],
		[201, goods({ wood: 6, coins: 7 })],
	]);
	// Five hoardings for 50 wood, 16 of it paid with coins; half of 5 x 28 stone.
	expect(text).toContain("34 Holz, 70 Stein und 19 Münzen");
});
