/** The troops of the real simulation for tests of the interface, and squads in a fight. */
import { readFileSync } from "node:fs";
import { createSimClient, type WorkerLike } from "../../src/sim/client";
import { loadEngine } from "../../src/sim/engine";
import { SimHost } from "../../src/sim/host";
import type {
	Definitions,
	FromWorker,
	Snapshot,
	SquadState,
	WarDefinition,
	WarSquadState,
} from "../../src/sim/protocol";
import { snapshot } from "./state";
import { tradeDefinitions } from "./trade-state";

async function readWar(): Promise<WarDefinition> {
	const engine = await loadEngine(readFileSync("src/sim/generated/sim.wasm"));
	const worker: WorkerLike = {
		onmessage: null,
		onerror: null,
		postMessage: (message) => host.receive(message),
		terminate: () => {},
	};
	const host = new SimHost(
		engine,
		(data) => worker.onmessage?.({ data } as MessageEvent<FromWorker>),
		engine,
	);
	const client = createSimClient(worker);
	const { definitions } = await client.start({ seed: 5, difficulty: "easy" });
	if (!definitions.war) throw new Error("no war");
	return definitions.war;
}

const war = await readWar();

export const warDefinitions = {
	...tradeDefinitions,
	troops: war.troops.slice(0, 3),
	war,
} satisfies Definitions;

export const warSquad = (part: Partial<WarSquadState> = {}): WarSquadState => ({
	flees: false,
	isHigher: false,
	isLower: false,
	works: false,
	isArmed: false,
	groundMeters: 1,
	...part,
});

/** A snapshot whose squads carry their state of war, by id. */
export function warSnapshot(
	squads: SquadState[],
	states: Record<number, Partial<WarSquadState>> = {},
	part: Partial<Snapshot> = {},
): Snapshot {
	return snapshot({
		squads,
		war: {
			squads: new Map(
				squads.map(({ id }) => [id, warSquad(states[id])] as const),
			),
			arrows: new Int32Array(),
			arrowCount: 0,
		},
		...part,
	});
}
