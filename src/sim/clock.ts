import { SPEED_FACTORS, type Speed, TICKS_PER_SECOND } from "./protocol";

/** Beyond this the simulation slows down instead of catching up. */
export const MAX_STEPS_PER_WAKE = 5;

/** Says how many fixed steps are due, independent of how often it is asked. */
export class SimClock {
	speed: Speed = "normal";
	/** Multiplies every speed. */
	tempo = 1;
	private last: number | null = null;
	private due = 0;

	advance(now: number): number {
		const elapsed = this.last === null ? 0 : now - this.last;
		this.last = now;
		this.due +=
			(elapsed / 1000) *
			TICKS_PER_SECOND *
			SPEED_FACTORS[this.speed] *
			this.tempo;
		// The tolerance keeps rounding errors from delaying a step.
		const steps = Math.floor(this.due + 1e-6);
		if (steps > MAX_STEPS_PER_WAKE) {
			this.due = 0;
			return MAX_STEPS_PER_WAKE;
		}
		this.due -= steps;
		return steps;
	}
}
