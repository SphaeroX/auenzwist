/** The two pieces and their tones: always in the key, no empty bar, no click and no overload. */
import { describe, expect, it } from "vitest";
import {
	barOf,
	METERS,
	type Mood,
	type Note,
	SECTION_BARS,
} from "../../src/sound/score";
import { renderTone, TONES, type Tone } from "../../src/sound/tones";

const RATE = 22_050;
const MOODS: readonly Mood[] = ["calm", "tense"];
const toneOf = (name: string) =>
	TONES.find((tone) => tone.name === name) as Tone;
/** Bars of the whole piece in one line, long enough for every section and many ornaments. */
const bars = (mood: Mood, seed: number, count = 96) =>
	Array.from({ length: count }, (_, i) => barOf(mood, seed, i));
const kindsIn = (notes: readonly Note[]) =>
	new Set(notes.map(({ tone }) => toneOf(tone).kind));
const sections = (mood: Mood, seed: number, count = 96) =>
	Array.from({ length: count / SECTION_BARS }, (_, i) =>
		bars(mood, seed, count)
			.slice(i * SECTION_BARS, (i + 1) * SECTION_BARS)
			.flat(),
	);

describe.each(MOODS)("the %s piece", (mood) => {
	it("is the same for the same seed and another for another one", () => {
		expect(bars(mood, 7)).toEqual(bars(mood, 7));
		expect(bars(mood, 7)).not.toEqual(bars(mood, 8));
	});

	it("goes on for ever, also from a bar in the middle", () => {
		expect(barOf(mood, 7, 40)).toEqual(bars(mood, 7)[40]);
		expect(barOf(mood, 7, 100_003).length).toBeGreaterThan(0);
	});

	it("only has tones of its key", () => {
		// D E F G A and C, with B in the Dorian and B flat in the Aeolian mode.
		const key = new Set([2, 4, 5, 7, 9, 0, mood === "calm" ? 11 : 10]);
		for (const seed of [1, 2, 3]) {
			for (const { tone } of bars(mood, seed).flat()) {
				const { kind, pitch } = toneOf(tone);
				if (kind !== "drum") expect(key, tone).toContain(pitch % 12);
			}
		}
	});

	it("fills every bar and never leaves it", () => {
		const { beats } = METERS[mood];
		for (const [i, notes] of bars(mood, 5).entries()) {
			const plucked = notes.filter(({ tone }) => toneOf(tone).kind === "lute");
			expect(Math.min(...plucked.map(({ beat }) => beat)), `${i}`).toBe(0);
			// No silent beat: something is struck or still sounds in each of them.
			for (let beat = 0; beat < beats; beat++) {
				const sounds = plucked.some(
					(note) => note.beat < beat + 1 && note.beat + note.beats > beat,
				);
				expect(sounds, `bar ${i}, beat ${beat}`).toBe(true);
			}
			for (const { beat, beats: length, gain, tone } of notes) {
				expect(beat).toBeGreaterThanOrEqual(0);
				expect(beat).toBeLessThan(beats);
				expect(length).toBeGreaterThan(0);
				// Only the drone sounds on into the next bars.
				if (toneOf(tone).kind !== "drone") {
					expect(beat + length).toBeLessThanOrEqual(beats + 1e-9);
				}
				expect(gain).toBeGreaterThan(0);
				expect(gain).toBeLessThanOrEqual(1);
			}
		}
	});
});

describe("the players", () => {
	it("are lute and drone in peace, with a shawm in every second section", () => {
		for (const [i, notes] of sections("calm", 11).entries()) {
			const kinds = kindsIn(notes);
			expect([kinds.has("lute"), kinds.has("drone")]).toEqual([true, true]);
			expect(kinds.has("shawm"), `section ${i}`).toBe(i % 2 === 1);
			expect(kinds.has("drum")).toBe(false);
		}
	});

	it("are drum, low lute and short calls of the shawm in danger", () => {
		for (const notes of sections("tense", 11)) {
			expect(kindsIn(notes)).toEqual(
				new Set(["lute", "drum", "shawm", "drone"]),
			);
			for (const { tone, beats } of notes) {
				const { kind, pitch } = toneOf(tone);
				if (kind === "lute") expect(pitch).toBeLessThanOrEqual(57);
				if (kind === "shawm") expect(beats).toBeLessThanOrEqual(1);
			}
		}
	});

	it("play the four calm sections in changing order, none twice in a row", () => {
		const orders = new Set<string>();
		for (let seed = 1; seed <= 20; seed++) {
			// The first struck bass tells the sections apart only together with the melody.
			const heard = sections("calm", seed, 64).map((notes) =>
				notes
					.filter(
						({ tone, beats }) => toneOf(tone).kind === "lute" && beats > 2,
					)
					.map(({ tone }) => tone)
					.join(),
			);
			for (let i = 1; i < heard.length; i++) {
				expect(heard[i], `seed ${seed}, section ${i}`).not.toBe(heard[i - 1]);
			}
			orders.add(heard.slice(0, 4).join("|"));
		}
		expect(orders.size).toBeGreaterThan(5);
	});

	it("keep bars of the same length, so that one piece can follow the other", () => {
		const seconds = MOODS.map((mood) => {
			const { beats, tempo } = METERS[mood];
			return (beats * 60) / tempo;
		});
		expect(seconds).toEqual([2.5, 2.5]);
	});
});

