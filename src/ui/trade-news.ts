/** Notices what the simulation has no event for: chains that stand still and rafts under way. */
import { t } from "../i18n";
import {
	type Definitions,
	HUMAN,
	type RaftState,
	type Snapshot,
	TICKS_PER_SECOND,
} from "../sim/protocol";
import { formatNumber } from "./format";
import type { News } from "./news";
import { goodsView } from "./trade";

/** A short pause between two loads is no news. */
const PATIENCE_TICKS = 30 * TICKS_PER_SECOND;

export class TradeNews {
	/** Since when each chain stands still. */
	private readonly since = new Map<string, number>();
	private readonly told = new Set<string>();
	private rafts: readonly RaftState[] | null = null;

	constructor(
		private readonly news: News,
		private readonly definitions: Definitions,
	) {}

	add(snapshot: Snapshot, now: number): void {
		if (!snapshot.trade) return;
		this.tellShortage(snapshot, now);
		this.tellRafts(snapshot.trade.rafts, now);
	}

	private tellShortage(snapshot: Snapshot, now: number): void {
		for (const chain of goodsView(snapshot)?.chains ?? []) {
			const { id, sentence, stalled, cause } = chain;
			if (!sentence || !stalled || cause === "underConstruction") {
				this.since.delete(id);
				this.told.delete(id);
				continue;
			}
			const since = this.since.get(id) ?? snapshot.tick;
			this.since.set(id, since);
			const isNews = snapshot.tick - since >= PATIENCE_TICKS;
			if (!isNews || this.told.has(id)) continue;
			this.told.add(id);
			const place = { x: stalled.x + 1, y: stalled.y + 1 };
			this.news.tellNowAndThen("warning", sentence, { place, now });
		}
	}

	private tellRafts(all: readonly RaftState[], now: number): void {
		const before = this.rafts;
		const own = all.filter(({ owner }) => owner === HUMAN);
		this.rafts = own;
		if (!before) return;
		const isIn = (rafts: readonly RaftState[], id: number) =>
			rafts.some((raft) => raft.id === id);
		const arrived = before.filter(({ id }) => !isIn(own, id));
		const left = own.find(({ id }) => !isIn(before, id));
		if (left) {
			const place = { x: left.x, y: left.y };
			this.news.tellNowAndThen("info", t("news.raftLeft"), { place, now });
		}
		const coins = arrived.reduce((sum, raft) => sum + this.revenue(raft), 0);
		if (coins > 0) {
			const text = t("news.raftSold", { amount: formatNumber(coins) });
			this.news.tellNowAndThen("success", text, { place: null, now });
		}
	}

	private revenue({ ware, amount }: RaftState): number {
		const { works } = this.definitions;
		return works ? (amount / works.lot) * (works.prices[ware]?.raft ?? 0) : 0;
	}
}
