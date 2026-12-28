/** Sounds of battle, computed from noise and swinging tones. There are no files. */

export const VOICES = [
	"blade",
	"shield",
	"bow",
	"arrow",
	"hooves",
	"wall",
	"timber",
	"mason",
	"collapse",
	"sling",
	"impact",
	"ram",
	"fire",
	"bees",
] as const;
export type Voice = (typeof VOICES)[number];

/** Partial tone: frequency in Hz, share, seconds until it has nearly died away. */
type Tone = readonly [frequency: number, share: number, seconds: number];
interface Recipe {
	seconds: number;
	tones: readonly Tone[];
	/** Noise: share, seconds until it has died away, and how dull it is from 0 to 1. */
	noise: readonly [share: number, seconds: number, dull: number];
	/** Seconds at which it is struck. */
	strokes: readonly number[];
	peak: number;
}

const RECIPES: Readonly<Record<Voice, Recipe>> = {
	// Steel on steel: high partials that do not fit together, soon silent.
	blade: {
		seconds: 0.55,
		tones: [
			[1870, 0.3, 0.3],
			[2740, 0.34, 0.24],
			[4130, 0.22, 0.16],
			[5650, 0.14, 0.09],
		],
		noise: [0.5, 0.03, 0.15],
		strokes: [0],
		peak: 0.55,
	},
	// Blade on a board covered with hide.
	shield: {
		seconds: 0.3,
		tones: [
			[148, 0.7, 0.12],
			[262, 0.4, 0.08],
			[610, 0.14, 0.04],
		],
		noise: [0.6, 0.05, 0.72],
		strokes: [0],
		peak: 0.75,
	},
	// The string hums, the arrow hisses away.
	bow: {
		seconds: 0.36,
		tones: [
			[172, 0.6, 0.12],
			[345, 0.24, 0.07],
		],
		noise: [0.24, 0.2, 0.45],
		strokes: [0],
		peak: 0.5,
	},
	// An arrow comes to rest in wood or earth.
	arrow: {
		seconds: 0.18,
		tones: [
			[235, 0.6, 0.05],
			[520, 0.2, 0.03],
		],
		noise: [0.6, 0.025, 0.6],
		strokes: [0],
		peak: 0.6,
	},
	// Three beats of a canter on soft ground.
	hooves: {
		seconds: 0.62,
		tones: [
			[84, 0.8, 0.08],
			[131, 0.35, 0.05],
		],
		noise: [0.5, 0.04, 0.86],
		strokes: [0, 0.13, 0.25],
		peak: 0.7,
	},
	// Iron on masonry, with a little rubble behind.
	wall: {
		seconds: 0.5,
		tones: [
			[96, 0.6, 0.13],
			[415, 0.2, 0.05],
			[1240, 0.12, 0.05],
		],
		noise: [0.7, 0.11, 0.62],
		strokes: [0, 0.09],
		peak: 0.8,
	},
	// An axe in a log: dull, short, and it splinters.
	timber: {
		seconds: 0.34,
		tones: [
			[176, 0.7, 0.1],
			[331, 0.4, 0.06],
			[890, 0.12, 0.03],
		],
		noise: [0.55, 0.06, 0.5],
		strokes: [0, 0.05],
		peak: 0.7,
	},
	// Hammer and chisel: two light strokes on stone.
	mason: {
		seconds: 0.46,
		tones: [
			[980, 0.34, 0.07],
			[1730, 0.3, 0.05],
			[2890, 0.14, 0.03],
		],
		noise: [0.4, 0.02, 0.3],
		strokes: [0, 0.24],
		peak: 0.42,
	},
	// Masonry gives way: a heavy fall, then stones that roll.
	collapse: {
		seconds: 0.98,
		tones: [
			[47, 0.7, 0.5],
			[83, 0.5, 0.3],
			[210, 0.16, 0.1],
		],
		noise: [0.95, 0.42, 0.86],
		strokes: [0, 0.08, 0.17, 0.3, 0.42, 0.57, 0.7],
		peak: 0.9,
	},
	// The arm creaks, swings up and strikes its stop; the sling hisses behind.
	sling: {
		seconds: 0.92,
		tones: [
			[72, 0.6, 0.26],
			[118, 0.5, 0.18],
			[263, 0.2, 0.09],
		],
		noise: [0.4, 0.3, 0.7],
		strokes: [0, 0.22, 0.27],
		peak: 0.8,
	},
	// A stone of a hundredweight on masonry, then rubble.
	impact: {
		seconds: 0.85,
		tones: [
			[54, 0.8, 0.3],
			[97, 0.4, 0.16],
			[388, 0.14, 0.05],
		],
		noise: [0.9, 0.22, 0.74],
		strokes: [0, 0.13, 0.24, 0.41],
		peak: 0.9,
	},
	// A log with an iron head: the boards boom, the chains rattle after.
	ram: {
		seconds: 0.7,
		tones: [
			[63, 0.8, 0.28],
			[127, 0.55, 0.16],
			[540, 0.12, 0.05],
		],
		noise: [0.5, 0.07, 0.68],
		strokes: [0, 0.16],
		peak: 0.85,
	},
	// Pitch burns with a low rush, and wood cracks in it.
	fire: {
		seconds: 0.95,
		tones: [
			[1320, 0.1, 0.012],
			[760, 0.12, 0.018],
		],
		noise: [0.5, 0.16, 0.8],
		strokes: [0, 0.07, 0.19, 0.26, 0.4, 0.47, 0.63, 0.74],
		peak: 0.42,
	},
	// Many wings, none quite in tune with the next.
	bees: {
		seconds: 0.97,
		tones: [
			[212, 0.4, 1.9],
			[227, 0.36, 1.7],
			[241, 0.3, 1.8],
			[455, 0.16, 1.4],
		],
		noise: [0.05, 0.8, 0.5],
		strokes: [0, 0.31, 0.58],
		peak: 0.34,
	},
};

