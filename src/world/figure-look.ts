/** Which movement a figure shows and how far it is. */

import { ACTIVITIES, TICKS_PER_SECOND, TROOPS } from "../sim/protocol";
import type { FigureKind } from "./figure-models";
import type { Clip } from "./skeleton";

/** Tiles per cycle of two steps. */
const STRIDE = 0.36;

const SECONDS: Record<Clip, number> = {
	stand: 5,
	walk: 0,
	work: 1.5,
	carry: 0,
	carryStand: 4,
	spearStand: 5,
	spearWalk: 0,
	spearFight: 1.3,
	bowStand: 5,
	bowWalk: 0,
	shoot: 2.4,
	swordStand: 5,
	swordWalk: 0,
	swordFight: 1.2,
	fall: 0,
};

const [, WALK, WORK, FIGHT, SHOOT] = ACTIVITIES.map((_, index) => index);

export function kindOfTroop(troop: number): FigureKind {
	return TROOPS[troop] ?? "civilian";
}

const WALKS: Record<FigureKind, Clip> = {
	civilian: "walk",
	spearman: "spearWalk",
	archer: "bowWalk",
	footKnight: "swordWalk",
};
const STANDS: Record<FigureKind, Clip> = {
	civilian: "stand",
	spearman: "spearStand",
	archer: "bowStand",
	footKnight: "swordStand",
};
const FIGHTS: Record<FigureKind, Clip> = {
	civilian: "work",
	spearman: "spearFight",
	archer: "swordFight",
	footKnight: "swordFight",
};

/** `activity` is an index of `ACTIVITIES`. */
export function clipOf(
	kind: FigureKind,
	activity: number,
	carrying: boolean,
): Clip {
	switch (activity) {
		case WALK:
			return carrying ? "carry" : WALKS[kind];
		case WORK:
			return "work";
		case FIGHT:
			return FIGHTS[kind];
		case SHOOT:
			return kind === "archer" ? "shoot" : FIGHTS[kind];
		default:
			return carrying ? "carryStand" : STANDS[kind];
	}
}

/**
 * Share of the movement in [0, 1). Steps follow the way, everything else the time of the
 * simulation, so that a pause stops it.
 */
export function cycleOf(
	clip: Clip,
	walked: number,
	tick: number,
	id: number,
): number {
	const seconds = SECONDS[clip];
	const phase = (id * 0.618) % 1;
	const cycles =
		seconds === 0 ? walked / STRIDE : tick / TICKS_PER_SECOND / seconds;
	return (cycles + phase) % 1;
}
