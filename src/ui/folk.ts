/**
 * Why the mood is as it is, in words. The simulation gives the reasons; here they are only
 * put in order, so that what is shown always adds up to the shown mood.
 */
import { t } from "../i18n";
import {
	CAUSES,
	type Cause,
	type Definitions,
	type FolkState,
	HUMAN,
	NEEDS,
	type Need,
	type PlayerState,
	type Snapshot,
	type StandingBuilding,
	type StandingKind,
} from "../sim/protocol";
import { moodLevel } from "./rules";

export interface Reason {
	text: string;
	amount: number;
}

export type Rate = "good" | "fair" | "poor";

export interface MoodView {
	level: ReturnType<typeof moodLevel>;
	verdict: string;
	/** Where the mood goes, `null` while it stands still. */
	trend: string | null;
	movement: { text: string; isBad: boolean };
	base: number;
	/** The strongest reasons, at most three. */
	rows: Reason[];
	/** All others together. */
	rest: Reason | null;
	total: number;
	needs: { need: Need; rate: Rate; note: string }[];
	/** The one thing that helps next. */
	help: string;
}

const SHOWN_REASONS = 3;

/** Everything about the people at one moment. */
interface Settlement {
	folk: FolkState;
	player: PlayerState;
	/** Own buildings, also those under construction. */
	buildings: readonly StandingBuilding[];
	definitions: Definitions;
	homeless: number;
	/** Everything on the table, by name. */
	dishes: string[];
}

export function moodView(
	snapshot: Snapshot,
	definitions: Definitions,
): MoodView | null {
	const folk = snapshot.folk?.players[HUMAN];
	const player = snapshot.players[HUMAN];
	if (!folk || !player || !definitions.folk) return null;
	const place: Settlement = {
		folk,
		player,
		buildings: snapshot.buildings.filter(({ owner }) => owner === HUMAN),
		definitions,
		homeless: Math.max(0, player.residents - player.housing),
		dishes: folk.onTable.map((dish) => t(`dish.${dish}`)),
	};
	if (snapshot.trade?.players[HUMAN]?.hasBread) {
		place.dishes.push(t("good.bread"));
	}
	const level = moodLevel(player.mood);
	const { target } = folk;
	const way = target < player.mood ? "falls" : "rises";
	return {
		level,
		verdict: t(`mood.${level}`),
		trend: target === player.mood ? null : t(`mood.${way}`, { amount: target }),
		movement: movement(place, definitions.folk.arrivalMood),
		base: definitions.folk.moodBase,
		...reasons(place),
		total: player.mood,
		needs: NEEDS.map((need) => ({ need, ...RATINGS[need](place) })),
		help: help(place),
	};
}

function reasons(place: Settlement): Pick<MoodView, "rows" | "rest"> {
	const { parts } = place.folk;
	// The sort keeps the order of `CAUSES` where two reasons weigh the same.
	const causes = CAUSES.filter((cause) => parts[cause] !== 0).sort(
		(a, b) => Math.abs(parts[b]) - Math.abs(parts[a]),
	);
	const rows = causes
		.slice(0, SHOWN_REASONS)
		.map((cause) => ({ text: reason(cause, place), amount: parts[cause] }));
	const others = causes.slice(SHOWN_REASONS);
	const isDull = place.dishes.length === 1 && parts.variety === 0;
	if (isDull && !isHungry(place) && rows.length < SHOWN_REASONS) {
		rows.push({ text: t("folk.reason.sameFood"), amount: 0 });
	}
	if (others.length === 0) return { rows, rest: null };
	const names = inWords(others.map((cause) => t(`folk.short.${cause}`)));
	return {
		rows,
		rest: {
			text: t("folk.rest", { names }),
			amount: others.reduce((sum, cause) => sum + parts[cause], 0),
		},
	};
}

/** A reason that is over fades point by point; then its words claim nothing about now. */
function reason(cause: Cause, { homeless, dishes }: Settlement): string {
	if (cause === "variety" && dishes.length > 1) {
		return inWords(dishes);
	}
	if (cause === "beds" && homeless > 0) {
		return homeless === 1
			? t("folk.reason.homelessOne")
			: t("folk.reason.homeless", { amount: homeless });
	}
	return t(`folk.reason.${cause}`);
}

function inWords(words: string[]): string {
	const first = words.slice(0, -1).join(", ");
	const last = words.at(-1) ?? "";
	return first ? t("goods.and", { first, last }) : last;
}

const isHungry = ({ folk }: Settlement) => folk.wanted.hunger < 0;

const BAD_MOVEMENTS: ReadonlySet<string> = new Set([
	"homeless",
	"loyal",
	"restless",
	"leaving",
]);

function movement({ folk, player }: Settlement, arrivalMood: number) {
	const beds = player.housing - player.residents;
	const text =
		folk.movement === "arriving" && beds === 1
			? t("folk.movement.arrivingOne")
			: t(`folk.movement.${folk.movement}`, { beds, mood: arrivalMood });
	return { text, isBad: BAD_MOVEMENTS.has(folk.movement) };
}

const RATINGS: Record<
	Need,
	(place: Settlement) => { rate: Rate; note: string }
