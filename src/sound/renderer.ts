/** Lets a worker compute the waves, so that no image waits for a sound. */

import { createOnceWorker, type OnceWorker } from "./once-worker";
import type { Voice } from "./voices";

/** Slightly different waves of each voice, so that nothing sounds like a machine. */
export const VARIANTS = 4;
export const WAVE_RATE = 22_050;

export type Wave = Float32Array<ArrayBuffer>;
/** What the worker sends: each wave as soon as it is computed, and a word at the end. */
export type FromRenderer =
	{ kind: "voice"; voice: Voice; wave: Wave } | { kind: "done" };

export interface SoundRenderer extends OnceWorker {
	/** The waves that are there by now. */
	wavesOf(voice: Voice): readonly Wave[];
}

export function createSoundRenderer(): SoundRenderer {
	const waves = new Map<Voice, Wave[]>();
	const worker = createOnceWorker<FromRenderer>(
		() =>
			new Worker(new URL("./render-worker.ts", import.meta.url), {
				type: "module",
			}),
		(message) => {
			if (message.kind === "done") return true;
			const { voice, wave } = message;
			waves.set(voice, [...(waves.get(voice) ?? []), wave]);
			return false;
		},
	);
	return { ...worker, wavesOf: (voice) => waves.get(voice) ?? [] };
}
