/** Which movement a figure shows and how far it is. */

import {
	ACTIVITIES,
	ALL_TROOPS,
	type FieldCraft,
	METERS_PER_TILE,
	TICKS_PER_SECOND,
} from "../sim/protocol";
import type { FigureKind } from "./figure-models";
import { GAITS, type Gait } from "./horse-skeleton";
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
	shieldStand: 5,
	shieldWalk: 0,
	shieldFight: 1.3,
	axeStand: 5,
	axeWalk: 0,
	axeFight: 1.6,
	rideStand: 5,
	rideWalk: 0,
	rideTrot: 0,
	rideCanter: 0,
	rideFight: 1.5,
	rideFall: 0,
	spearSet: 5,
};
const RIDES: Readonly<Record<Gait, Clip>> = {
	walk: "rideWalk",
	trot: "rideTrot",
	canter: "rideCanter",
};
const GAIT_OF: Partial<Record<Clip, Gait>> = {
	rideWalk: "walk",
	rideTrot: "trot",
	rideCanter: "canter",
};
/** Tiles per second from which on a horse trots and canters, and how firmly it keeps on. */
const TROT_FROM = 0.65;
const CANTER_FROM = 1.35;
const KEEPS = 0.12;

/** A horse stays in its gait as long as the pace only wavers. */
export function gaitOf(pace: number, before: Gait): Gait {
	const trot = TROT_FROM * (before === "walk" ? 1 + KEEPS : 1 - KEEPS);
	const canter = CANTER_FROM * (before === "canter" ? 1 - KEEPS : 1 + KEEPS);
	return pace >= canter ? "canter" : pace >= trot ? "trot" : "walk";
}

const [, WALK, WORK, FIGHT, SHOOT] = ACTIVITIES.map((_, index) => index);

export function kindOfTroop(troop: number): FigureKind {
	return ALL_TROOPS[troop] ?? "civilian";
}

const WALKS: Record<FigureKind, Clip> = {
	civilian: "walk",
	spearman: "spearWalk",
	archer: "bowWalk",
	footKnight: "swordWalk",
	sapper: "axeWalk",
	shieldBearer: "shieldWalk",
	mountedKnight: "rideWalk",
};
const STANDS: Record<FigureKind, Clip> = {
	civilian: "stand",
	spearman: "spearStand",
	archer: "bowStand",
	footKnight: "swordStand",
	sapper: "axeStand",
	shieldBearer: "shieldStand",
	mountedKnight: "rideStand",
};
const FIGHTS: Record<FigureKind, Clip> = {
	civilian: "work",
	spearman: "spearFight",
	archer: "swordFight",
	footKnight: "swordFight",
	sapper: "axeFight",
	shieldBearer: "shieldFight",
	mountedKnight: "rideFight",
};

/** `activity` is an index of `ACTIVITIES`. */
export function clipOf(
	kind: FigureKind,
	activity: number,
	carrying: boolean,
	gait: Gait = "walk",
	craft?: FieldCraft["state"],
): Clip {
	const isRider = kind === "mountedKnight";
	// The lance stays couched while the throng holds the horse up.
	const charges = isRider && craft === "charge";
	switch (activity) {
		case WALK:
			if (isRider) return RIDES[charges ? "canter" : gait];
			return carrying ? "carry" : WALKS[kind];
		case WORK:
			return isRider ? "rideStand" : "work";
		case FIGHT:
			return FIGHTS[kind];
		case SHOOT:
			return kind === "archer" ? "shoot" : FIGHTS[kind];
		default:
			if (charges) return RIDES.canter;
			if (kind === "spearman" && craft === "spears") return "spearSet";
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
	const gait = GAIT_OF[clip];
	const stride = gait ? GAITS[gait].stride / METERS_PER_TILE : STRIDE;
	const cycles =
		seconds === 0 ? walked / stride : tick / TICKS_PER_SECOND / seconds;
	return (cycles + phase) % 1;
}
