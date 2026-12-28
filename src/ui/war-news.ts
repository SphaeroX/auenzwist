/** Notices what the simulation has no event for: flight, rally, and sappers without wood. */
import { t } from "../i18n";
import {
	ALL_TROOPS,
	type BuildingKind,
	type GameEvent,
	HUMAN,
	type Snapshot,
	type SquadState,
} from "../sim/protocol";
import type { News } from "./news";
import { wallDistance } from "./wall";

/** Tiles from the wall within which sappers stand at their work. */
const AT_WORK = 3;

export class WarNews {
	constructor(
		private readonly news: News,
		private readonly sizeOf: (kind: BuildingKind) => number,
	) {}

	/** Tells its news and returns the events that are left for the others. */
	add(before: Snapshot | null, next: Snapshot, now: number): GameEvent[] {
		if (!next.war) return [...next.events];
		this.tellFlight(before, next, now);
		this.tellWood(next, now);
		return this.tellLeft(before, next, now);
	}

	private tellFlight(
		before: Snapshot | null,
		{ squads, war }: Snapshot,
		now: number,
	): void {
		for (const squad of squads) {
			const was = before?.war?.squads.get(squad.id);
			const is = war?.squads.get(squad.id);
			if (squad.owner !== HUMAN || !was || !is) continue;
			if (was.flees === is.flees) continue;
			const name = t(`troop.${squad.kind}.name`);
			const told = { place: { x: squad.x, y: squad.y }, now };
			if (is.flees) {
				this.news.tellNowAndThen("warning", t("news.flees", { name }), told);
			} else {
				this.news.tellNowAndThen("success", t("news.rallied", { name }), told);
			}
		}
	}

	private tellWood({ players, squads, war, buildings }: Snapshot, now: number) {
		if (players[HUMAN]?.goods.wood !== 0) return;
		const damaged = buildings.filter(
			({ owner, progress, hp, maxHp }) =>
				owner === HUMAN && progress >= 1 && hp < maxHp,
		);
		const waits = squads.find(
			({ id, owner, x, y }) =>
				owner === HUMAN &&
				war?.squads.get(id)?.works &&
				damaged.some(
					(one) => wallDistance(one, this.sizeOf(one.kind), x, y) <= AT_WORK,
				),
		);
		if (!waits) return;
		const place = { x: waits.x, y: waits.y };
		this.news.tellNowAndThen("warning", t("news.noWood"), { place, now });
	}

	/** Men who ran away for good are gone, but nobody has slain them. */
	private tellLeft(
		before: Snapshot | null,
		{ events, squads, players }: Snapshot,
		now: number,
	): GameEvent[] {
		const fallen = players[HUMAN]?.fallen ?? 0;
		let slain = fallen - (before?.players[HUMAN]?.fallen ?? 0);
		const isThere = new Set(squads.map(({ id }) => id));
		const gone: SquadState[] = (before?.squads ?? []).filter(
			({ id, owner }) =>
				owner === HUMAN &&
				!isThere.has(id) &&
				before?.war?.squads.get(id)?.flees,
		);
		return events.filter((event) => {
			if (event.kind !== "squadLost" || event.owner !== HUMAN) return true;
			const at = gone.findIndex(({ kind }) => kind === ALL_TROOPS[event.a]);
			const squad = gone[at];
			if (!squad) return true;
			gone.splice(at, 1);
			if (slain >= squad.figures) {
				slain -= squad.figures;
				return true;
			}
			const text = t("news.leftField", { name: t(`troop.${squad.kind}.name`) });
			const place = { x: event.x, y: event.y };
			this.news.warnAt(text, place, now);
			return false;
		});
	}
}
