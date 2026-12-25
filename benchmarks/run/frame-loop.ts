/** Warm-up and measurement of one run: research document, section 6.4, steps 3 and 4. */

import { MIN_FRAMES } from "../shared/result";

/** A run ends after this time even with fewer images than wanted. */
const MAX_SECONDS = 30;
/** Room for displays with up to 1000 Hz. */
const MAX_IMAGES_PER_SECOND = 1000;

export interface FrameClock {
	/** Milliseconds, for work times. */
	now(): number;
	/** Like `requestAnimationFrame`: passes the time stamp of the image. */
	requestFrame(callback: (time: number) => void): void;
}

export interface FrameLoopOptions {
	warmSeconds: number;
	minSeconds: number;
	clock: FrameClock;
	/** Shared preparation of one image. */
	prepare(image: number): void;
	/** Draw call of the engine. */
	draw(image: number, sample: number | null): void;
	/** Not timed, directly around `draw`. `sample` is null during the warm-up. */
	beforeDraw?(sample: number | null): void;
	afterDraw?(sample: number | null): void;
	/** Checked in every image. True ends the run at once. */
	aborted(): boolean;
}

export interface FrameTimes {
	dtMs: number[];
	cpuMs: number[];
	prepareMs: number[];
}

/**
 * Entry `i` of all lists belongs to image `i`: its work times and the time until the next
 * image started. The image number restarts at 0 after the warm-up, so that all runs measure
 * the same sequence.
 */
export function measureFrames(options: FrameLoopOptions): Promise<FrameTimes> {
	const { warmSeconds, minSeconds, clock, prepare, draw } = options;
	const limitSeconds = Math.max(MAX_SECONDS, minSeconds);
	const capacity = limitSeconds * MAX_IMAGES_PER_SECOND;
	const dt = new Float64Array(capacity);
	const cpu = new Float64Array(capacity);
	const preparation = new Float64Array(capacity);

	return new Promise((resolve, reject) => {
		let warmStart: number | null = warmSeconds > 0 ? -1 : null;
		let image = 0;
		let start = 0;
		let previous = 0;

		const finish = (count: number) => {
			resolve({
				dtMs: Array.from(dt.subarray(0, count)),
				cpuMs: Array.from(cpu.subarray(0, count)),
				prepareMs: Array.from(preparation.subarray(0, count)),
			});
		};

		const work = (sample: number | null) => {
			const a = clock.now();
			prepare(image);
			const b = clock.now();
			options.beforeDraw?.(sample);
			const c = clock.now();
			draw(image, sample);
			const d = clock.now();
			options.afterDraw?.(sample);
			if (sample !== null) {
				cpu[sample] = b - a + (d - c);
				preparation[sample] = b - a;
			}
			image++;
		};

		const onFrame = (time: number) => {
			if (options.aborted()) {
				finish(warmStart === null ? Math.max(0, image - 1) : 0);
				return;
			}
			if (warmStart !== null) {
				if (warmStart < 0) warmStart = time;
				if (time - warmStart < warmSeconds * 1000) {
					work(null);
					clock.requestFrame(guarded);
					return;
				}
				warmStart = null;
				image = 0;
			}
			if (image === 0) {
				start = time;
			} else {
				dt[image - 1] = time - previous;
				const elapsed = time - start;
				const enough = elapsed >= minSeconds * 1000 && image >= MIN_FRAMES;
				if (enough || elapsed >= limitSeconds * 1000 || image >= capacity) {
					finish(image);
					return;
				}
			}
			previous = time;
			work(image);
			clock.requestFrame(guarded);
		};
		const guarded = (time: number) => {
			try {
				onFrame(time);
			} catch (error) {
				reject(error);
			}
		};
		clock.requestFrame(guarded);
	});
}
