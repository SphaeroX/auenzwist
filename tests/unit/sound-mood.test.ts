/** When the music grows tense, how long it stays so, and that it never changes within a bar. */
import { describe, expect, it } from "vitest";
import type { GameEvent, Snapshot } from "../../src/sim/protocol";
import { CALM, moodOf } from "../../src/sound/music-mood";
import { MusicPlan } from "../../src/sound/music-plan";
import type { Mood } from "../../src/sound/score";
import { snapshot } from "../support/state";

const HOLD = 30_000;
const event = (part: Partial<GameEvent>): GameEvent => ({
	kind: "underAttack",
	owner: 0,
	x: 5,
	y: 5,
	a: 0,
	...part,
});
const quiet = (tick: number) => snapshot({ tick });
const later = (first: Snapshot, ms: number, last = quiet(first.tick + 1)) =>
	moodOf(last, false, ms, moodOf(first, false, 0, CALM)).mood;

describe("the mood", () => {
	it("is calm at first, before a state and in a quiet match", () => {
		expect(CALM.mood).toBe("calm");
		expect(moodOf(null, false, 5, CALM).mood).toBe("calm");
		expect(moodOf(quiet(9), false, 5, CALM).mood).toBe("calm");
	});

	it.each([
		["an announced march", snapshot({ tick: 100, feudTick: 700 }), false],
		["an attack", snapshot({ events: [event({})] }), false],
		[
			"an attack on a wall",
			snapshot({ events: [event({ kind: "wallAttacked" })] }),
			false,
		],
		["all rights with the opponent", quiet(3), true],
	])("grows tense by %s", (_, state, foeHoldsAll) => {
		expect(moodOf(state, foeHoldsAll, 0, CALM).mood).toBe("tense");
	});

	it("is not moved by what happens to the opponent, nor by other news", () => {
		const events = [
			event({ owner: 1 }),
			event({ kind: "wallAttacked", owner: 1 }),
			event({ kind: "hungry" }),
			event({ kind: "squadLost" }),
		];
		expect(moodOf(snapshot({ events }), false, 0, CALM).mood).toBe("calm");
		const past = snapshot({ tick: 700, feudTick: 700 });
		expect(moodOf(past, false, 0, CALM).mood).toBe("calm");
	});

	it("stays tense for 30 seconds after the last cause", () => {
		const attack = snapshot({ tick: 1, events: [event({})] });
		expect(later(attack, HOLD - 100)).toBe("tense");
		expect(later(attack, HOLD)).toBe("calm");
		// A new cause begins the time anew.
		let memory = moodOf(attack, false, 0, CALM);
		const second = snapshot({ tick: 2, events: [event({})] });
		memory = moodOf(second, false, 20_000, memory);
		expect(moodOf(quiet(3), false, 49_900, memory).mood).toBe("tense");
		expect(moodOf(quiet(3), false, 50_000, memory).mood).toBe("calm");
	});

	it("counts an attack once, however often the same state is looked at", () => {
		const attack = snapshot({ tick: 1, events: [event({})] });
		let memory = moodOf(attack, false, 0, CALM);
		for (let ms = 100; ms < HOLD; ms += 100) {
			memory = moodOf(attack, false, ms, memory);
			expect(memory.mood).toBe("tense");
		}
		expect(moodOf(attack, false, HOLD, memory).mood).toBe("calm");
	});

	it("lasts as long as the cause itself lasts, also while the match is halted", () => {
		const march = snapshot({ tick: 100, feudTick: 700 });
		let memory = moodOf(march, false, 0, CALM);
		memory = moodOf(march, false, 5 * HOLD, memory);
		expect(memory.mood).toBe("tense");
		expect(moodOf(quiet(701), false, 6 * HOLD - 100, memory).mood).toBe(
			"tense",
		);
		expect(moodOf(quiet(701), false, 6 * HOLD, memory).mood).toBe("calm");
	});

	it("is calm as soon as the match is over", () => {
		const attack = snapshot({ tick: 1, events: [event({})] });
		const end = snapshot({ tick: 2, winner: 1, events: [event({})] });
		expect(later(attack, 100, end)).toBe("calm");
		expect(moodOf(end, true, 100, CALM).mood).toBe("calm");
	});
});

