/**
 * Keeps the warning "too little comes" calm. A workshop with too little input works off each
 * load and then waits again, so its own state changes every few seconds.
 */
import {
	HUMAN,
	type LackState,
	type Snapshot,
	TICKS_PER_SECOND,
} from "../sim/protocol";

/** So long the warning stays after the last bad moment. */
const CALM_TICKS = 90 * TICKS_PER_SECOND;
/** With enough on its way a workshop only waits for its first load, at most so long. */
const PATIENCE_TICKS = 180 * TICKS_PER_SECOND;
/** Share of the need that counts as enough: the need is told for the shortest pauses. */
const ENOUGH = 0.6;

interface Memory {
	lack: LackState;
	/** Begin of the waiting that goes on, `null` while the workshop runs. */
	since: number | null;
	/** The last moment that was worth a word. */
	badAt: number | null;
}

export class LackMemory {
	/** By workshop. */
	private readonly memories = new Map<number, Memory>();

	/** The same snapshot with the lacks that are worth a word. */
	settle(snapshot: Snapshot): Snapshot {
		const { trade, tick, buildings } = snapshot;
		const own = trade?.players[HUMAN];
		if (!trade || !own) return snapshot;
		const isLittle = ({ cause }: LackState) => cause === "tooLittle";
		const others = own.lacks.filter((lack) => !isLittle(lack));
		for (const [id, memory] of this.memories) {
			const waits = own.lacks.some(({ stalled }) => stalled === id);
			if (!waits) memory.since = null;
			const shop = buildings.find((building) => building.id === id);
			const isWorking = shop?.stall === "none" || shop?.stall === "noMaterial";
			const hasOther = others.some(({ stalled }) => stalled === id);
			if (!isWorking || hasOther) this.memories.delete(id);
		}
		for (const lack of own.lacks.filter(isLittle)) this.remember(lack, tick);
		const told: LackState[] = [];
		for (const [id, { lack, since, badAt }] of this.memories) {
			if (badAt !== null && tick - badAt <= CALM_TICKS) told.push(lack);
			else if (since === null) this.memories.delete(id);
		}
		const lacks = [...others, ...told];
		const players = trade.players.map((trader, player) =>
			player === HUMAN ? { ...trader, lacks } : trader,
		);
		return { ...snapshot, trade: { ...trade, players } };
	}

	private remember(lack: LackState, tick: number): void {
		const before = this.memories.get(lack.stalled);
		const since = before?.since ?? tick;
		const isBad =
			lack.supply < lack.need * ENOUGH || tick - since >= PATIENCE_TICKS;
		const badAt = isBad ? tick : (before?.badAt ?? null);
		this.memories.set(lack.stalled, { lack, since, badAt });
	}
}
