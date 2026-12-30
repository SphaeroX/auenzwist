/**
 * The two pieces of music, composed for Auenzwist. No tune is handed down or taken from elsewhere.
 *
 * A line is a list of bars. In a bar stands every note with its length in beats, "-" is a rest.
 */

export type Line = readonly string[];
/** Root in the bass and the two tones that are plucked above it. */
export type Chord = readonly [root: string, low: string, high: string];

const Dm: Chord = ["D3", "F3", "A3"];
const DEEP: Chord = ["D2", "A2", "F3"];
const C: Chord = ["C3", "E3", "G3"];
const F: Chord = ["F2", "A3", "C4"];
const G: Chord = ["G2", "D3", "B3"];
const Am: Chord = ["A2", "E3", "C4"];

export interface CalmSection {
	chords: readonly Chord[];
	/** Tune of the lute. */
	tune: Line;
	/** Second voice for the shawm. It lies above the tune and never on the same tone. */
	descant: Line;
}

/** Eight bars each in D Dorian. All of them end so that any other can follow. */
export const CALM_SECTIONS: readonly CalmSection[] = [
	{
		chords: [DEEP, Dm, C, C, Dm, F, C, DEEP],
		tune: [
			"D4/1 A4/1.5 G4/.5",
			"F4/1 E4/.5 F4/.5 D4/1",
			"E4/1 G4/1.5 F4/.5",
			"E4/2 C4/1",
			"D4/1 F4/1 A4/1",
			"C5/1.5 B4/.5 A4/1",
			"G4/1 E4/1.5 C4/.5",
			"D4/3",
		],
		descant: [
			"-/3",
			"A4/2 F4/1",
			"G4/1 C5/2",
			"C5/1 G4/2",
			"F4/1 A4/1 D5/1",
			"F5/1 E5/1 C5/1",
			"C5/1 G4/2",
			"F4/3",
		],
	},
	{
		chords: [F, C, G, Dm, F, C, G, Am],
		tune: [
			"A4/1 C5/1 A4/1",
			"G4/1.5 A4/.5 G4/1",
			"B4/1 A4/.5 G4/.5 B4/1",
			"A4/2 F4/1",
			"F4/.5 G4/.5 A4/1 C5/1",
			"C5/1.5 D5/.5 G4/1",
			"B4/1 G4/1 D4/1",
			"E4/3",
		],
		descant: [
			"-/1 F5/2",
			"E5/2 C5/1",
			"D5/3",
			"D5/2 A4/1",
			"C5/2 F5/1",
			"E5/2 E5/1",
			"D5/2 B4/1",
			"C5/3",
		],
	},
	{
		chords: [DEEP, G, Dm, Am, F, G, Am, DEEP],
		tune: [
			"D4/1.5 C4/.5 D4/1",
			"B3/2 G3/1",
			"A3/1 D4/1 F4/1",
			"E4/1.5 D4/.5 C4/1",
			"A3/.5 C4/.5 F4/2",
			"G4/1 F4/.5 E4/.5 D4/1",
			"C4/1 E4/1 A3/1",
			"D4/3",
		],
		descant: [
			"-/1 F4/2",
			"G4/2 D4/1",
			"F4/1 A4/2",
			"C5/2 A4/1",
			"A4/3",
			"B4/2 G4/1",
			"A4/2 E4/1",
			"F4/3",
		],
	},
	{
		chords: [Dm, C, Dm, G, Dm, C, Am, DEEP],
		tune: [
			"A4/.5 G4/.5 F4/1 A4/1",
			"G4/.5 F4/.5 E4/1 G4/1",
			"F4/1 D4/.5 E4/.5 F4/1",
			"G4/1 B4/2",
			"A4/1 D5/1.5 C5/.5",
			"G4/1 E4/1.5 F4/.5",
			"E4/1 C4/.5 E4/.5 A4/1",
			"D4/3",
		],
		descant: [
			"-/2 D5/1",
			"C5/3",
			"A4/3",
			"D5/3",
			"F5/3",
			"E5/1 C5/2",
			"A4/2 C5/1",
			"A4/3",
		],
	},
];

export interface TenseSection {
	/** The low lute, driving on in halves of a beat. */
	run: Line;
	/** Calls of the shawm from afar. */
	call: Line;
	/** Strokes per half beat: D deep, L light, R rim, - none. */
	drum: Line;
}

/** Eight bars each in D Aeolian, over a drone on D and A. */
export const TENSE_SECTIONS: readonly TenseSection[] = [
	{
		run: [
			"D2/1 A2/.5 D3/.5 C3/.5 A2/.5 F2/.5 E2/.5",
			"D2/1 A2/.5 D3/.5 F3/.5 E3/.5 D3/.5 C3/.5",
			"Bb2/1 F2/.5 Bb2/.5 D3/.5 C3/.5 Bb2/.5 A2/.5",
			"C3/1 G2/.5 C3/.5 E3/.5 D3/.5 C3/.5 E2/.5",
			"D2/1 A2/.5 D3/.5 C3/.5 A2/.5 F2/.5 E2/.5",
			"D2/1 D3/.5 E3/.5 F3/1 D3/.5 A2/.5",
			"G2/1 D3/.5 G2/.5 Bb2/.5 A2/.5 G2/.5 F2/.5",
			"A2/1 E2/.5 A2/.5 C3/.5 Bb2/.5 A2/.5 E2/.5",
		],
		call: [
			"-/4",
			"-/2 A4/.5 A4/.5 D5/1",
			"-/4",
			"-/2 G4/.5 A4/.5 C5/1",
			"-/4",
			"-/1 A4/.5 Bb4/.5 A4/1 F4/1",
			"-/4",
			"-/2 E4/.5 F4/.5 E4/1",
		],
		drum: [
			"D-LDD-L-",
			"D-LDD-LR",
			"D-LDD-L-",
			"D-LDD-LL",
			"D-LDD-L-",
			"D-LDD-LR",
			"D-LDD-L-",
			"D-LDDLLL",
		],
	},
	{
		run: [
			"Bb2/.5 Bb2/.5 F3/.5 D3/.5 Bb2/.5 C3/.5 D3/.5 F3/.5",
			"C3/.5 C3/.5 G3/.5 E3/.5 C3/.5 D3/.5 E3/.5 G3/.5",
			"D3/1 A3/.5 F3/.5 E3/.5 D3/.5 C3/.5 A2/.5",
			"D2/1.5 D2/.5 A2/1 D3/1",
			"G2/.5 G2/.5 D3/.5 Bb2/.5 G2/.5 A2/.5 Bb2/.5 D3/.5",
			"F2/.5 F2/.5 C3/.5 A2/.5 F2/.5 G2/.5 A2/.5 C3/.5",
			"E2/1 G2/.5 Bb2/.5 A2/1 G2/.5 E2/.5",
			"D2/1.5 A2/.5 D2/1 E2/.5 F2/.5",
		],
		call: [
			"-/2 D5/1 C5/.5 Bb4/.5",
			"-/4",
			"A4/1 -/3",
			"-/4",
			"-/2 Bb4/1 A4/.5 G4/.5",
			"-/4",
			"-/2 E4/.5 G4/.5 E4/1",
			"D4/1 -/3",
		],
		drum: [
			"D-DLD-DL",
			"D-DLD-DL",
			"D-L-DDL-",
			"D--DL-LR",
			"D-DLD-DL",
			"D-DLD-DL",
			"D-L-DDL-",
			"D--DLLLL",
		],
	},
];
