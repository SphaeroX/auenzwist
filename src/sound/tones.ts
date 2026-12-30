/** The single tones of the music, computed from swinging partials and noise. There are no files. */

import { chanceOf } from "./chance";

export interface Tone {
	name: string;
	kind: "lute" | "shawm" | "drum" | "drone";
	/** Number of the key, 69 is the A of 440 Hz. For a drum only a name. */
	pitch: number;
}

const STEPS: Readonly<Record<string, number>> = {
	C: 0,
	D: 2,
	E: 4,
	F: 5,
	G: 7,
	A: 9,
	Bb: 10,
	B: 11,
};
/** "Bb3" is the B flat below the middle C. */
export function pitchOf(note: string): number {
	const step = STEPS[note.slice(0, -1)];
	const octave = Number(note.slice(-1));
	if (step === undefined || Number.isNaN(octave)) throw new Error(note);
	return 12 * (octave + 1) + step;
}

/** Every tone of both keys, from the lowest string to the highest fret. */
const LUTE =
	"D2 E2 F2 G2 A2 Bb2 B2 C3 D3 E3 F3 G3 A3 Bb3 B3 C4 D4 E4 F4 G4 A4 Bb4 B4 C5 D5";
const SHAWM = "C4 D4 E4 F4 G4 A4 Bb4 B4 C5 D5 E5 F5";
/** A deep stroke in the middle, a light one, and one on the wooden rim. */
const DRUMS = ["deep", "light", "rim"] as const;
/** On D alone, and with the fifth above it. */
const DRONES = ["open", "fifth"] as const;

export const TONES: readonly Tone[] = [
	...DRONES.map((name) => ({
		name: `drone ${name}`,
		kind: "drone" as const,
		pitch: pitchOf("D2"),
	})),
	...LUTE.split(" ").map((note) => ({
		name: `lute ${note}`,
		kind: "lute" as const,
		pitch: pitchOf(note),
	})),
	...SHAWM.split(" ").map((note) => ({
		name: `shawm ${note}`,
		kind: "shawm" as const,
		pitch: pitchOf(note),
	})),
	...DRUMS.map((name, i) => ({
		name: `drum ${name}`,
		kind: "drum" as const,
		pitch: i,
	})),
];

type Wave = Float32Array<ArrayBuffer>;
const TURN = 2 * Math.PI;
const PEAK = 0.9;
const frequencyOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

/** Seconds in which a tone swells from and falls back to silence. Without them it clicks. */
interface Edges {
	swell: number;
	fade: number;
}
/** Computes a wave from its values over time, lets it swell and fade, and evens out its peak. */
function shaped(
	seconds: number,
	rate: number,
	{ swell, fade }: Edges,
	valueAt: (t: number) => number,
): Wave {
	const wave = new Float32Array(Math.floor(seconds * rate));
	const last = wave.length - 1;
	let most = 0;
	for (let n = 0; n <= last; n++) {
		const t = n / rate;
		const begin = Math.sin((Math.PI / 2) * Math.min(1, t / swell)) ** 2;
		const left = Math.min(1, (last - n) / rate / fade);
		const value = valueAt(t) * begin * Math.sin((Math.PI / 2) * left) ** 2;
		wave[n] = value;
		most = Math.max(most, Math.abs(value));
	}
	for (let n = 0; n <= last; n++) {
		wave[n] = ((wave[n] as number) / (most || 1)) * PEAK;
	}
	return wave;
}

interface Partial {
	/** In Hz. */
	frequency: number;
	share: number;
	/** How fast it dies away, 0 for never. */
	fade?: number;
	/** Angle at the beginning. */
	angle?: number;
}
/** Sums up partials sample by sample. Turning a pointer is ten times as fast as a sine. */
function swinging(partials: readonly Partial[], rate: number): () => number {
	const pointers = partials.map(({ frequency, share, fade = 0, angle = 0 }) => {
		const turn = (TURN * frequency) / rate;
		const loss = Math.exp(-fade / rate);
		return {
			x: share * Math.cos(angle),
			y: share * Math.sin(angle),
			cos: loss * Math.cos(turn),
			sin: loss * Math.sin(turn),
		};
	});
	return () => {
		let sum = 0;
		for (const pointer of pointers) {
			const { x, y, cos, sin } = pointer;
			sum += y;
			pointer.x = x * cos - y * sin;
			pointer.y = x * sin + y * cos;
		}
		return sum;
	};
}

/** A course of two gut strings that are never quite in tune, plucked close to the rose. */
function lute(pitch: number, rate: number): Wave {
	const base = frequencyOf(pitch);
	const height = (pitch - 38) / 36;
	const seconds = 2.4 - 0.8 * height;
	const random = chanceOf(pitch);
	const partials: Partial[] = [];
	for (let n = 1; n <= 14 && base * n < 7500; n++) {
		const share = Math.sin((Math.PI * n) / 5.3) / n ** 1.15;
		const fade = (1.5 + 1.3 * height) * (1 + 0.32 * (n - 1));
		for (const cents of [-1.2, 1.2]) {
			const frequency = base * n * 2 ** (cents / 1200);
			partials.push({ frequency, share, fade });
		}
	}
	const strings = swinging(partials, rate);
	let hiss = 0;
	return shaped(seconds, rate, { swell: 0.003, fade: 0.15 }, (t) => {
		// The fingertip on the string.
		hiss += (random() * 2 - 1 - hiss) * 0.4;
		return strings() + 0.5 * hiss * Math.exp(-t / 0.009);
	});
}

