/** People with needs for tests of the interface. */
import {
	type BuildingDefinition,
	type BuildingKind,
	CAUSES,
	type Cause,
	type Definitions,
	type Folk,
	type FolkState,
	type PlayerState,
	type Snapshot,
} from "../../src/sim/protocol";
import { definitions, player, snapshot } from "./state";

export const MOOD_BASE = 50;

export const parts = (
	some: Partial<Record<Cause, number>> = {},
): Record<Cause, number> => ({
	hunger: 0,
	variety: 0,
	supplies: 0,
	beds: 0,
	losses: 0,
	water: 0,
	tavern: 0,
	feast: 0,
	...some,
});

export const moodOf = (some: Partial<Record<Cause, number>>): number =>
	CAUSES.reduce((sum, cause) => sum + (some[cause] ?? 0), MOOD_BASE);

/** A mood that stands still unless `wanted` says otherwise. */
export const folkState = (part: Partial<FolkState> = {}): FolkState => {
	const now = part.parts ?? parts();
	const wanted = part.wanted ?? now;
	return {
		parts: now,
		wanted,
		target: moodOf(wanted),
		larder: { fish: 0, vegetables: 0, cheese: 0 },
		castleStock: 0,
		onTable: [],
		missingWorkers: 0,
		dryHomes: 0,
		movement: "arriving",
		hasFoes: false,
		unrestTicks: 0,
		feast: { effectTicks: 0, pauseTicks: 0, cost: 2, missingFood: 0 },
		...part,
	};
};

const SPECIAL: Partial<Record<BuildingKind, Partial<BuildingDefinition>>> = {
	fisher: { dish: "fish" },
	garden: { dish: "vegetables" },
	dairy: { dish: "cheese", workers: 3, produces: "food", perMinute: 21 },
	tavern: { workers: 1 },
};

export const folkDefinitions: Definitions = {
	...definitions,
	buildings: definitions.buildings.map((definition) => ({
		...definition,
		...SPECIAL[definition.kind],
	})),
	folk: {
		moodBase: MOOD_BASE,
		leavingMood: 35,
		arrivalMood: 45,
		wellReachTiles: 9,
	},
};

/** A snapshot whose first player feels as `state` says. */
export const folkSnapshot = (
	state: Partial<FolkState>,
	rest: Partial<Omit<Snapshot, "folk" | "players">> & {
		player?: Partial<PlayerState>;
		homes?: Folk["homes"];
		wells?: Folk["wells"];
	} = {},
): Snapshot => {
	const { player: own, homes = new Map(), wells = new Map(), ...others } = rest;
	const folk = folkState(state);
	return snapshot({
		...others,
		players: [player({ ...own, mood: moodOf(folk.parts) }), player()],
		folk: { players: [folk, folkState()], homes, wells },
	});
};
