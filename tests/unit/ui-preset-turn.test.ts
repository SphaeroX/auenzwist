/** A preset that turns round before the player has named a limit. Board: `DeskPreset`. */
import { expect, it } from "vitest";
import type { Preset } from "../../src/sim/protocol";
import { newPreset } from "../../src/ui/trade-rights";

const prices = { buy: [10, 11, 12], sell: [6, 5, 4], raft: 8 };
const turned = (isSale: boolean, stock: number, old: Preset) =>
	newPreset(prices, isSale, stock, old).stock;

it("rounds the limit of now anew, so that nothing is bought by the mere choice", () => {
	const sale = newPreset(prices, true, 234, null);
	expect(sale.stock).toBe(240);
	expect(turned(false, 234, sale)).toBe(230);
	const purchase = newPreset(prices, false, 234, null);
	expect(purchase.stock).toBe(230);
	expect(turned(true, 234, purchase)).toBe(240);
});

it("keeps a limit that the player has named", () => {
	const named: Preset = { isSale: true, steps: 0, stock: 100 };
	expect(turned(false, 234, named)).toBe(100);
	expect(turned(false, 3, named)).toBe(100);
});
