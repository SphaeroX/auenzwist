/** Plays the music of a match. What it plays stands in `score.ts`, when in `music-plan.ts`. */

import type { Snapshot } from "../sim/protocol";
import type { AudioRoom } from "./audio-room";
import { CALM, moodOf } from "./music-mood";
import { type Fade, MusicPlan, type PlannedNote } from "./music-plan";
import { WAVE_RATE } from "./renderer";
import type { Mood } from "./score";
import type { SoundSettings } from "./sound-settings";

/** Share of the volume while the match is halted. */
const HALTED = 0.5;
/** Seconds until a new volume is nearly reached. */
const FOLLOW = 0.15;
/** Seconds in which a tone dies away once its time is over. */
const RELEASE = 0.18;
/** Both pieces together stay equally loud while one goes over into the other. */
const RISING = Float32Array.from({ length: 33 }, (_, i) =>
	Math.sin((Math.PI / 2) * (i / 32)),
);
const FALLING = RISING.toReversed();

export interface Music {
	/** Every state of the match, so that no attack is missed between two pictures. */
	hear(snapshot: Snapshot, now: number): void;
	/** Whether the opponent holds all three market rights. */
	foeHoldsAllRights: boolean;
	/** With every picture, and when the page is hidden. `now` in milliseconds. */
	update(isHalted: boolean, now: number): void;
	/** Closes the room as well. */
	dispose(): void;
}

interface Stage {
	audio: AudioContext;
	/** Loudness of the whole music. */
	master: GainNode;
	pieces: Record<Mood, GainNode>;
}

function build(audio: AudioContext): Stage {
	const master = audio.createGain();
	master.gain.value = 0;
	master.connect(audio.destination);
	const pieceOf = () => {
		const piece = audio.createGain();
		piece.gain.value = 0;
		piece.connect(master);
		return piece;
	};
	return { audio, master, pieces: { calm: pieceOf(), tense: pieceOf() } };
}

export function createMusic(
	settings: SoundSettings,
	room: AudioRoom,
	seed: number,
): Music {
	const plan = new MusicPlan(seed);
	const buffers = new Map<string, AudioBuffer>();
	let memory = CALM;
	let latest: Snapshot | null = null;
	let stage: Stage | null = null;
	let level = 0;

	const bufferOf = (audio: AudioContext, name: string): AudioBuffer | null => {
		const known = buffers.get(name);
		if (known) return known;
		const samples = room.tones.take(name);
		if (!samples) return null;
		const buffer = audio.createBuffer(1, samples.length, WAVE_RATE);
		buffer.copyToChannel(samples, 0);
		buffers.set(name, buffer);
		return buffer;
	};
	const play = ({ audio, pieces }: Stage, note: PlannedNote) => {
		const buffer = bufferOf(audio, note.tone);
		if (!buffer) return;
		const source = audio.createBufferSource();
		source.buffer = buffer;
		const volume = audio.createGain();
		volume.gain.value = note.gain;
		source.connect(volume).connect(pieces[note.mood]);
		source.onended = () => volume.disconnect();
		source.start(note.start);
		// Drums and drones die away by themselves.
		if (/^dr/.test(note.tone)) return;
		const end = note.start + note.seconds;
		volume.gain.setValueAtTime(note.gain, end);
		volume.gain.linearRampToValueAtTime(0, end + RELEASE);
		source.stop(end + RELEASE);
	};
	const fade = ({ pieces }: Stage, { mood, start, seconds, to }: Fade) => {
		const curve = to === 1 ? RISING : FALLING;
		pieces[mood].gain.setValueCurveAtTime(curve, start, seconds);
	};
	const setLevel = ({ audio, master }: Stage, wanted: number) => {
		if (wanted === level) return;
		level = wanted;
		master.gain.setTargetAtTime(level, audio.currentTime, FOLLOW);
	};

	return {
		foeHoldsAllRights: false,
		hear(snapshot, now) {
			latest = snapshot;
			memory = moodOf(snapshot, this.foeHoldsAllRights, now, memory);
		},
		update(isHalted, now) {
			memory = moodOf(latest, this.foeHoldsAllRights, now, memory);
			const { audio, tones } = room;
			if (!audio) return;
			if (settings.isMusicOn) tones.start();
			if (!tones.isComplete) return;
			stage ??= build(audio);
			const heard = document.hidden ? 0 : settings.musicLevel;
			setLevel(stage, isHalted ? heard * HALTED : heard);
			if (heard === 0) return;
			const { notes, fades } = plan.ahead(audio.currentTime, memory.mood);
			for (const change of fades) fade(stage, change);
			for (const note of notes) play(stage, note);
		},
		dispose() {
			room.dispose();
		},
	};
}
