/**
 * The one loudspeaker of a match and the waves for it. Everything that sounds shares them, but
 * brings its own branch to `destination`: a limiter for the battle must not press down the music.
 */

import { createSoundRenderer, type SoundRenderer } from "./renderer";
import { createToneRenderer, type ToneRenderer } from "./tone-renderer";

export interface AudioRoom {
	/** `null` as long as the browser allows no sound or nobody wants any. */
	readonly audio: AudioContext | null;
	readonly waves: Pick<SoundRenderer, "wavesOf">;
	readonly tones: Pick<ToneRenderer, "start" | "isComplete" | "take">;
	/** Whoever sounds in the room may call this at the end of the match, also repeatedly. */
	dispose(): void;
}

/**
 * The browser allows sound only after a key or click. The first one opens, if by then the battle
 * or the music is wanted. Only what is wanted is computed.
 */
export function createAudioRoom(
	isWanted: () => boolean,
	isMusicWanted: () => boolean = () => false,
): AudioRoom {
	const waves = createSoundRenderer();
	const tones = createToneRenderer();
	const abort = new AbortController();
	let context: AudioContext | null = null;

	const wake = () => {
		const [hasBattle, hasMusic] = [isWanted(), isMusicWanted()];
		if (!(hasBattle || hasMusic) || typeof AudioContext === "undefined") return;
		try {
			context ??= new AudioContext({ latencyHint: "interactive" });
			if (context.state === "suspended") {
				void context.resume().catch(() => {});
			}
		} catch {
			// Without a loudspeaker the match is silent.
			return;
		}
		if (hasBattle) waves.start();
		if (hasMusic) tones.start();
	};
	for (const name of ["pointerdown", "keydown"] as const) {
		window.addEventListener(name, wake, {
			signal: abort.signal,
			capture: true,
		});
	}

	return {
		get audio() {
			return context?.state === "running" ? context : null;
		},
		waves,
		tones,
		dispose() {
			abort.abort();
			waves.dispose();
			tones.dispose();
			void context?.close().catch(() => {});
			context = null;
		},
	};
}
