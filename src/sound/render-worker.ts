/** Computes all waves one after the other and hands each one over without a copy. */

import { type FromRenderer, VARIANTS, WAVE_RATE } from "./renderer";
import { renderVoice, VOICES } from "./voices";

/** The part of the worker scope used here; the DOM types describe the window. */
const scope = globalThis as unknown as {
	postMessage(message: FromRenderer, transfer?: Transferable[]): void;
};

for (const voice of VOICES) {
	for (let seed = 1; seed <= VARIANTS; seed++) {
		const wave = renderVoice(voice, WAVE_RATE, seed);
		scope.postMessage({ kind: "voice", voice, wave }, [wave.buffer]);
	}
}
scope.postMessage({ kind: "done" });
