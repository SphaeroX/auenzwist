/** Chains, prices and rafts in words. The simulation gives the causes; here they become sentences. */
import { t } from "../i18n";
import {
	type Definitions,
	HUMAN,
	type LackState,
	type Shortage,
	type SiteState,
	type Snapshot,
	type StandingBuilding,
	type StandingKind,
	type StapleState,
	TICKS_PER_SECOND,
	WARES,
	type Ware,
	type WorksDefinition,
} from "../sim/protocol";
import { holdsRafts, isCutOff } from "./campaign";
import { formatSeconds } from "./format";

/** Buildings that can be the reason why a chain stands still. */
type Link =
	| "grainField"
	| "mill"
	| "bakery"
	| "flaxField"
	| "weaver"
	| "smithy"
	| "ironMine";

interface Chain {
	id: "bread" | "cloth" | "smithy";
	/** From the first step to the last. */
	kinds: readonly Link[];
	wares: readonly Ware[];
}

/** The most urgent one comes first: people live on bread. */
const CHAINS: readonly Chain[] = [
	{
		id: "bread",
		kinds: ["grainField", "mill", "bakery"],
		wares: ["grain", "flour", "bread"],
	},
	{ id: "cloth", kinds: ["flaxField", "weaver"], wares: ["flax", "cloth"] },
	{ id: "smithy", kinds: ["smithy"], wares: ["iron", "tools", "arms"] },
];

/** The smithy rests when so many lie in the store. Same as in `crates/sim/src/workshops.rs`. */
export const FORGE_GOAL = { tools: 20, arms: 24 } as const;
/** A workshop stores what it needs for so many turns. */
export const TURNS_IN_STORE = 3;

export interface ChainView {
	id: Chain["id"];
	wares: readonly Ware[];
	state: "runs" | "stalls" | "unfinished" | "none";
	/** What is wrong or still missing, as a whole sentence. */
	sentence: string | null;
	/** The building that stands still. */
	stalled: StandingBuilding | null;
	cause: Shortage;
}

export interface GoodsView {
	chains: ChainView[];
	/** The first chain that stands still. */
	stalled: ChainView | null;
	/** What helps against it, `null` if there is nothing to add. */
	remedy: string | null;
	/** The one sentence at the top. */
	sentence: string;
	tone: "warning" | "success" | "info";
}

const WITH_PURPOSE = [
	"grainField",
	"mill",
	"bakery",
	"flaxField",
	"weaver",
	"smithy",
	"market",
	"landing",
	"scriptorium",
] as const;

/** What a building of the chains is good for, `null` for all others. */
export function purposeOf(kind: StandingKind): string | null {
	const one = WITH_PURPOSE.find((known) => known === kind);
	return one ? t(`building.${one}.pays`) : null;
}

/** Why a ware does not come, without a full stop. */
export function causeText(
	{ cause, kind, ware }: Omit<Cause, "stalled">,
	isCutOff = false,
) {
	const link = kind as Link;
	switch (cause) {
		case "noBuilding":
			return t("lack.noBuilding", { name: t(`lack.a.${link}`) });
		case "underConstruction":
			return t("lack.underConstruction", { name: t(`lack.the.${link}`) });
		case "noWorkers":
			return t("lack.noWorkers", { place: t(`lack.in.${link}`) });
		case "noWay":
			return t("lack.noWay", { name: t(`lack.the.${link}`) });
		case "tooLittle":
			return t("lack.tooLittle", { good: t(`good.${ware}`) });
		default:
			return t(isCutOff ? "lack.encircled" : "lack.storeFull");
	}
}

/** What the player can do about it, `null` where the cause says it already. */
export function remedyFor(
	{ ware, kind, cause, building: id, need, supply }: LackState,
	own: readonly StandingBuilding[],
): string | null {
	if (cause === "noWorkers") return t("lack.help.noWorkers");
	if (cause === "storeFull") return t("lack.help.storeFull");
	if (cause !== "tooLittle") return null;
	const link = kind as Link;
	const good = t(`good.${ware}`);
	const flow = t("lack.flow", { supply, need, good });
	const source = own.find((building) => building.id === id);
	const isEmpty = source && source.workers < source.maxWorkers;
	const help = isEmpty
		? t("lack.help.places", { place: t(`lack.in.${link}`) })
		: t("lack.help.build", { name: t(`lack.a.${link}`) });
	return `${flow} ${help}`;
}

