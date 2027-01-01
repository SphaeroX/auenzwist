import {
	decodeBastions,
	decodeCampaign,
	decodeCommerce,
	decodeDefinitions,
	decodeFeudLetter,
	decodeFieldCraft,
	decodeFolk,
	decodeLinePlan,
	decodeMap,
	decodeResearch,
	decodeResearchRules,
	decodeRights,
	decodeSiege,
	decodeSnapshot,
	decodeStrongholds,
	decodeTownPlan,
	decodeTrade,
	decodeTradeRights,
	decodeWalls,
	decodeWar,
	decodeWayField,
	decodeWays,
} from "./decode";
import type {
	FromWorker,
	GameMap,
	LinePlan,
	ProvingSimClient,
	Reason,
	SaveProblem,
	Siege,
	SimClient,
	Snapshot,
	ToWorker,
	Walls,
	Ways,
} from "./protocol";

export interface WorkerLike {
	postMessage(message: ToWorker): void;
	terminate(): void;
	onmessage: ((event: MessageEvent<FromWorker>) => void) | null;
	onerror: ((event: ErrorEvent) => void) | null;
}

/** The match that was running goes on. */
export class SaveRefused extends Error {
	constructor(readonly problem: SaveProblem) {
		super(`save refused: ${problem}`);
	}
}

/** The simulation could not be loaded, for example without a connection. */
export class EngineMissing extends Error {}

interface Waiting<T> {
	resolve(result: T): void;
	reject(error: Error): void;
}

function startWorker(): WorkerLike {
	return new Worker(new URL("./worker.ts", import.meta.url), {
		type: "module",
	});
}

