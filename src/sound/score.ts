/** Turns the two pieces into notes, bar by bar and without an end. The same seed plays the same. */

import { chanceOf } from "./chance";
import {
	CALM_SECTIONS,
	type CalmSection,
	type Chord,
	type Line,
	TENSE_SECTIONS,
	type TenseSection,
} from "./pieces";

export type Mood = "calm" | "tense";
export interface Note {
	/** Name in `TONES`. */
	tone: string;
	/** Begin and length in beats of its bar. */
	beat: number;
	beats: number;
	/** 0 to 1. */
	gain: number;
}

export const SECTION_BARS = 8;
/** Beats of a bar, and beats in a minute. */
export const METERS: Readonly<Record<Mood, { beats: number; tempo: number }>> =
	{
		calm: { beats: 3, tempo: 72 },
		tense: { beats: 4, tempo: 96 },
	};

/** How loud each part of the ensemble plays. */
const LOUD = {
	calm: { tune: 0.46, bass: 0.36, chord: 0.17, descant: 0.15, drone: 0.12 },
	tense: {
		run: 0.4,
		call: 0.15,
		drone: 0.12,
		D: 0.5,
		L: 0.24,
		R: 0.14,
	},
} as const;
const STROKES = { D: "drum deep", L: "drum light", R: "drum rim" } as const;
/** A drone sounds over two bars and a little longer, while the next one swells. */
const DRONE_BARS = 2;
/** Share of the notes of a tune that are adorned, and the length of the note before. */
const ADORNED = 0.2;
const GRACE = 0.16;

/** The tones up to the highest one of the lute, for the neighbour above a note. */
const DORIAN = "G3 A3 B3 C4 D4 E4 F4 G4 A4 B4 C5 D5".split(" ");

/** The notes of a written bar, without its rests. */
function read(bar: string): { note: string; beat: number; beats: number }[] {
	let beat = 0;
	return bar.split(" ").flatMap((text) => {
		const [note = "", length] = text.split("/");
		const beats = Number(length);
		const begin = beat;
		beat += beats;
		return note === "-" ? [] : [{ note, beat: begin, beats }];
	});
}
const barIn = (line: Line, bar: number) => read(line[bar] ?? "");

/** Order of the four sections in one round. No section follows itself, also across rounds. */
function roundOf(seed: number, round: number): number[] {
	const shuffled = (which: number) => {
		const random = chanceOf(seed, which, 1);
		const order = CALM_SECTIONS.map((_, i) => i);
		for (let i = order.length - 1; i > 0; i--) {
			const j = Math.floor(random() * (i + 1));
			const [a, b] = [order[i] as number, order[j] as number];
			order[i] = b;
			order[j] = a;
		}
		return order;
	};
	const order = shuffled(round);
	// The exchange below never touches the last one, so the round before ends as shuffled.
	if (round > 0 && order[0] === shuffled(round - 1).at(-1)) {
		const [a, b] = [order[0] as number, order[1] as number];
		order[0] = b;
		order[1] = a;
	}
	return order;
}

function tuneOf(
	line: Line,
	bar: number,
	loud: number,
	random: () => number,
): Note[] {
	return barIn(line, bar).flatMap(({ note, beat, beats }) => {
		const gain = loud * (0.88 + 0.24 * random());
		const isAdorned = beats >= 1 && random() < ADORNED;
		const above = DORIAN[DORIAN.indexOf(note) + 1];
		if (!isAdorned || !above) {
			return [{ tone: `lute ${note}`, beat, beats, gain }];
		}
		return [
			{ tone: `lute ${above}`, beat, beats: GRACE, gain: gain * 0.7 },
			{
				tone: `lute ${note}`,
				beat: beat + GRACE,
				beats: beats - GRACE,
				gain,
			},
		];
	});
}

