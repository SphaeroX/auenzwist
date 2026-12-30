/** Which bar a piece goes on with after a change, and that its two voices keep out of each other's way. */
import { describe, expect, it } from "vitest";
import { MusicPlan, type PlannedNote } from "../../src/sound/music-plan";
import { CALM_SECTIONS, type Line } from "../../src/sound/pieces";
import { barOf, type Mood, SECTION_BARS } from "../../src/sound/score";
import { pitchOf } from "../../src/sound/tones";

const SEED = 4;
const BAR = 2.5;
type Change = readonly [from: number, mood: Mood];

/** The bars that were played, in order: their piece, begin and number, found by their notes. */
function barsOf(notes: readonly PlannedNote[]) {
	const known = (["calm", "tense"] as const).flatMap((mood) =>
		Array.from({ length: 64 }, (_, index) => ({
			mood,
			index,
			text: barOf(mood, SEED, index)
				.map(({ tone, gain }) => `${tone} ${gain}`)
				.join(),
		})),
	);
	const played = new Map<string, PlannedNote[]>();
	const starts = new Map<Mood, number>();
	for (const note of notes) {
		// The first note of a bar always lies on its first beat.
		const begin = starts.get(note.mood);
		const at =
			begin === undefined || note.start >= begin + BAR - 1e-6
				? note.start
				: begin;
		starts.set(note.mood, at);
		const key = `${note.mood} ${at}`;
		played.set(key, [...(played.get(key) ?? []), note]);
	}
	return [...played.values()].map((bar) => {
		const text = bar.map(({ tone, gain }) => `${tone} ${gain}`).join();
		const mood = bar[0]?.mood;
		const found = known.find((one) => one.mood === mood && one.text === text);
		return { mood, start: bar[0]?.start ?? 0, index: found?.index };
	});
}

/** Plays through the changes, but draws no picture within the gap. */
function play(
	changes: readonly Change[],
	seconds: number,
	gap: readonly [from: number, to: number] = [0, 0],
) {
	const plan = new MusicPlan(SEED);
	const notes: PlannedNote[] = [];
	for (let i = 0; i < seconds * 60; i++) {
		const time = i / 60;
		if (time > gap[0] && time < gap[1]) continue;
		const mood = changes.findLast(([from]) => time >= from)?.[1] ?? "calm";
		notes.push(...plan.ahead(time, mood).notes);
	}
	return barsOf(notes);
}
/** Number of the first bar of a piece that begins after a moment. */
const firstAfter = (
	bars: ReturnType<typeof barsOf>,
	mood: Mood,
	time: number,
) => bars.find((bar) => bar.mood === mood && bar.start > time)?.index;
const lastBefore = (
	bars: ReturnType<typeof barsOf>,
	mood: Mood,
	time: number,
) => bars.findLast((bar) => bar.mood === mood && bar.start < time)?.index;
const nextSection = (index = Number.NaN) =>
	Math.ceil((index + 1) / SECTION_BARS) * SECTION_BARS;

describe("a piece that comes back", () => {
	it("goes on with the next section, not with the first bar", () => {
		const bars = play(
			[
				[0, "calm"],
				[30, "tense"],
				[90, "calm"],
			],
			110,
		);
		const last = lastBefore(bars, "calm", 60);
		expect(last).toBeGreaterThan(SECTION_BARS);
		expect(firstAfter(bars, "calm", 60)).toBe(nextSection(last));
		expect(firstAfter(bars, "tense", 0)).toBe(0);
	});

	it("does so too when the other piece was only heard for a moment", () => {
		for (const back of [33, 34, 36, 38]) {
			const bars = play(
				[
					[0, "calm"],
					[30, "tense"],
					[back, "calm"],
				],
				60,
			);
			const calm = bars.filter(({ mood }) => mood === "calm");
			// Until the change the bars are numbered without a hole.
			const at = calm.findIndex(({ index }, i) => index !== i);
			expect(at, `back at ${back}`).toBeGreaterThan(SECTION_BARS);
			expect(calm[at]?.index, `back at ${back}`).toBe(
				nextSection(calm[at - 1]?.index),
			);
		}
	});

	it("does so too when the pictures stood still during the change", () => {
		const bars = play(
			[
				[0, "calm"],
				[30, "tense"],
				[130, "calm"],
			],
			150,
			[32, 100],
		);
		const last = lastBefore(bars, "calm", 60);
		expect(last).toBeGreaterThan(SECTION_BARS);
		expect(firstAfter(bars, "calm", 60)).toBe(nextSection(last));
	});

	it("begins a section after a gap, never in the middle of a tune", () => {
		const bars = play([[0, "calm"]], 120, [30, 100]);
		const last = lastBefore(bars, "calm", 60);
		expect(firstAfter(bars, "calm", 60)).toBe(nextSection(last));
	});
});

/** The pitch of a line at every quarter of a beat, `null` for a rest. */
const heardIn = (line: Line, bar: number) =>
	(line[bar] ?? "").split(" ").flatMap((text) => {
		const [note = "-", beats] = text.split("/");
		const pitch = note === "-" ? null : pitchOf(note);
		return Array.from({ length: Number(beats) * 4 }, () => pitch);
	});

describe("the second voice of the calm piece", () => {
	it("lies above the tune, never on it and never a semitone beside it", () => {
		for (const [i, { tune, descant }] of CALM_SECTIONS.entries()) {
			for (let bar = 0; bar < SECTION_BARS; bar++) {
				const low = heardIn(tune, bar);
				for (const [quarter, high] of heardIn(descant, bar).entries()) {
					const below = low[quarter] ?? null;
					if (high === null || below === null) continue;
					const place = `section ${i + 1}, bar ${bar + 1}, beat ${1 + quarter / 4}`;
					expect(high, place).toBeGreaterThan(below);
					expect([1, 11], place).not.toContain((high - below) % 12);
				}
			}
		}
	});

	it("never goes along with the tune in fifths or octaves", () => {
		for (const [i, { tune, descant }] of CALM_SECTIONS.entries()) {
			const all = (line: Line) => line.flatMap((_, bar) => heardIn(line, bar));
			const [low, high] = [all(tune), all(descant)];
			for (let at = 1; at < low.length; at++) {
				const [a, b, c, d] = [low[at - 1], high[at - 1], low[at], high[at]];
				if (a == null || b == null || c == null || d == null) continue;
				if (a === c || b === d) continue;
				const [before, after] = [(b - a) % 12, (d - c) % 12];
				const place = `section ${i + 1}, bar ${Math.floor(at / 12) + 1}`;
				expect(before === after && [0, 7].includes(after), place).toBe(false);
			}
		}
	});
});
