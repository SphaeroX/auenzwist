import { GOODS, type Goods, type TroopDefinition } from "./protocol";

/** What it costs to fill up a squad with `figures` living men, equal to the simulation. */
export function refillCost(
	troop: Pick<TroopDefinition, "cost" | "figures">,
	figures: number,
): Goods {
	const cost: Partial<Goods> = {};
	for (const good of GOODS) {
		const whole = troop.cost[good];
		cost[good] = whole - Math.floor((whole * figures) / troop.figures);
	}
	return cost as Goods;
}