function subscribe<T>(listeners: Set<T>, listener: T): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function createSimClient(worker = startWorker()): ProvingSimClient {
	const snapshots = new Set<(snapshot: Snapshot) => void>();
	const failures = new Set<(message: string) => void>();
	const requests = new Map<number, (reason: Reason) => void>();
	/** The first one arrives while the 3D view is still being made. */
	let latest: Snapshot | null = null;
	const wayListeners = new Set<(ways: Ways) => void>();
	const plans = new Map<number, (plan: LinePlan) => void>();
	let ways: Ways | null = null;
	const wallListeners = new Set<(walls: Walls) => void>();
	let walls: Walls | null = null;
	const siegeListeners = new Set<(siege: Siege) => void>();
	let siege: Siege | null = null;
	let nextRequest = 1;
	const saves = new Map<number, Waiting<Int32Array>>();
	const previews = new Map<number, Waiting<GameMap>>();
	/** Starts and loads. The worker answers them in their order. */
	const begins: Waiting<Awaited<ReturnType<SimClient["start"]>>>[] = [];
	/** Set once the worker has failed. It answers nothing any more. */
	let failed: Error | null = null;

	const fail = (message: string, isMissing = false) => {
		const error = isMissing ? new EngineMissing(message) : new Error(message);
		failed = error;
		for (const { reject } of [
			...begins.splice(0),
			...saves.values(),
			...previews.values(),
		]) {
			reject(error);
		}
		saves.clear();
		previews.clear();
		for (const listener of failures) listener(message);
	};

	const ask = (send: (request: number) => void) =>
		new Promise<Reason>((resolve) => {
			const request = nextRequest++;
			requests.set(request, resolve);
			send(request);
		});

	worker.onerror = (event) => fail(event.message, true);
	worker.onmessage = ({ data }) => {
		switch (data.type) {
			case "started":
				// It belongs to the match before.
				latest = null;
				ways = null;
				walls = null;
				siege = null;
				begins.shift()?.resolve({
					map: decodeMap(data.map, data.places),
					definitions: {
						...decodeDefinitions(data.definitions),
						...(data.research && {
							research: decodeResearchRules(data.research),
						}),
					},
					...(data.houses && { houses: data.houses }),
					...(data.setup && { setup: data.setup }),
				});
				break;
			case "snapshot": {
				if (data.ways) {
					ways = decodeWays(data.ways);
					for (const listener of wayListeners) listener(ways);
				}
				const bastions = data.bastions && decodeBastions(data.bastions);
				if (data.walls) {
					walls = decodeWalls(data.walls, bastions?.outwall);
					for (const listener of wallListeners) listener(walls);
				}
				if (data.siege) {
					siege = decodeSiege(data.siege);
					for (const listener of siegeListeners) listener(siege);
				}
				latest = decodeSnapshot(data.data);
				if (data.folk) latest.folk = decodeFolk(data.folk);
				if (data.trade) latest.trade = decodeTrade(data.trade);
				if (data.war) latest.war = decodeWar(data.war);
				if (data.letter) latest.letter = decodeFeudLetter(data.letter);
				if (data.rights) latest.rights = decodeRights(data.rights);
				if (data.research) latest.research = decodeResearch(data.research);
				if (data.tradeRights) {
					latest.tradeRights = decodeTradeRights(data.tradeRights);
				}
				if (data.fieldCraft) {
					latest.fieldCraft = decodeFieldCraft(data.fieldCraft);
				}
				if (data.strongholds) {
					latest.strongholds = decodeStrongholds(data.strongholds);
				}
				if (data.commerce) latest.commerce = decodeCommerce(data.commerce);
				if (data.campaign) latest.campaign = decodeCampaign(data.campaign);
				if (bastions) latest.bastions = bastions;
				const wayField = data.wayField && decodeWayField(data.wayField);
				if (wayField) latest.wayField = wayField;
				if (data.boughtIron) latest.boughtIron = data.boughtIron;
				const townPlan = data.townPlan && decodeTownPlan(data.townPlan);
				if (townPlan) latest.townPlan = townPlan;
				for (const listener of snapshots) listener(latest);
				break;
			}
			case "planned":
				plans.get(data.request)?.(decodeLinePlan(data.data));
				plans.delete(data.request);
				break;
			case "answer":
				requests.get(data.request)?.(data.reason);
				requests.delete(data.request);
				break;
			case "saved":
				saves.get(data.request)?.resolve(data.data);
				saves.delete(data.request);
				break;
			case "notSaved":
				saves
					.get(data.request)
					?.reject(new Error("no match has begun that could be saved"));
				saves.delete(data.request);
				break;
			case "previewed":
				previews.get(data.request)?.resolve(decodeMap(data.map, data.places));
				previews.delete(data.request);
				break;
			case "notPreviewed":
				previews.get(data.request)?.reject(new Error(data.message));
				previews.delete(data.request);
				break;
			case "refused":
				begins.shift()?.reject(new SaveRefused(data.problem));
				break;
			case "failed":
				fail(data.message, data.isMissing);
		}
	};

	const begin = (message: ToWorker) =>
		new Promise<Awaited<ReturnType<SimClient["start"]>>>((resolve, reject) => {
			if (failed) return reject(failed);
			begins.push({ resolve, reject });
			worker.postMessage(message);
		});

	return {
		start: (options) => begin({ type: "start", ...options }),
		load: (data, options) => begin({ type: "load", data, ...options }),
		prove: (data, options) => begin({ type: "prove", data, ...options }),
		save: () =>
			new Promise((resolve, reject) => {
				if (failed) return reject(failed);
				const request = nextRequest++;
				saves.set(request, { resolve, reject });
				worker.postMessage({ type: "save", request });
			}),
		preview: (options) =>
			new Promise((resolve, reject) => {
				if (failed) return reject(failed);
				const request = nextRequest++;
				previews.set(request, { resolve, reject });
				worker.postMessage({ type: "preview", request, ...options });
			}),
		setSpeed: (speed) => worker.postMessage({ type: "speed", speed }),
		command: (command) =>
			ask((request) =>
				worker.postMessage({ type: "command", request, command }),
			),
		canPlace: (building, x, y, rotation) =>
			ask((request) =>
				worker.postMessage({
					type: "canPlace",
					request,
					building,
					x,
					y,
					rotation,
				}),
			),
		planLine: (line, from, to) =>
			new Promise((resolve) => {
				const request = nextRequest++;
				plans.set(request, resolve);
				worker.postMessage({ type: "planLine", request, line, from, to });
			}),
		planPart: (part, at) =>
			ask((request) =>
				worker.postMessage({ type: "planPart", request, part, at }),
			),
		planSiege: (command) =>
			ask((request) =>
				worker.postMessage({ type: "planSiege", request, command }),
			),
		watchWay: (squad) => worker.postMessage({ type: "watchWay", squad }),
		watchTown: (on) => worker.postMessage({ type: "watchTown", on }),
		onWays(listener) {
			if (ways) listener(ways);
			return subscribe(wayListeners, listener);
		},
		onWalls(listener) {
			if (walls) listener(walls);
			return subscribe(wallListeners, listener);
		},
		onSiege(listener) {
			if (siege) listener(siege);
			return subscribe(siegeListeners, listener);
		},
		onSnapshot(listener) {
			if (latest) listener(latest);
			return subscribe(snapshots, listener);
		},
		onFailure: (listener) => subscribe(failures, listener),
		dispose: () => worker.terminate(),
	};
}
