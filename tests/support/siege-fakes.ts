/** Simulation and 3D view that also know a siege. Gear stands where a test puts it. */
import type {
	Command,
	Definitions,
	GearState,
	Reason,
	Siege,
	SiegeRules,
} from "../../src/sim/protocol";
import type { SiegePreview } from "../../src/world/view";
import { goods } from "./state";
import { FakeWallSim, WallWorld } from "./wall-fakes";
import { warDefinitions } from "./war-state";

/** The values of the simulation; `sim-siege.test.ts` holds them. */
export const siegeRules: SiegeRules = {
	gear: {
		ladder: { cost: goods({ wood: 10 }), work: 1500, hp: 100 },
		ram: { cost: goods({ wood: 90 }), work: 4500, hp: 600 },
		sling: { cost: goods({ wood: 80 }), work: 6000, hp: 300 },
		shelter: { cost: goods({ wood: 30 }), work: 2500, hp: 400 },
	},
	pitch: { cost: goods({ wood: 5, coins: 4 }), ticks: 150, restTicks: 100 },
	bees: {
		cost: goods({ food: 12 }),
		ticks: 120,
		restTicks: 200,
		reachMeters: 6,
	},
	postern: goods({ wood: 10, stone: 20 }),
	crewMin: 4,
	crewMost: 8,
	decayTicks: 600,
	raiseTicks: 30,
	climbTicks: 10,
	ram: { work: 240, hit: 200 },
	slingTicks: 200,
	slingHit: 300,
	slingNearMeters: 20,
	slingFarMeters: 48,
	throwMeters: 20,
	crownMeters: 6,
	stones: { ticks: 60, men: 3, harm: 40 },
	douseTicks: 30,
	douseMeters: 6,
};

export const siegeDefinitions = {
	...warDefinitions,
	siege: siegeRules,
} satisfies Definitions;

export const device = (part: Partial<GearState> = {}): GearState => ({
	id: 500,
	owner: 0,
	kind: "ram",
	squad: 60,
	x: 34.5,
	y: 46.5,
	hp: 480,
	workLeft: 0,
	crew: 8,
	work: 0,
	goal: null,
	side: "south",
	burnTicks: 0,
	push: 0,
	pushLimit: 240,
	climbers: 0,
	decaysInTicks: 600,
	isStung: false,
	isStanding: false,
	...part,
});

export const siegeOf = (part: Partial<Siege> = {}): Siege => ({
	gear: [],
	fires: [],
	swarms: [],
	stones: [],
	burningPieces: new Map(),
	dousing: [],
	posterns: new Set(),
	stoneSquads: new Set(),
	...part,
});

export class FakeSiegeSim extends FakeWallSim {
	siege = siegeOf();
	siegePlans: Command[] = [];
	siegeAnswer: (command: Command) => Reason = () => "ok";
	private siegeListener: ((siege: Siege) => void) | null = null;

	async planSiege(command: Command): Promise<Reason> {
		this.siegePlans.push(command);
		return this.siegeAnswer(command);
	}
	onSiege(listener: (siege: Siege) => void) {
		this.siegeListener = listener;
		listener(this.siege);
		return () => {
			this.siegeListener = null;
		};
	}
	changeSiege(part: Partial<Siege>) {
		this.siege = { ...this.siege, ...part };
		this.siegeListener?.(this.siege);
	}
}

export class SiegeWorld extends WallWorld {
	siegePreview: SiegePreview | null = null;

	setSiegePreview(preview: SiegePreview | null) {
		this.siegePreview = preview;
	}
}
