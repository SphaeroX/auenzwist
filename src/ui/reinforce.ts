/** Filling up, merging and dismissing squads: prices and what stands in the way. */
import { type TextKey, t } from "../i18n";
import {
	ACTIVITIES,
	type BuildingKind,
	type BuildingState,
	FIGURE,
	GOODS,
	type Goods,
	HOME_REACH_TILES,
	HUMAN,
	MERGE_REACH_TILES,
	type PlayerState,
	type Snapshot,
	type SquadState,
	type TroopDefinition,
} from "../sim/protocol";
import { refillCost } from "../sim/refill";
import { recruitBlock } from "./rules";
import { wallDistance } from "./wall";

type SizeOf = (kind: BuildingKind) => number;

export const isThin = ({ figures, maxFigures }: SquadState): boolean =>
	figures < maxFigures;

/** What all missing men of these squads cost. */
export function refillPrice(
	squads: readonly SquadState[],
	troops: readonly TroopDefinition[],
): Goods {
	const sum: Goods = { wood: 0, stone: 0, iron: 0, food: 0, coins: 0 };
	for (const { kind, figures } of squads) {
		const troop = troops.find((one) => one.kind === kind);
		if (!troop) continue;
		const cost = refillCost(troop, figures);
		for (const good of GOODS) sum[good] += cost[good];
	}
	return sum;
}

/** Share of the price that is due when one more man arrives. */
function nextManCost(troop: TroopDefinition, figures: number): Goods {
	const now = refillCost(troop, figures);
	const then = refillCost(troop, figures + 1);
	for (const good of GOODS) now[good] -= then[good];
	return now;
}

function isNear(
	squad: SquadState,
	buildings: readonly BuildingState[],
	sizeOf: SizeOf,
	kinds: readonly BuildingKind[],
): boolean {
	return buildings.some(
		(building) =>
			building.owner === HUMAN &&
			building.progress >= 1 &&
			kinds.includes(building.kind) &&
			wallDistance(building, sizeOf(building.kind), squad.x, squad.y) <=
				HOME_REACH_TILES,
	);
}

/** Why nobody can join this squad, or `null`. A fight is only known to the simulation. */
export function refillBlock(
	squad: SquadState,
	troop: TroopDefinition,
	player: PlayerState,
	buildings: readonly BuildingState[],
	sizeOf: SizeOf,
): string | null {
	if (!isThin(squad)) return t("reason.squadFull");
	if (squad.order !== "idle" && squad.order !== "hold") {
		return t("reason.squadBusy");
	}
	if (!isNear(squad, buildings, sizeOf, ["castle", "barracks"])) {
		return t("reason.notNearHome");
	}
	return recruitBlock(nextManCost(troop, squad.figures), 1, player);
}

/** Whether a man of the squad strikes or shoots right now. */
function isFighting(id: number, { figures, figureCount }: Snapshot): boolean {
	for (let i = 0; i < figureCount; i++) {
		const at = i * FIGURE.stride;
		if (figures[at + FIGURE.squad] !== id) continue;
		const activity = ACTIVITIES[figures[at + FIGURE.activity] ?? 0];
		if (activity === "fight" || activity === "shoot") return true;
	}
	return false;
}

/** Why this squad cannot be dismissed, or `null`. Only the simulation knows a fight just over. */
export function dismissBlock(
	squad: SquadState,
	snapshot: Snapshot,
	sizeOf: SizeOf,
): string | null {
	if (!isNear(squad, snapshot.buildings, sizeOf, ["castle"])) {
		return t("reason.notNearCastle");
	}
	const isResting = squad.order === "idle" || squad.order === "hold";
	return isResting && !isFighting(squad.id, snapshot)
		? null
		: t("reason.squadBusy");
}

/** Men of squad `b` go over to squad `a`. */
export interface MergeStep {
	a: number;
	b: number;
}

/** Steps that leave as few thin squads as possible, or the reason why there are none. */
export function mergeSteps(
	squads: readonly SquadState[],
): MergeStep[] | TextKey {
	if (squads.length < 2) return "squad.mergeNeedsTwo";
	const hasPair = (list: readonly SquadState[]) =>
		new Set(list.map(({ kind }) => kind)).size < list.length;
	if (!hasPair(squads)) return "reason.differentTroops";
	const thin = squads.filter(isThin);
	if (!hasPair(thin)) return "squad.mergeNeedsWeak";
	const ready = thin.filter(({ order }) => order !== "retreat");
	if (!hasPair(ready)) return "reason.squadBusy";

	const steps: MergeStep[] = [];
	const strongFirst = ready
		.map((squad) => ({ squad, men: squad.figures }))
		.sort((one, other) => other.men - one.men);
	strongFirst.forEach((taker, i) => {
		// Its men have gone over to a stronger squad.
		if (taker.men === 0) return;
		for (const giver of strongFirst.slice(i + 1).reverse()) {
			const men = Math.min(taker.squad.maxFigures - taker.men, giver.men);
			if (men === 0 || !fits(taker.squad, giver.squad)) continue;
			taker.men += men;
			giver.men -= men;
			steps.push({ a: taker.squad.id, b: giver.squad.id });
		}
	});
	return steps.length > 0 ? steps : "reason.squadsTooFarApart";
}

function fits(one: SquadState, other: SquadState): boolean {
	return (
		one.kind === other.kind &&
		Math.hypot(one.x - other.x, one.y - other.y) <= MERGE_REACH_TILES
	);
}
