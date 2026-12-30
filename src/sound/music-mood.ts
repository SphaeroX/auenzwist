/** Decides whether the music is calm or tense. */

import { HUMAN, type Snapshot } from "../sim/protocol";
import { feudOf } from "../ui/feud";
import type { Mood } from "./score";

/** Real time for which the music stays tense after the last cause, so that it does not flutter. */
const HOLD_MS = 30_000;

export interface MoodMemory {
	readonly mood: Mood;
	/** When there was a cause last, in milliseconds, or `null` without any. */
	readonly lastCause: number | null;
	/** State whose events are counted already. */
	readonly tick: number | null;
}
/** Every match begins so. */
export const CALM: MoodMemory = { mood: "calm", lastCause: null, tick: null };

/**
 * The mood at the moment `now`. Give back what it returned the last time as `before`. The same
 * state may be asked about again and again.
 */
export function moodOf(
	snapshot: Snapshot | null,
	foeHoldsAllRights: boolean,
	now: number,
	before: MoodMemory,
): MoodMemory {
	if (!snapshot || snapshot.winner !== null) return CALM;
	const { tick, events } = snapshot;
	const isHit =
		tick !== before.tick &&
		events.some(
			({ kind, owner }) =>
				owner === HUMAN && (kind === "underAttack" || kind === "wallAttacked"),
		);
	const isCause =
		isHit || foeHoldsAllRights || feudOf(snapshot)?.stage === "march";
	const lastCause = isCause ? now : before.lastCause;
	const isTense = lastCause !== null && now - lastCause < HOLD_MS;
	return { mood: isTense ? "tense" : "calm", lastCause, tick };
}