/** Bass on the first beat, the chord above it plucked in one of three ways. */
function chordOf([root, low, high]: Chord, random: () => number): Note[] {
	const { bass, chord } = LOUD.calm;
	const ways: readonly (readonly (readonly [string, number])[])[] = [
		[
			[low, 1],
			[high, 2],
		],
		[
			[high, 1],
			[low, 1.5],
			[high, 2],
		],
		[
			[low, 0.5],
			[high, 1],
			[low, 2],
			[high, 2.5],
		],
	];
	const strokes = ways[Math.floor(random() * ways.length)] ?? [];
	return [
		{ tone: `lute ${root}`, beat: 0, beats: 3, gain: bass },
		...strokes.map(([note, beat]) => ({
			tone: `lute ${note}`,
			beat,
			beats: Math.min(1, METERS.calm.beats - beat),
			gain: chord * (0.85 + 0.3 * random()),
		})),
	];
}

function droneOf(name: string, mood: Mood, index: number): Note[] {
	if (index % DRONE_BARS) return [];
	const beats = DRONE_BARS * METERS[mood].beats;
	return [{ tone: `drone ${name}`, beat: 0, beats, gain: LOUD[mood].drone }];
}

function calmBar(seed: number, index: number): Note[] {
	const section = Math.floor(index / SECTION_BARS);
	const bar = index % SECTION_BARS;
	const count = CALM_SECTIONS.length;
	const order = roundOf(seed, Math.floor(section / count));
	const { chords, tune, descant } = CALM_SECTIONS[
		order[section % count] as number
	] as CalmSection;
	const random = chanceOf(seed, index, 2);
	const hasShawm = section % 2 === 1;
	const loud = LOUD.calm.tune * (hasShawm ? 0.85 : 1);
	const melody = tuneOf(tune, bar, loud, random);
	// Two hands never pluck the same string at the same time.
	const chord = chordOf(chords[bar] as Chord, random).filter(
		({ tone, beat }) =>
			!melody.some((note) => note.tone === tone && note.beat === beat),
	);
	return [
		...droneOf("open", "calm", index),
		...chord,
		...melody,
		...(hasShawm ? shawmOf(descant, bar, LOUD.calm.descant) : []),
	];
}

const shawmOf = (line: Line, bar: number, gain: number): Note[] =>
	barIn(line, bar).map(({ note, beat, beats }) => ({
		tone: `shawm ${note}`,
		beat,
		beats,
		gain,
	}));

function tenseBar(seed: number, index: number): Note[] {
	const section = Math.floor(index / SECTION_BARS);
	const bar = index % SECTION_BARS;
	const { run, call, drum } = TENSE_SECTIONS[
		section % TENSE_SECTIONS.length
	] as TenseSection;
	const random = chanceOf(seed, index, 3);
	const strokes = [...(drum[bar] ?? "")].flatMap((sign, i): Note[] => {
		// A light stroke now and then where none is written.
		const isExtra = sign === "-" && random() < 0.12;
		const stroke = isExtra ? "R" : (sign as "D" | "L" | "R" | "-");
		if (stroke === "-") return [];
		const gain = LOUD.tense[stroke] * (0.85 + 0.3 * random());
		return [{ tone: STROKES[stroke], beat: i / 2, beats: 0.5, gain }];
	});
	return [
		...droneOf("fifth", "tense", index),
		...barIn(run, bar).map(({ note, beat, beats }) => ({
			tone: `lute ${note}`,
			beat,
			beats,
			// The beat itself weighs more than what lies between.
			gain: LOUD.tense.run * (beat % 1 ? 0.75 : 1) * (0.9 + 0.2 * random()),
		})),
		...strokes,
		...shawmOf(call, bar, LOUD.tense.call),
	];
}

/** All notes that begin in a bar. `index` counts from the first bar of the piece. */
export const barOf = (mood: Mood, seed: number, index: number): Note[] =>
	mood === "calm" ? calmBar(seed, index) : tenseBar(seed, index);
