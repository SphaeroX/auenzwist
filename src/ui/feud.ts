/** What the player has to know about the feud right now: letter, peace or the next march. */
import {
	type FeudAnswer,
	HUMAN,
	type Snapshot,
	TICKS_PER_SECOND,
} from "../sim/protocol";

const DAY_TICKS = 30 * TICKS_PER_SECOND;
/** The grace of a letter. One without it is put away after the same time. */
export const GRACE_DAYS = 3;
const GRACE_TICKS = GRACE_DAYS * DAY_TICKS;

export type Feud =
	/** The letter waits for an answer. */
	| { stage: "open"; ticks: number }
	/** It is answered, and there is still peace. */
	| { stage: "peace"; ticks: number; answer: FeudAnswer }
	/** It came without grace, because the player took up arms before. */
	| { stage: "late" }
	/** The opponent has announced that he sets out. */
	| { stage: "march"; ticks: number };

/** `null` while there is nothing to tell. */
export function feudOf(snapshot: Snapshot | null): Feud | null {
	if (!snapshot || snapshot.winner !== null) return null;
	const { tick, feudTick } = snapshot;
	const isToHuman = snapshot.letter?.from !== HUMAN;
	const letter = isToHuman ? snapshot.letter : null;
	// In peace an announcement tells nothing new: the letter has told it.
	if (letter?.isTruce && letter.endTick !== null) {
		const ticks = letter.endTick - tick;
		const { answer } = letter;
		return answer
			? { stage: "peace", ticks, answer }
			: { stage: "open", ticks };
	}
	if (feudTick !== null && feudTick > tick) {
		return { stage: "march", ticks: feudTick - tick };
	}
	const isFresh = letter && tick < letter.arrivedTick + GRACE_TICKS;
	return isFresh && !letter.hasGrace ? { stage: "late" } : null;
}

/** Days that are left, today counted in. */
export const daysOf = (ticks: number): number => Math.ceil(ticks / DAY_TICKS);

export const isInPeace = (snapshot: Snapshot | null): boolean =>
	snapshot?.letter?.isTruce ?? false;