> = {
	food(place) {
		const { dishes } = place;
		if (isHungry(place)) return { rate: "poor", note: t("folk.need.hunger") };
		if (dishes.length > 1) {
			return {
				rate: "good",
				note: t("folk.need.dishes", { amount: dishes.length }),
			};
		}
		const name = dishes[0] ?? t("dish.castle");
		return { rate: "fair", note: t("folk.need.only", { name }) };
	},
	safety({ folk, homeless }) {
		if (homeless > 0) {
			const note = t("folk.need.homeless", { amount: homeless });
			return { rate: "poor", note };
		}
		return folk.dryHomes > 0
			? { rate: "fair", note: t("folk.need.dry") }
			: { rate: "good", note: t("folk.need.safe") };
	},
	company({ folk }) {
		const { tavern, feast } = folk.wanted;
		if (tavern > 0 && feast > 0) {
			return { rate: "good", note: t("folk.need.both") };
		}
		if (tavern <= 0 && feast <= 0) {
			return { rate: "poor", note: t("folk.need.lonely") };
		}
		const name = t(tavern > 0 ? "folk.short.tavern" : "folk.short.feast");
		return { rate: "fair", note: t("folk.need.only", { name }) };
	},
};

/** Whoever makes food, with the words while he is being built and if he is missing. */
const FOOD_PLACES = [
	{
		kind: "fisher",
		soon: "folk.help.soon.fisher",
		more: "folk.help.more.fisher",
	},
	{
		kind: "garden",
		soon: "folk.help.soon.garden",
		more: "folk.help.more.garden",
	},
	{ kind: "dairy", soon: "folk.help.soon.dairy", more: "folk.help.more.dairy" },
] as const;

/** Against hunger, if the hands are not what is missing. */
function helpHungry({ buildings, player }: Settlement): string {
	const places = FOOD_PLACES.map((place) => ({
		...place,
		own: buildings.filter(({ kind }) => kind === place.kind),
	}));
	const made = places.flatMap(({ own }) => own);
	if (made.length === 0) return t("folk.help.hunger");
	const site = places.find(({ own }) => own.some((one) => one.progress < 1));
	if (site) return t(site.soon);
	const baked = buildings.filter(({ kind }) => kind === "bakery");
	const perMinute = [...made, ...baked].reduce(
		(sum, { output }) => sum + output,
		0,
	);
	if (perMinute >= player.foodUse) return t("folk.help.fed");
	if (player.soldiers * 2 > player.residents) return t("folk.help.army");
	const missing = places.find(({ own }) => own.length === 0);
	return t(missing?.more ?? "folk.help.more.again");
}

/** The first thing that is missing. What is being built already is not asked for again. */
function help(place: Settlement): string {
	const { folk, player, buildings, definitions, homeless } = place;
	const all = (kind: StandingKind) =>
		buildings.filter((building) => building.kind === kind);
	const has = (kind: StandingKind) => all(kind).length > 0;
	const isIdle = (kind: StandingKind) =>
		has(kind) &&
		all(kind).every(({ workers, progress }) => progress >= 1 && workers === 0);
	const isShort = (kind: StandingKind) =>
		all(kind).some(
			({ workers, maxWorkers, progress }) =>
				progress >= 1 && workers < maxWorkers,
		);
	if (isHungry(place)) {
		const lacksHands =
			folk.missingWorkers > 0 && (isShort("fisher") || isShort("garden"));
		return lacksHands ? t("folk.help.hungerWork") : helpHungry(place);
	}
	const house = definitions.buildings.find(({ kind }) => kind === "house");
	const coming = all("house").filter(({ progress }) => progress < 1).length;
	if (homeless > coming * (house?.housing ?? 0)) {
		return homeless === 1
			? t("folk.help.bedOne")
			: t("folk.help.beds", { amount: homeless });
	}
	if (place.dishes.length < 2) {
		const makers = definitions.buildings
			.filter(({ kind, dish }) => dish && has(kind))
			.map(({ kind }) => kind);
		if (makers.length === 0) return t("folk.help.food");
		if (makers.length === 1) {
			return t(has("garden") ? "folk.help.fisher" : "folk.help.garden");
		}
		if (makers.some(isIdle)) return t("folk.help.foodWork");
	}
	if (!has("tavern")) return t("folk.help.tavern");
	if (folk.wanted.tavern <= 0 && isIdle("tavern")) {
		return t("folk.help.tavernWork");
	}
	const isDigging = all("well").some(({ progress }) => progress < 1);
	if (folk.dryHomes > 0 && !isDigging) {
		const wish = t(has("well") ? "folk.help.anotherWell" : "folk.help.well");
		const why =
			folk.dryHomes === 1
				? t("folk.help.dryOne")
				: t("folk.help.dry", { amount: folk.dryHomes });
		return `${wish} ${why}`;
	}
	if (!has("dairy")) return t("folk.help.dairy");
	if (!has("green")) return t("folk.help.green");
	const { feast } = folk;
	const isWaiting = feast.effectTicks === 0 && feast.missingFood > 0;
	if (isWaiting && player.goods.food < player.storage) {
		return t("folk.help.feast");
	}
	if (folk.movement === "full" && coming === 0) return t("folk.help.house");
	return t("folk.help.done");
}
