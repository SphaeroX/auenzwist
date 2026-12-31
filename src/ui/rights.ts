/** What the display makes of the market rights: `docs/research/Task_17-full-match.md`, 4. */
import {
	COMPUTER,
	HUMAN,
	type MarketRights,
	RIGHT_TAKING_TICKS,
	RIGHT_TERM_TICKS,
} from "../sim/protocol";

/** The one thing worth telling now. `market` is a place in `MARKETS`. */
export type Standing =
	| { kind: "foeAll" | "ownAll"; ticks: number }
	/** The opponent takes one from the player, or the player takes one. */
	| { kind: "danger" | "taking"; market: number; ticks: number }
	| { kind: "contested"; market: number }
	| { kind: "count"; own: number; foe: number };

export type Term =
	/** There are no rights before the peace is over. */
	| { kind: "closed" }
	/** `ticks` are left. After a loss the term rests until all three are held again. */
	| { kind: "runs" | "rests"; owner: number; ticks: number };

export type RightsNews =
	| { kind: "open" }
	/** `taken` was free before. */
	| { kind: "won" | "lost" | "taken"; market: number }
	| { kind: "foeAll"; ticks: number };

/** The player who holds all three. */
export function holderOf(rights: MarketRights | undefined): number | null {
	const owner = rights?.markets[0]?.owner ?? null;
	const hasAll = rights?.markets.every((market) => market.owner === owner);
	return hasAll ? owner : null;
}

export const countOf = ({ markets }: MarketRights, owner: number): number =>
	markets.filter((market) => market.owner === owner).length;

const ticksLeft = ({ held }: MarketRights, owner: number): number =>
	RIGHT_TERM_TICKS - (held[owner] ?? 0);

/** Whether this side won by its rights and not by a fallen castle. */
export const hasFullTerm = (
	rights: MarketRights | undefined,
	owner: number,
): boolean => rights !== undefined && ticksLeft(rights, owner) <= 0;

/** The market that somebody will have first; the first of them if several are equal. */
function nextTaken({ markets }: MarketRights, kind: "danger" | "taking") {
	let next: { market: number; ticks: number } | null = null;
	for (const [market, right] of markets.entries()) {
		// Nothing moves while both stand there.
		if (right.isContested) continue;
		const isMeant =
			kind === "taking"
				? right.claimant === HUMAN
				: right.claimant === COMPUTER && right.owner === HUMAN;
		const ticks = RIGHT_TAKING_TICKS - right.progress;
		if (isMeant && (!next || ticks < next.ticks)) next = { market, ticks };
	}
	return next && { kind, ...next };
}

export function standingOf(rights: MarketRights): Standing {
	const holder = holderOf(rights);
	if (holder !== null) {
		const kind = holder === HUMAN ? "ownAll" : "foeAll";
		return { kind, ticks: ticksLeft(rights, holder) };
	}
	const moving = nextTaken(rights, "danger") ?? nextTaken(rights, "taking");
	if (moving) return moving;
	const market = rights.markets.findIndex(({ isContested }) => isContested);
	if (market >= 0) return { kind: "contested", market };
	const [own, foe] = [countOf(rights, HUMAN), countOf(rights, COMPUTER)];
	return { kind: "count", own, foe };
}

/** `null` as long as nobody has ever held all three. */
export function termOf(rights: MarketRights): Term | null {
	if (!rights.isOpen) return { kind: "closed" };
	const holder = holderOf(rights);
	if (holder !== null) {
		return { kind: "runs", owner: holder, ticks: ticksLeft(rights, holder) };
	}
	const [own, foe] = [HUMAN, COMPUTER].map((owner) => ticksLeft(rights, owner));
	// If both rest, the one that is nearer to its end counts.
	const owner = (foe ?? 0) < (own ?? 0) ? COMPUTER : HUMAN;
	const ticks = ticksLeft(rights, owner);
	return ticks < RIGHT_TERM_TICKS ? { kind: "rests", owner, ticks } : null;
}

/** The market that got another house between two snapshots, or `null`. */
export function changedMarket(
	before: MarketRights | undefined,
	next: MarketRights,
): number | null {
	const at = next.markets.findIndex(
		({ owner }, i) => before && owner !== before.markets[i]?.owner,
	);
	return at < 0 ? null : at;
}

/** What changed between two snapshots. Of a match that was just loaded nothing is news. */
export function newsOf(
	before: MarketRights | undefined,
	next: MarketRights,
): RightsNews[] {
	if (!before) return [];
	const news: RightsNews[] = [];
	if (next.isOpen && !before.isOpen) news.push({ kind: "open" });
	// This tells of the last market as well.
	if (holderOf(next) === COMPUTER && holderOf(before) !== COMPUTER) {
		return [...news, { kind: "foeAll", ticks: ticksLeft(next, COMPUTER) }];
	}
	for (const [market, { owner }] of next.markets.entries()) {
		const was = before.markets[market]?.owner ?? null;
		if (owner === was) continue;
		if (owner === HUMAN) news.push({ kind: "won", market });
		else news.push({ kind: was === HUMAN ? "lost" : "taken", market });
	}
	return news;
}
