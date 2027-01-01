/** Outwalls, hoardings, outworks and garrisons for tests. Numbers as in the simulation. */
import type {
	Bastions,
	Garrison,
	Outwork,
	WallPartRules,
} from "../../src/sim/protocol";
import { goods } from "./state";

export const outwallRules: WallPartRules = {
	cost: goods({ stone: 14 }),
	hp: 900,
	buildTicks: 40,
	heightMeters: 2.5,
	hasCrown: false,
};

export const bastions = (part: Partial<Bastions> = {}): Bastions => ({
	outwall: outwallRules,
	hoarding: { cost: goods({ wood: 10 }), buildTicks: 80 },
	outwork: { cost: goods({ wood: 30, stone: 120 }), buildTicks: 250 },
	leastMen: 4,
	hoardings: new Map(),
	outworks: [],
	garrisons: [],
	...part,
});

export const outwork = (part: Partial<Outwork> = {}): Outwork => ({
	owner: 0,
	line: 7,
	buildTicks: null,
	hasBuilders: false,
	...part,
});

export const garrison = (part: Partial<Garrison> = {}): Garrison => ({
	owner: 0,
	squad: 60,
	kind: "spearman",
	men: 12,
	hp: 12 * 60,
	manHp: 60,
	answer: "ok",
	...part,
});
