/** Camps, rings and hands on gear for tests of the interface. Numbers as in the simulation. */
import {
	CASTLE_SIDES,
	type Campaign,
	type CastleSide,
	type Ring,
} from "../../src/sim/protocol";
import { goods } from "./state";

export const ring = (
	sides: readonly CastleSide[] = [],
	part: Partial<Ring> = {},
): Ring => ({
	sides: Object.fromEntries(
		CASTLE_SIDES.map((side) => [side, sides.includes(side)]),
	) as Ring["sides"],
	heldTicks: null,
	isClosed: false,
	...part,
});
export const closed = () =>
	ring(CASTLE_SIDES, { heldTicks: 50, isClosed: true });

export const campaign = (part: Partial<Campaign> = {}): Campaign => ({
	closingTicks: 50,
	own: ring(),
	foe: ring(),
	camp: null,
	mostHands: 24,
	definition: {
		kind: "camp",
		size: 2,
		cost: goods({ wood: 40 }),
		buildSeconds: 20,
		workers: 0,
		hp: 400,
		housing: 0,
		storage: 0,
		produces: null,
		perMinute: 0,
	},
	hands: new Map(),
	...part,
});
