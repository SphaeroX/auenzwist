/** Heaps of fallen buildings: which ones lie there, and for how long. */

import type { BuildingKind, BuildingState } from "../sim/protocol";

/** A heap of a house sinks into the ground after this time. */
export const RUIN_MS = 60_000;

export interface Ruin {
	/** The building as it was last seen. */
	state: BuildingState;
	/** Edge length in tiles. */
	size: number;
	since: number;
	/** Stays until the end: the castle, and whatever lies about when it has fallen. */
	stays: boolean;
}

export class Ruins {
	private list: Ruin[] = [];

	constructor(private readonly sizeOf: (kind: BuildingKind) => number) {}

	get all(): readonly Ruin[] {
		return this.list;
	}

	fall(state: BuildingState, now: number): void {
		const isCastle = state.kind === "castle";
		// What was pulled down in good order leaves no ruin.
		if (state.hp >= state.maxHp && !isCastle) return;
		const stays = isCastle || this.list.some(({ stays }) => stays);
		this.list.push({ state, size: this.sizeOf(state.kind), since: now, stays });
		// The match is over; its picture does not change any more.
		if (isCastle) for (const ruin of this.list) ruin.stays = true;
	}

	/** Removes what sank or was built over. Returns true if there was any. */
	settle(buildings: readonly BuildingState[], now: number): boolean {
		const before = this.list.length;
		this.list = this.list.filter(({ state: { x, y }, size, since, stays }) => {
			if (!stays && now - since >= RUIN_MS) return false;
			return !buildings.some((other) => {
				const edge = this.sizeOf(other.kind);
				return (
					other.x < x + size &&
					x < other.x + edge &&
					other.y < y + size &&
					y < other.y + edge
				);
			});
		});
		return this.list.length < before;
	}
}