describe("the tones", () => {
	const waves = new Map(TONES.map((tone) => [tone, renderTone(tone, RATE)]));

	it("are the planned instruments, together about 8 MB", () => {
		const count = (kind: Tone["kind"]) =>
			TONES.filter((tone) => tone.kind === kind).length;
		expect(["lute", "shawm", "drum"].map((k) => count(k as "lute"))).toEqual([
			25, 12, 3,
		]);
		expect(new Set(TONES.map(({ name }) => name)).size).toBe(TONES.length);
		let bytes = 0;
		for (const wave of waves.values()) bytes += wave.byteLength;
		expect(bytes).toBeLessThan(9_000_000);
	});

	it("are finite, never above 1, and begin and end at 0", () => {
		for (const [{ name }, wave] of waves) {
			let most = 0;
			for (const value of wave) {
				if (!Number.isFinite(value)) throw new Error(name);
				most = Math.max(most, Math.abs(value));
			}
			expect(most, name).toBeGreaterThan(0.2);
			expect(most, name).toBeLessThanOrEqual(1);
			expect(Math.abs(wave[0] ?? 1), name).toBeLessThan(1e-6);
			expect(Math.abs(wave.at(-1) ?? 1), name).toBeLessThan(1e-6);
		}
	});

	it("have the pitch that their name says", () => {
		for (const [{ name, kind, pitch }, wave] of waves) {
			if (kind === "drum" || kind === "drone") continue;
			const wanted = 440 * 2 ** ((pitch - 69) / 12);
			const cents = 1200 * Math.log2(pitchOf(wave, wanted) / wanted);
			expect(Math.abs(cents), `${name}: ${cents.toFixed(1)}`).toBeLessThan(6);
		}
	});

	it("are long enough for the longest note of their player", () => {
		const longest = new Map<string, number>();
		for (const mood of MOODS) {
			const beat = 60 / METERS[mood].tempo;
			for (const { tone, beats } of bars(mood, 3).flat()) {
				const seconds = beats * beat;
				longest.set(tone, Math.max(longest.get(tone) ?? 0, seconds));
			}
		}
		for (const [tone, wave] of waves) {
			if (tone.kind !== "shawm" && tone.kind !== "drone") continue;
			const seconds = longest.get(tone.name) ?? 0;
			expect(wave.length / RATE, tone.name).toBeGreaterThan(seconds);
		}
	});

	it("let the drone go over into itself without a gap", () => {
		for (const [{ kind, name }, wave] of waves) {
			if (kind !== "drone") continue;
			const step = 5 * RATE;
			const level = (from: number, to: number) => {
				let sum = 0;
				for (let n = Math.round(from); n < to; n++) {
					const value = (wave[n] ?? 0) + (wave[n + step] ?? 0);
					sum += value * value;
				}
				return Math.sqrt(sum / (to - from));
			};
			const middle = level(2 * RATE, 3 * RATE);
			for (let part = 0; part < 10; part++) {
				const change =
					level(part * 0.1 * RATE, (part + 1) * 0.1 * RATE) / middle;
				expect(change, `${name} ${part}`).toBeGreaterThan(0.75);
				expect(change, `${name} ${part}`).toBeLessThan(1.3);
			}
		}
	});
});

/** The strongest frequency within a semitone of the wanted one, in the sounding middle. */
function pitchOf(wave: Float32Array, wanted: number): number {
	const from = Math.floor(0.05 * RATE);
	const length = Math.min(wave.length - from, Math.floor(1.2 * RATE));
	const heard = Float64Array.from(
		{ length },
		(_, n) =>
			(wave[from + n] ?? 0) *
			(0.5 - 0.5 * Math.cos((2 * Math.PI * n) / length)),
	);
	const strength = (frequency: number) => {
		let [real, imaginary, x, y] = [0, 0, 1, 0];
		const angle = (2 * Math.PI * frequency) / RATE;
		const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
		for (const value of heard) {
			real += value * x;
			imaginary += value * y;
			[x, y] = [x * cos - y * sin, x * sin + y * cos];
		}
		return real * real + imaginary * imaginary;
	};
	let best = wanted;
	let most = 0;
	for (let cents = -100; cents <= 100; cents += 4) {
		const frequency = wanted * 2 ** (cents / 1200);
		const now = strength(frequency);
		if (now > most) [most, best] = [now, frequency];
	}
	return best;
}
