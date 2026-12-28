/** Plays what the ear hears. The browser allows sound only after the first key or click. */

import type { Siege, Snapshot, Walls } from "../sim/protocol";
import { BattleEar, type Listener } from "./battle-ear";
import type { SoundSettings } from "./sound-settings";
import { renderVoice, VOICES, type Voice } from "./voices";

/** Slightly different waves of each voice, so that nothing sounds like a machine. */
const VARIANTS = 4;
const RATE = 22_050;
const MOST_AT_ONCE = 8;

export interface BattleSound {
	hear(snapshot: Snapshot, listener: Listener): void;
	hearWalls(walls: Walls): void;
	hearSiege(siege: Siege): void;
	dispose(): void;
}

export function createBattleSound(settings: SoundSettings): BattleSound {
	const ear = new BattleEar();
	const waves = new Map<Voice, AudioBuffer[]>();
	const abort = new AbortController();
	let context: AudioContext | null = null;
	let master: GainNode | null = null;
	let playing = 0;

	const wake = () => {
		if (!settings.isOn || typeof AudioContext === "undefined") return;
		try {
			context ??= new AudioContext({ latencyHint: "interactive" });
			if (context.state === "suspended") {
				void context.resume().catch(() => {});
			}
		} catch {
			// Without a loudspeaker the match is silent.
			return;
		}
		if (master) return;
		// Many blows at once must not become louder than one near blow.
		const limiter = context.createDynamicsCompressor();
		limiter.threshold.value = -18;
		limiter.ratio.value = 12;
		master = context.createGain();
		master.connect(limiter).connect(context.destination);
	};
	for (const name of ["pointerdown", "keydown"] as const) {
		window.addEventListener(name, wake, {
			signal: abort.signal,
			capture: true,
		});
	}

	const waveOf = (audio: AudioContext, voice: Voice): AudioBuffer => {
		let all = waves.get(voice);
		if (!all) {
			all = Array.from({ length: VARIANTS }, (_, i) => {
				const wave = renderVoice(voice, RATE, i + 1);
				const buffer = audio.createBuffer(1, wave.length, RATE);
				buffer.copyToChannel(wave, 0);
				return buffer;
			});
			waves.set(voice, all);
		}
		return all[Math.floor(Math.random() * all.length)] as AudioBuffer;
	};
	/** One voice per state, so that no image waits for all of them. */
	const prepare = (audio: AudioContext) => {
		const next = VOICES.find((voice) => !waves.has(voice));
		if (next) waveOf(audio, next);
	};

	return {
		hearWalls(walls) {
			ear.hearWalls(walls);
		},
		hearSiege(siege) {
			ear.hearSiege(siege);
		},
		hear(snapshot, listener) {
			const heard = ear.hear(snapshot, listener);
			if (!context || !master || context.state !== "running") return;
			const audio = context;
			prepare(audio);
			const { level } = settings;
			if (level === 0 || document.hidden) return;
			master.gain.value = level;
			for (const { voice, gain, pan } of heard) {
				if (playing >= MOST_AT_ONCE) break;
				const source = audio.createBufferSource();
				source.buffer = waveOf(audio, voice);
				source.playbackRate.value = 0.94 + Math.random() * 0.12;
				const volume = audio.createGain();
				volume.gain.value = gain;
				const side = audio.createStereoPanner();
				side.pan.value = pan;
				source.connect(volume).connect(side).connect(master);
				playing++;
				source.onended = () => {
					playing--;
					side.disconnect();
				};
				// Spread over the time until the next state.
				source.start(audio.currentTime + Math.random() * 0.1);
			}
		},
		dispose() {
			abort.abort();
			void context?.close().catch(() => {});
			context = null;
			master = null;
		},
	};
}
