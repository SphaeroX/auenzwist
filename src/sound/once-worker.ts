/** A worker that computes once, hands over its results and is done. */

export interface OnceWorker {
	/** Only the first call counts. */
	start(): void;
	/** Ends it, also halfway. */
	dispose(): void;
}

/** `take` gets every message and tells whether it was the last one. */
export function createOnceWorker<Message>(
	create: () => Worker,
	take: (message: Message) => boolean,
): OnceWorker {
	let hasStarted = false;
	let worker: Worker | null = null;
	const stop = () => {
		worker?.terminate();
		worker = null;
	};
	return {
		start() {
			if (hasStarted) return;
			hasStarted = true;
			try {
				worker = create();
			} catch {
				// Without a worker the match is silent. Computing here would halt the image.
				return;
			}
			worker.onmessage = ({ data }: MessageEvent<Message>) => {
				if (take(data)) stop();
			};
			worker.onerror = (event) => {
				// The match goes on, so this is no failure of the page.
				event.preventDefault();
				stop();
			};
		},
		dispose() {
			hasStarted = true;
			stop();
		},
	};
}