/** A double reed in a narrow wooden bore: strong in the middle partials, its tone trembles late. */
function shawm(pitch: number, rate: number): Wave {
	const base = frequencyOf(pitch);
	const hill = (frequency: number, middle: number, width: number) =>
		Math.exp(-(((frequency - middle) / width) ** 2));
	const shares: number[] = [];
	for (let n = 1; base * n < 6000; n++) {
		const frequency = base * n;
		const body = 0.3 + hill(frequency, 1150, 480);
		const edge = 0.35 * hill(frequency, 2600, 600);
		shares.push((body + edge) / n ** 0.7 / (1 + (frequency / 3200) ** 4));
	}
	const random = chanceOf(pitch, 2);
	let breath = 0;
	return shaped(2.75, rate, { swell: 0.07, fade: 0.2 }, (t) => {
		const late = Math.min(1, Math.max(0, t - 0.45) / 0.6);
		const tremble = late * 0.0009 * Math.sin(TURN * 5.1 * t);
		const turn = TURN * base * (t + tremble / 5.1);
		// Each multiple of the angle follows from the two before it.
		const twice = 2 * Math.cos(turn);
		let [sum, before, sine] = [0, 0, Math.sin(turn)];
		for (const share of shares) {
			sum += share * sine;
			[before, sine] = [sine, twice * sine - before];
		}
		breath += (random() * 2 - 1 - breath) * 0.5;
		return sum * (1 + 0.05 * late * Math.sin(TURN * 5.1 * t)) + 0.03 * breath;
	});
}

interface Skin {
	seconds: number;
	base: number;
	/** How much higher the skin sounds in the moment of the stroke. */
	drop: number;
	fade: number;
	noise: readonly [share: number, seconds: number, dull: number];
}
const SKINS: Readonly<Record<(typeof DRUMS)[number], Skin>> = {
	deep: {
		seconds: 0.9,
		base: 74,
		drop: 0.35,
		fade: 0.2,
		noise: [0.5, 0.018, 0.12],
	},
	light: {
		seconds: 0.45,
		base: 148,
		drop: 0.18,
		fade: 0.085,
		noise: [0.7, 0.03, 0.3],
	},
	rim: {
		seconds: 0.2,
		base: 410,
		drop: 0.02,
		fade: 0.025,
		noise: [0.8, 0.012, 0.6],
	},
};
/** Tones of a round skin do not fit together. That is why a drum has no clear pitch. */
const SKIN_TONES = [
	[1, 1],
	[1.59, 0.45],
	[2.14, 0.28],
	[2.65, 0.14],
] as const;

function drum(name: (typeof DRUMS)[number], rate: number): Wave {
	const { seconds, base, drop, fade, noise } = SKINS[name];
	const [share, last, open] = noise;
	const random = chanceOf(base);
	let hiss = 0;
	return shaped(seconds, rate, { swell: 0.002, fade: 0.05 }, (t) => {
		const turn = TURN * base * (t + drop * 0.03 * (1 - Math.exp(-t / 0.03)));
		let sum = 0;
		for (const [ratio, part] of SKIN_TONES) {
			sum += part * Math.sin(ratio * turn) * Math.exp((-t * ratio) / fade);
		}
		hiss += (random() * 2 - 1 - hiss) * open;
		return sum + (share * hiss * Math.exp(-t / last)) / Math.sqrt(open);
	});
}

/** A new drone begins every five seconds, while the one before fades. */
const DRONE_SECONDS = 6;
/** All its frequencies return after five seconds, so the next drone goes on in step. */
const evenly = (frequency: number) => Math.round(frequency * 5) / 5;

/** Pipes that are always blown. */
function drone(name: (typeof DRONES)[number], rate: number): Wave {
	const pipes = name === "fifth" ? [1, 1.5] : [1, 2];
	const partials: Partial[] = [];
	for (const [i, ratio] of pipes.entries()) {
		for (let n = 1; n <= 9; n++) {
			const frequency = evenly(frequencyOf(pitchOf("D2")) * ratio * n);
			const share = (i === 0 ? 1 : 0.6) / n ** 1.25;
			// Each begins elsewhere, or all of them would meet in one sharp peak.
			const angle = partials.length ** 2 * 0.7;
			partials.push({ frequency, share, angle });
		}
	}
	const blown = swinging(partials, rate);
	const edges = { swell: 1, fade: 1 };
	return shaped(DRONE_SECONDS, rate, edges, (t) => {
		return blown() * (1 + 0.08 * Math.sin(TURN * 0.4 * t));
	});
}

/** The wave of a tone, always the same one. */
export function renderTone({ name, kind, pitch }: Tone, rate: number): Wave {
	const variant = name.slice(kind.length + 1);
	switch (kind) {
		case "lute":
			return lute(pitch, rate);
		case "shawm":
			return shawm(pitch, rate);
		case "drum":
			return drum(variant as (typeof DRUMS)[number], rate);
		case "drone":
			return drone(variant as (typeof DRONES)[number], rate);
	}
}