interface Cause extends Pick<LackState, "ware" | "cause" | "kind"> {
	stalled: StandingBuilding;
}

/** Stalls that the simulation does not trace, because nothing is missing there. */
const STALL_CAUSES: Partial<Record<StandingBuilding["stall"], Shortage>> = {
	noWorkers: "noWorkers",
	noPath: "noWay",
	storageFull: "storeFull",
};

function causeOf(
	{ id, kinds, wares }: Chain,
	own: readonly StandingBuilding[],
	lacks: readonly LackState[],
): Cause | null {
	for (const lack of lacks) {
		const stalled = own.find((building) => building.id === lack.stalled);
		if (stalled && kinds.some((kind) => kind === stalled.kind)) {
			return { ...lack, stalled };
		}
	}
	for (const [step, kind] of kinds.entries()) {
		const ready = own.filter((b) => b.kind === kind && b.progress >= 1);
		const [stalled] = ready;
		const cause = stalled && STALL_CAUSES[stalled.stall];
		if (!cause || !ready.every(({ stall }) => STALL_CAUSES[stall])) continue;
		// A full store on the way means plenty, and the smithy only makes what is needed.
		const isLast = step === kinds.length - 1 && id !== "smithy";
		if (cause === "storeFull" && !isLast) continue;
		return { stalled, cause, kind, ware: wares[step] ?? "food" };
	}
	return null;
}

function viewOf(
	chain: Chain,
	buildings: readonly StandingBuilding[],
	lacks: readonly LackState[],
	isShut: boolean,
): ChainView {
	const { id, kinds, wares } = chain;
	const own = buildings.filter(({ kind }) => kinds.some((one) => one === kind));
	const view = { id, wares, stalled: null, sentence: null, cause: "none" };
	if (own.length === 0) return { ...view, state: "none", cause: "none" };
	const cause = causeOf(chain, own, lacks);
	if (cause) {
		return {
			...view,
			state: "stalls",
			sentence: t(`lack.chain.${id}`, { cause: causeText(cause, isShut) }),
			stalled: cause.stalled,
			cause: cause.cause,
		};
	}
	// Whatever comes before may be bought at the market.
	const newest = kinds
		.filter((kind) => own.some((b) => b.kind === kind))
		.at(-1);
	const next = newest && kinds[kinds.indexOf(newest) + 1];
	const isRaw = own.every((b) => b.kind !== newest || b.progress < 1);
	const missing =
		next &&
		t("lack.next", { chain: t(`chain.${id}`), name: t(`lack.a.${next}`) });
	const raw =
		isRaw && newest && t("lack.soon", { name: t(`lack.the.${newest}`) });
	const sentence = missing || raw || null;
	return {
		...view,
		state: sentence ? "unfinished" : "runs",
		sentence,
		cause: "none",
	};
}

/** Everything about the chains of the player, `null` without wares. */
export function goodsView(snapshot: Snapshot | null): GoodsView | null {
	const trader = snapshot?.trade?.players[HUMAN];
	if (!snapshot || !trader) return null;
	const own = snapshot.buildings.filter(({ owner }) => owner === HUMAN);
	const isShut = isCutOff(snapshot);
	const chains = CHAINS.map((chain) =>
		viewOf(chain, own, trader.lacks, isShut),
	);
	const first = (state: ChainView["state"]) =>
		chains.find((chain) => chain.state === state) ?? null;
	const stalled = first("stalls");
	const open = first("unfinished");
	const tone = stalled
		? "warning"
		: first("runs") && !open
			? "success"
			: "info";
	const calm = t(tone === "success" ? "goods.allRun" : "goods.noneRuns");
	const lack = trader.lacks.find((one) => one.stalled === stalled?.stalled?.id);
	return {
		chains,
		stalled,
		remedy:
			lack && !(isShut && lack.cause === "storeFull")
				? remedyFor(lack, own)
				: null,
		tone,
		sentence: stalled?.sentence ?? open?.sentence ?? calm,
	};
}

