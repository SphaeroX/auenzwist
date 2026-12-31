import {
	type Definitions,
	type Good,
	type Goods,
	HUMAN,
	type Snapshot,
	type StandingKind,
	TICKS_PER_SECOND,
	WARES,
	type Ware,
	type WorkDefinition,
} from "../sim/protocol";

const MINUTE = 60 * TICKS_PER_SECOND;
const SAMPLE = 5 * TICKS_PER_SECOND;

const nothing = (): Record<Ware, number> =>
	Object.fromEntries(WARES.map((ware) => [ware, 0])) as Record<Ware, number>;

/** Change of the own goods per minute, without what is spent on orders. */
export class Income {
	perMinute: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
	/** The same for everything that lies in a store. */
	ofWares = nothing();
	private readonly works: Map<StandingKind, WorkDefinition>;
	private bread: { tick: number; stock: number }[] = [];
	private readonly products: Map<StandingKind, Good | null>;
	private coins: { tick: number; earned: number }[] = [];

	constructor(definitions: Definitions) {
		this.products = new Map(
			definitions.buildings.map(({ kind, produces }) => [kind, produces]),
		);
		this.works = new Map(
			definitions.works?.buildings.map((work) => [work.kind, work]),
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
		const wares = this.turnOver(snapshot);
		// The bread is part of the food; it is baked and eaten there.
		sums.food += wares.bread;
		for (const good of ["wood", "stone", "iron", "coins"] as const) {
			sums[good] += wares[good];
		}
		this.perMinute = sums;
		this.ofWares = { ...wares, ...sums, bread: this.breadPerMinute(snapshot) };
	}

	/** What workshops make and use up. */
	private turnOver({ buildings, trade }: Snapshot): Record<Ware, number> {
		const wares = nothing();
		for (const { id, owner, kind, output } of buildings) {
			const work = this.works.get(kind);
			if (owner !== HUMAN || !work) continue;
			const made = trade?.sites.get(id)?.makes ?? work.produces;
			if (made) wares[made] += output;
			if (work.input && work.load > 0) {
				wares[work.input.ware] -= (output * work.input.amount) / work.load;
			}
		}
		for (const ware of WARES) wares[ware] = Math.round(wares[ware]);
		return wares;
	}

	/** Nobody tells how much of the food that is eaten is bread; only the store knows. */
	private breadPerMinute({ tick, trade }: Snapshot): number {
		const stock = trade?.players[HUMAN]?.stock.bread ?? 0;
		const last = this.bread.at(-1);
		if (!last || tick - last.tick >= SAMPLE) this.bread.push({ tick, stock });
		while (tick - (this.bread[1]?.tick ?? tick) >= MINUTE) this.bread.shift();
		const first = this.bread[0];
		if (!first || tick === first.tick) return 0;
		const span = Math.max(tick - first.tick, MINUTE);
		return Math.round(((stock - first.stock) * MINUTE) / span);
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
