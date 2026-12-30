/** Lets a second worker compute the tones of the music. Whoever wants none pays for none. */

import { createOnceWorker, type OnceWorker } from "./once-worker";
import type { Wave } from "./renderer";

export type FromToneRenderer =
	{ kind: "tone"; name: string; samples: Wave } | { kind: "done" };

export interface ToneRenderer extends OnceWorker {
	/** All tones are there. Music with holes would sound worse than none. */
	readonly isComplete: boolean;
	/** Gives a tone away for good: together they take 8 MB, and the loudspeaker copies them. */
	take(name: string): Wave | null;
}

export function createToneRenderer(): ToneRenderer {
	const tones = new Map<string, Wave>();
	let isComplete = false;
	const worker = createOnceWorker<FromToneRenderer>(
		// The browser tests block both workers by the "render-worker" in their names.
		() =>
			new Worker(new URL("./tone-render-worker.ts", import.meta.url), {
				type: "module",
			}),
		(message) => {
			if (message.kind === "done") isComplete = true;
			else tones.set(message.name, message.samples);
			return isComplete;
		},
	);
	return {
		...worker,
		get isComplete() {
			return isComplete;
		},
		take(name) {
			const samples = tones.get(name) ?? null;
			tones.delete(name);
			return samples;
		},
	};
}
