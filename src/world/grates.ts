/** Portcullises on their way down and at rest, of both sides. Drawn by `wall-view.ts`. */
import type { Strongholds, WallPiece } from "../sim/protocol";
import { GRATE_FALL, type WallModelName } from "./wall-models";

/** Steps that a portcullis still rests, key = id of its gate. */
export type Rests = ReadonlyMap<number, number>;

export interface GrateLook {
	gate: WallModelName;
	grate: WallModelName;
	/** Metres below its lowest place, so less than 0 while it falls. */
	sunk: number;
}

export function restsOf({ gates, hostileRests }: Strongholds): Rests {
	const own = [...gates].map(([id, { rest }]) => [id, rest] as const);
	return new Map([...own, ...(hostileRests ?? [])]);
}

/** Ids of the gates that fell between two snapshots. `null`: nothing is known yet. */
export function justFallen(before: Rests | null, next: Rests): number[] {
	// After loading it rests already.
	if (!before) return [];
	return [...next]
		.filter(([id, rest]) => rest > (before.get(id) ?? 0))
		.map(([id]) => id);
}

/**
 * What to draw for a gate instead of itself. `share`: of the time of the fall, `null` after it.
 * `isDown`: nobody has opened it since.
 */
export function grateAt(
	{ part, state }: Pick<WallPiece, "part" | "state">,
	share: number | null,
	isDown: boolean,
): GrateLook | null {
	if (part !== "gate" && part !== "palisadeGate") return null;
	const isWooden = part === "palisadeGate";
	const grate = isWooden ? "palisadeGrate" : "grate";
	if (share !== null) {
		const gate = isWooden ? "palisadeGateOpen" : "gateBare";
		return { gate, grate, sunk: -GRATE_FALL * (1 - share * share) };
	}
	// A shut gate of stone has its own.
	return isWooden && isDown && state === "shut"
		? { gate: "palisadeGateShut", grate, sunk: 0 }
		: null;
}