const BAR = 2.5;
const FADE = 3;

/** Asks the plan like the match does, sixty times a second. */
function play(moodAt: (time: number) => Mood, seconds: number, from = 0) {
	const plan = new MusicPlan(4);
	const notes: ReturnType<MusicPlan["ahead"]>["notes"] = [];
	const fades: ReturnType<MusicPlan["ahead"]>["fades"] = [];
	const asked: { time: number; first: number }[] = [];
	for (let time = from; time < from + seconds; time += 1 / 60) {
		const next = plan.ahead(time, moodAt(time));
		if (next.notes.length > 0) {
			const first = Math.min(...next.notes.map(({ start }) => start));
			asked.push({ time, first });
		}
		notes.push(...next.notes);
		fades.push(...next.fades);
	}
	return { notes, fades, asked, first: Math.min(...notes.map((n) => n.start)) };
}
const isBarLine = (time: number, first: number) => {
	const bars = (time - first) / BAR;
	return Math.abs(bars - Math.round(bars)) < 1e-6;
};

describe("the plan", () => {
	it("knows every note in good time, and none twice", () => {
		const { notes, asked } = play(() => "calm", 60);
		for (const { time, first } of asked) {
			expect(first).toBeGreaterThanOrEqual(time);
			expect(first).toBeLessThanOrEqual(time + 1.5);
		}
		const names = notes.map(({ start, tone }) => `${start.toFixed(4)} ${tone}`);
		expect(new Set(names).size).toBe(names.length);
		const starts = notes.map(({ start }) => start).sort((a, b) => a - b);
		for (let i = 1; i < starts.length; i++) {
			expect((starts[i] ?? 0) - (starts[i - 1] ?? 0)).toBeLessThan(BAR);
		}
	});

	it("changes at the end of a bar only, and fades over for 3 seconds", () => {
		for (const change of [10, 10.7, 11.3, 12.4]) {
			const { notes, fades, first } = play(
				(time) => (time < change ? "calm" : "tense"),
				30,
			);
			const [begin, out, into, ...more] = fades;
			expect(begin).toMatchObject({ mood: "calm", to: 1 });
			expect(out).toMatchObject({ mood: "calm", to: 0, seconds: FADE });
			expect(into).toMatchObject({ mood: "tense", to: 1, seconds: FADE });
			expect(more).toEqual([]);
			const at = into?.start ?? 0;
			expect(out?.start).toBe(at);
			expect(isBarLine(at, first)).toBe(true);
			expect(at).toBeGreaterThanOrEqual(change);
			// The next bar, or the one behind it where the next is already planned.
			expect(at).toBeLessThanOrEqual(change + 1.5 + BAR);
			const tense = notes.filter(({ mood }) => mood === "tense");
			expect(Math.min(...tense.map(({ start }) => start))).toBe(at);
			const calm = notes.filter(({ mood }) => mood === "calm");
			const last = Math.max(...calm.map(({ start }) => start));
			// The old piece plays on while it fades.
			expect(last).toBeGreaterThan(at + BAR);
			expect(last).toBeLessThan(at + 2 * BAR);
		}
	});

	it("lets one change end before the next begins", () => {
		const { fades } = play(
			(time) => (Math.floor(time) % 2 ? "calm" : "tense"),
			60,
		);
		const starts = [...new Set(fades.map(({ start }) => start))];
		expect(starts.length).toBeGreaterThan(3);
		for (let i = 1; i < starts.length; i++) {
			const gap = (starts[i] ?? 0) - (starts[i - 1] ?? 0);
			expect(gap).toBeGreaterThanOrEqual(FADE);
		}
	});

	it("begins anew after a gap instead of catching up", () => {
		const plan = new MusicPlan(4);
		for (let time = 0; time < 20; time += 0.1) plan.ahead(time, "calm");
		const late = plan.ahead(500, "calm");
		expect(late.notes.length).toBeGreaterThan(0);
		for (const { start } of late.notes) {
			expect(start).toBeGreaterThanOrEqual(500);
			expect(start).toBeLessThan(500 + 1.5 + BAR);
		}
	});
});