/** Why the input of a workshop does not come, as far as the simulation traced it. */
export function lackAt(
	snapshot: Snapshot | null,
	id: number,
): LackState | undefined {
	return snapshot?.trade?.players[HUMAN]?.lacks.find((l) => l.stalled === id);
}

// ---------- Market ----------

/** One side of a trade: ten of a ware. */
export interface Deal {
	coins: number;
	/** Why it is not possible now, short enough for the button. */
	block: string | null;
}

export interface Offer {
	ware: Ware;
	stock: number;
	trend: "usual" | "high" | "low";
	buy: Deal;
	sell: Deal;
}

/** What the market takes and gives now, in the order of the wares. */
export function offers(
	snapshot: Snapshot | null,
	{ works }: Definitions,
): Offer[] {
	const trader = snapshot?.trade?.players[HUMAN];
	const player = snapshot?.players[HUMAN];
	if (!snapshot?.trade || !trader || !player || !works) return [];
	const { priceSteps } = snapshot.trade;
	const isShut = isCutOff(snapshot);
	return WARES.flatMap((ware) => {
		const prices = works.prices[ware];
		if (!prices) return [];
		const steps = priceSteps[ware];
		const stock = trader.stock[ware];
		const cost = prices.buy[Math.max(steps, 0)] ?? 0;
		// On its day the market pays more.
		const revenue =
			snapshot.commerce?.sale[ware] ?? prices.sell[Math.max(-steps, 0)] ?? 0;
		const isFull = stock + works.lot > player.storage;
		const isPoor = cost > player.goods.coins;
		return {
			ware,
			stock,
			trend: steps > 0 ? "high" : steps < 0 ? "low" : "usual",
			buy: {
				coins: cost,
				block: isShut
					? t("market.encircled")
					: isFull
						? t("market.full")
						: isPoor
							? t("market.poor")
							: null,
			},
			sell: {
				coins: revenue,
				block:
					stock >= works.lot
						? null
						: stock > 0
							? t("market.few", { amount: stock })
							: t("market.none"),
			},
		};
	});
}

// ---------- Rafts ----------

/** Food stays at home; bread and dishes spoil on the way. */
export const FREIGHT: readonly Ware[] = WARES.filter(
	(ware) => ware !== "food" && ware !== "coins" && ware !== "bread",
);

export interface Note {
	text: string;
	note: string;
	isBad?: boolean;
}

/** Seconds until the next raft may leave, and whether the last one is still under way. */
function timeOf(
	{ trade }: Snapshot,
	{ raftJourneyTicks, raftPauseTicks }: WorksDefinition,
	{ raftProgress }: SiteState,
) {
	const isAway =
		raftProgress * raftPauseTicks < raftJourneyTicks &&
		(trade?.rafts ?? []).some(({ owner }) => owner === HUMAN);
	const left =
		Math.round((1 - raftProgress) * raftPauseTicks) / TICKS_PER_SECOND;
	return { left, isAway };
}

