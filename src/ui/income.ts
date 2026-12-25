import {
	type BuildingKind,
	type Definitions,
	type Good,
	type Goods,
	HUMAN,
	type Snapshot,
	TICKS_PER_SECOND,
} from "../sim/protocol";

const MINUTE = 60 * TICKS_PER_SECOND;
const SAMPLE = 5 * TICKS_PER_SECOND;

/** Change of the own goods per minute, without what is spent on orders. */
export class Income {
	perMinute: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
	private readonly products: Map<BuildingKind, Good | null>;
	private coins: { tick: number; earned: number }[] = [];

	constructor(definitions: Definitions) {
		this.products = new Map(
			definitions.buildings.map(({ kind, produces }) => [kind, produces]),
		);
	}

	add(snapshot: Snapshot): void {
		const player = snapshot.players[HUMAN];
		if (!player) return;
		const sums: Goods = {
			wood: 0,
			stone: 0,
			iron: 0,
			food: -player.foodUse,
			coins: this.coinsPerMinute(snapshot.tick, player.coinsEarned),
		};
		for (const { owner, kind, output } of snapshot.buildings) {
			const good = this.products.get(kind);
			if (owner === HUMAN && good) sums[good] += output;
		}
		this.perMinute = sums;
	}

	private coinsPerMinute(tick: number, earned: number): number {
		const last = this.coins.at(-1);
		if (!last || tick - last.tick >= SAMPLE) this.coins.push({ tick, earned });
		while (tick - (this.coins[1]?.tick ?? tick) >= MINUTE) this.coins.shift();
		const first = this.coins[0];
		if (!first || tick === first.tick) return 0;
		const span = Math.max(tick - first.tick, MINUTE);
		return Math.round(((earned - first.earned) * MINUTE) / span);
	}
}
