/** Plays what the ear hears, as far as its waves are computed. */

import type { Siege, Snapshot, Walls } from "../sim/protocol";
import { createAudioRoom } from "./audio-room";
import { BattleEar, type Listener } from "./battle-ear";
import { WAVE_RATE, type Wave } from "./renderer";
import type { SoundSettings } from "./sound-settings";

const MOST_AT_ONCE = 8;

export interface BattleSound {
	hear(snapshot: Snapshot, listener: Listener): void;
	hearWalls(walls: Walls): void;
	hearSiege(siege: Siege): void;
	/** Closes the room as well. */
	dispose(): void;
}

export function createBattleSound(
	settings: SoundSettings,
	room = createAudioRoom(() => settings.isOn),
): BattleSound {
	const ear = new BattleEar();
	const buffers = new Map<Wave, AudioBuffer>();
	let master: GainNode | null = null;
	let playing = 0;

	/** Branch of the battle to the loudspeaker. */
	const branchOf = (audio: AudioContext): GainNode => {
		// Many blows at once must not become louder than one near blow.
		const limiter = audio.createDynamicsCompressor();
		limiter.threshold.value = -18;
		limiter.ratio.value = 12;
		const gain = audio.createGain();
		gain.connect(limiter).connect(audio.destination);
		return gain;
	};
	const bufferOf = (audio: AudioContext, wave: Wave): AudioBuffer => {
		let buffer = buffers.get(wave);
		if (!buffer) {
			buffer = audio.createBuffer(1, wave.length, WAVE_RATE);
			buffer.copyToChannel(wave, 0);
			buffers.set(wave, buffer);
		}
		return buffer;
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
			const { audio } = room;
			const { level } = settings;
			if (!audio || level === 0 || document.hidden) return;
			master ??= branchOf(audio);
			master.gain.value = level;
			for (const { voice, gain, pan } of heard) {
				if (playing >= MOST_AT_ONCE) break;
				const waves = room.waves.wavesOf(voice);
				const wave = waves[Math.floor(Math.random() * waves.length)];
				// Not computed yet, or the worker failed.
				if (!wave) continue;
				const source = audio.createBufferSource();
				source.buffer = bufferOf(audio, wave);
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
			room.dispose();
		},
	};
}
