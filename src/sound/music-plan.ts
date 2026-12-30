/** Lays the bars of both pieces on the time line and lets one follow the other. */

import { barOf, METERS, type Mood, SECTION_BARS } from "./score";

/** A bar is handed out so many seconds before it begins. */
const AHEAD = 1.5;
/** Seconds in which one piece fades into the other. */
const FADE = 3;
/** Before the first bar, so that the loudspeaker gets it in time. */
const LEAD_IN = 0.1;

export interface PlannedNote {
	mood: Mood;
	/** Name in `TONES`. */
	tone: string;
	/** Seconds on the clock that `ahead` was given. */
	start: number;
	seconds: number;
	gain: number;
}
/** From `start` on the piece goes over to the loudness `to`, 0 or 1. */
export interface Fade {
	mood: Mood;
	start: number;
	seconds: number;
	to: 0 | 1;
}

interface Player {
	mood: Mood;
	/** Its next bar, and when that begins. */
	index: number;
	next: number;
	/** No bar begins later. */
	end: number;
}

const barSeconds = (mood: Mood) =>
	(METERS[mood].beats * 60) / METERS[mood].tempo;

export class MusicPlan {
	/** The next bar of a piece that rests. */
	private readonly rest: Record<Mood, number> = { calm: 0, tense: 0 };
	private lead: Player | null = null;
	private leaving: Player | null = null;
	/** End of the last change. */
	private settled = Number.NEGATIVE_INFINITY;

	constructor(private readonly seed: number) {}

	/** What is new to be played, asked at least once a second. After a gap it begins anew. */
	ahead(now: number, wanted: Mood): { notes: PlannedNote[]; fades: Fade[] } {
		const notes: PlannedNote[] = [];
		const fades: Fade[] = [];
		if (!this.lead) {
			const start = now + LEAD_IN;
			this.lead = this.enter(wanted, start);
			this.settled = start + FADE;
			fades.push({ mood: wanted, start, seconds: FADE, to: 1 });
		} else if (this.lead.next < now) {
			// The pictures stood still. What was missed is not made up for.
			this.pause(this.lead);
			if (this.leaving) this.pause(this.leaving);
			this.leaving = null;
			this.lead = this.enter(this.lead.mood, now + LEAD_IN);
		}
		while (this.lead.next < now + AHEAD) {
			const { mood, next } = this.lead;
			if (mood !== wanted && next >= this.settled) {
				this.settled = next + FADE;
				this.leaving = { ...this.lead, end: this.settled };
				this.lead = this.enter(wanted, next);
				fades.push({ mood, start: next, seconds: FADE, to: 0 });
				fades.push({ mood: wanted, start: next, seconds: FADE, to: 1 });
			}
			this.play(this.lead, notes);
			this.leave(now, notes);
		}
		this.leave(now, notes);
		return { notes, fades };
	}

	/** A piece always begins with a section, never in the middle of a tune. */
	private enter(mood: Mood, next: number): Player {
		const index = Math.ceil(this.rest[mood] / SECTION_BARS) * SECTION_BARS;
		return { mood, index, next, end: Number.POSITIVE_INFINITY };
	}

	private pause({ mood, index }: Player): void {
		this.rest[mood] = index;
	}

	private leave(now: number, notes: PlannedNote[]): void {
		while (this.leaving) {
			if (this.leaving.next >= this.leaving.end) {
				// At once, for the next change may bring this piece back.
				this.pause(this.leaving);
				this.leaving = null;
			} else if (this.leaving.next < now + AHEAD) {
				this.play(this.leaving, notes);
			} else return;
		}
	}

	private play(player: Player, notes: PlannedNote[]): void {
		const { mood, index, next } = player;
		const beat = 60 / METERS[mood].tempo;
		for (const note of barOf(mood, this.seed, index)) {
			notes.push({
				mood,
				tone: note.tone,
				start: next + note.beat * beat,
				seconds: note.beats * beat,
				gain: note.gain,
			});
		}
		player.index++;
		player.next = next + barSeconds(mood);
	}
}
