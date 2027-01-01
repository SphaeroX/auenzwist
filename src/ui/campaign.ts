/** Rings around castles in words. Rules: `crates/sim/src/blockade.rs`. */
import { t } from "../i18n";
import {
	CASTLE_SIDES,
	type CastleSide,
	HUMAN,
	type Ring,
	type Snapshot,
} from "../sim/protocol";

/** Whether nothing comes into the own castle any more. */
export const isCutOff = (snapshot: Snapshot | null): boolean =>
	snapshot?.campaign?.own.isClosed ?? false;

/** Rafts cast off in spite of it with an escort: `may_cast_off` in `blockade.rs`. */
export const holdsRafts = (snapshot: Snapshot | null): boolean =>
	isCutOff(snapshot) && !snapshot?.research?.known.has("escortRight");

/** "Norden, Osten und Westen" */
function listOf(sides: readonly CastleSide[]): string {
	const names = sides.map((side) => t(`ring.${side}`));
	const last = names.pop() ?? "";
	return names.length > 0
		? t("ring.and", { sides: names.join(", "), last })
		: last;
}

const sidesOf = ({ sides }: Ring, isHeld: boolean) =>
	CASTLE_SIDES.filter((side) => sides[side] === isHeld);

/** What the own castle suffers, `null` while nobody stands before it. */
export function ringAtHome(
	snapshot: Snapshot | null,
): { text: string; note: string } | null {
	const own = snapshot?.campaign?.own;
	if (!own) return null;
	if (own.isClosed) {
		return { text: t("ring.closed"), note: t("ring.closed.note") };
	}
	const held = sidesOf(own, true);
	return held.length === 0
		? null
		: {
				text: t("ring.held", { sides: listOf(held) }),
				note: t("ring.held.note"),
			};
}

/** Tiles from the hostile castle in which a squad is one of the besiegers. */
const SIEGE_TILES = 24;

/** What is still missing before the hostile castle, for squads that stand there. */
export function ringBeforeFoe(
	snapshot: Snapshot | null,
	squads: readonly { x: number; y: number }[],
): { text: string; isClosed: boolean } | null {
	const foe = snapshot?.campaign?.foe;
	if (!foe || !snapshot.research?.known.has("encirclement")) return null;
	const castle = snapshot.buildings.find(
		({ kind, owner }) => kind === "castle" && owner !== HUMAN,
	);
	const isNear = squads.some(
		({ x, y }) =>
			castle && Math.hypot(x - castle.x, y - castle.y) <= SIEGE_TILES,
	);
	if (!isNear) return null;
	if (foe.isClosed) return { text: t("ring.foeClosed"), isClosed: true };
	const open = sidesOf(foe, false);
	const text =
		open.length === 0
			? t("ring.closing")
			: t(open.length === 1 ? "ring.missingOne" : "ring.missing", {
					sides: listOf(open),
				});
	return { text, isClosed: false };
}
