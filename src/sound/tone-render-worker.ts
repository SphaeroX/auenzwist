/** Computes the tones of the music one after the other and hands each one over without a copy. */

import { WAVE_RATE } from "./renderer";
import type { FromToneRenderer } from "./tone-renderer";
import { renderTone, TONES } from "./tones";

/** The part of the worker scope used here; the DOM types describe the window. */
const scope = globalThis as unknown as {
	postMessage(message: FromToneRenderer, transfer?: Transferable[]): void;
};

for (const tone of TONES) {
	const samples = renderTone(tone, WAVE_RATE);
	scope.postMessage({ kind: "tone", name: tone.name, samples }, [
		samples.buffer,
	]);
}
scope.postMessage({ kind: "done" });