/** What the raft of a landing does next, and what it will bring. */
export function raftView(
	snapshot: Snapshot,
	works: WorksDefinition,
	site: SiteState,
	isManned: boolean,
): { raft: Note; revenue: number } {
	const { lot, largestRaft, prices } = works;
	const { cargo, reserve, riverTiles } = site;
	const alone = (raft: Note) => ({ raft, revenue: 0 });
	const none = t("raft.none");
	if (riverTiles < 0) {
		return alone({ text: none, note: t("raft.noRiver"), isBad: true });
	}
	const { left, isAway } = timeOf(snapshot, works, site);
	const isHeld = holdsRafts(snapshot);
	if (isAway) {
		const note = t("raft.next", { time: formatSeconds(left) });
		return alone({ text: t("raft.away"), note });
	}
	if (!cargo) return alone({ text: none, note: t("raft.choose") });
	const stock = snapshot.trade?.players[HUMAN]?.stock[cargo] ?? 0;
	const spare = Math.min(Math.max(stock - reserve, 0), largestRaft);
	// Only whole lots are sold.
	const lots = Math.floor(spare / lot);
	if (lots === 0) {
		const text = t("raft.ready", { amount: spare, most: largestRaft });
		if (spare > 0) {
			return alone({ text, note: t("raft.from", { amount: lot }) });
		}
		const good = t(`good.${cargo}`);
		const isPlural = cargo === "arms";
		if (reserve === 0) {
			const key = isPlural ? "raft.nothingInStoreOf" : "raft.nothingInStore";
			return alone({ text, note: t(key, { good }) });
		}
		const key = isPlural ? "raft.nothingLeftOf" : "raft.nothingLeft";
		return alone({ text, note: t(key, { good, reserve }), isBad: true });
	}
	const note = isHeld
		? t("ring.raft")
		: !isManned
			? t("raft.unmanned")
			: left > 0
				? t("raft.leaves", { time: formatSeconds(left) })
				: t("raft.leavesNow");
	return {
		raft: {
			text: t("raft.loaded", { amount: lots * lot, most: largestRaft }),
			note,
			isBad: isHeld || !isManned,
		},
		revenue: lots * (prices[cargo]?.raft ?? 0),
	};
}

/** What both rafts of a landing with a staple do next. */
export function stapleView(
	snapshot: Snapshot,
	works: WorksDefinition,
	site: SiteState,
	{ second, reserve: other, piles }: StapleState,
	pile: number,
	isManned: boolean,
): { raft: Note; revenue: number } {
	const alone = (text: string, note: string, isBad = false) => ({
		raft: { text, note, isBad },
		revenue: 0,
	});
	const { cargo, reserve } = site;
	const { left, isAway } = timeOf(snapshot, works, site);
	const none = t("raft.none");
	if (site.riverTiles < 0) return alone(none, t("raft.noRiver"), true);
	if (isAway) {
		const next = t("staple.next", { time: formatSeconds(left) });
		return alone(t("staple.away"), next);
	}
	const { lot, largestRaft, prices } = works;
	// Two wares have a raft each, a single one has both.
	const wares = [
		{ ware: cargo, reserve, piled: piles[0] },
		{ ware: second, reserve: other, piled: piles[1] },
	].flatMap(({ ware, ...one }) => (ware ? [{ ware, ...one }] : []));
	if (wares.length === 0) return alone(none, t("raft.choose"));
	const room = pile / wares.length;
	const most = Math.min((2 * largestRaft) / wares.length, room);
	let [rafts, revenue, bits] = [0, 0, 0];
	for (const { ware, reserve, piled } of wares) {
		const stock = snapshot.trade?.players[HUMAN]?.stock[ware] ?? 0;
		const ready = piled + Math.max(0, stock - reserve);
		bits += ready;
		const lots = Math.floor(Math.min(ready, most) / lot);
		rafts += Math.ceil((lots * lot) / largestRaft);
		revenue += lots * (prices[ware]?.raft ?? 0);
	}
	if (rafts === 0) {
		return bits > 0
			? alone(none, t("raft.from", { amount: lot }))
			: alone(none, t("staple.nothing"), true);
	}
	const isPair = rafts > 1;
	const isHeld = holdsRafts(snapshot);
	const note = isHeld
		? t("ring.raft")
		: !isManned
			? t(isPair ? "staple.unmanned" : "raft.unmanned")
			: left > 0
				? t(isPair ? "staple.leave" : "raft.leaves", {
						time: formatSeconds(left),
					})
				: t(isPair ? "staple.leaveNow" : "raft.leavesNow");
	return {
		raft: {
			text: t(isPair ? "staple.two" : "staple.one"),
			note,
			isBad: isHeld || !isManned,
		},
		revenue,
	};
}

export function finishedMarket(
	buildings: readonly StandingBuilding[],
): StandingBuilding | undefined {
	return buildings.find(isOpenMarket);
}

export const isOpenMarket = ({
	kind,
	progress,
}: {
	kind: StandingKind;
	progress: number;
}): boolean => kind === "market" && progress >= 1;