/** Seconds in which every stroke swells and the end fades. */
const ATTACK = 0.002;
const RELEASE = 0.03;

/** The wave of a voice. The same `seed` gives the same wave, another one a slight variation. */
export function renderVoice(
	voice: Voice,
	rate: number,
	seed: number,
): Float32Array<ArrayBuffer> {
	const { seconds, tones, noise, strokes, peak } = RECIPES[voice];
	let state = (seed * 48_271 + voice.length * 7919) % 2_147_483_647;
	const random = () => {
		state = (state * 48_271) % 2_147_483_647;
		return state / 2_147_483_647;
	};
	for (let i = 0; i < 8; i++) random();
	const tune = 0.93 + 0.14 * random();
	const [share, fade, dull] = noise;
	const wave = new Float32Array(Math.floor(seconds * rate));
	for (const [i, begin] of strokes.entries()) {
		const strength = i === 0 ? 1 : 0.55 + 0.35 * random();
		let hiss = 0;
		for (let n = Math.floor(begin * rate); n < wave.length; n++) {
			const t = n / rate - begin;
			const swell = Math.min(1, Math.max(0, t) / ATTACK);
			let sum = 0;
			for (const [frequency, part, last] of tones) {
				const angle = 2 * Math.PI * frequency * tune * t;
				sum += part * Math.sin(angle) * Math.exp((-4 * t) / last);
			}
			hiss += (random() * 2 - 1 - hiss) * (1 - dull * 0.96);
			sum += share * hiss * (1 + dull * 2) * Math.exp((-4 * t) / fade);
			wave[n] = (wave[n] as number) + sum * swell * strength;
		}
	}
	let most = 0;
	for (const value of wave) most = Math.max(most, Math.abs(value));
	const end = RELEASE * rate;
	for (let n = 0; n < wave.length; n++) {
		const left = Math.min(1, (wave.length - 1 - n) / end);
		wave[n] = ((wave[n] as number) / (most || 1)) * peak * left;
	}
	return wave;
}
