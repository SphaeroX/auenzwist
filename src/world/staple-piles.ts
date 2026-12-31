/** What lies at the jetty of a landing with a staple: one pile for ten pieces. */
import {
	HUMAN,
	type KindSize,
	METERS_PER_TILE,
	type Snapshot,
	type StandingBuilding,
	type Ware,
} from "../sim/protocol";

const PER_PILE = 10;
/** The piles are as those on the rafts, a little smaller so that all find room. */
export const PILE_SCALE = 0.75;
/**
 * Metres from the middle of the plot, front to +z: beside the pier, between barrel, logs and
 * crate of the landing (`landing` in `work-models.ts`), whose place only the last one takes. The first
 * three belong to the first ware, the others to the second; a single ware takes all of them.
 */
const SPOTS = [
	[2.7, 3],
	[2.7, 1.75],
	[2.7, -0.75],
	[-2.4, 3],
	[-2.4, 0.2],
	[-2.4, 1.6],
] as const;

export interface PilePlace {
	ware: Ware;
	/** Tiles. */
	x: number;
	y: number;
	sin: number;
	cos: number;
	landing: StandingBuilding;
}

/** Only the own ones are known. `angleOf` tells where the front of a landing looks. */
export function staplePlaces(
	snapshot: Pick<Snapshot, "buildings" | "trade" | "tradeRights"> | null,
	sizeOf: KindSize,
	angleOf: (landing: StandingBuilding) => number,
): PilePlace[] {
	const staples = snapshot?.tradeRights?.staples;
	if (!snapshot || !staples || staples.size === 0) return [];
	return snapshot.buildings.flatMap((landing) => {
		const staple = landing.owner === HUMAN && staples.get(landing.id);
		if (!staple) return [];
		const cargo = snapshot.trade?.sites.get(landing.id)?.cargo ?? null;
		const angle = angleOf(landing);
		const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
		const half = sizeOf(landing.kind) / 2;
		return [cargo, staple.second].flatMap((ware, i) => {
			if (!ware) return [];
			const count = Math.ceil((staple.piles[i] ?? 0) / PER_PILE);
			const spots = SPOTS.slice(i * 3);
			return spots.slice(0, count).map(([across, along]) => ({
				ware,
				x: landing.x + half + (cos * across + sin * along) / METERS_PER_TILE,
				y: landing.y + half + (cos * along - sin * across) / METERS_PER_TILE,
				sin,
				cos,
				landing,
			}));
		});
	});
}
