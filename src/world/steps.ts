/** Long calculations in steps, so that the page stays awake while a match is set up. */

/** Yields between two steps and returns the result. */
export type Steps<Result> = Generator<undefined, Result, undefined>;

/** Everything at once. */
export function finish<Result>(steps: Steps<Result>): Result {
	for (;;) {
		const step = steps.next();
		if (step.done) return step.value;
	}
}

/** Lets the page draw and answer. */
export const breathe = (): Promise<void> =>
	new Promise((resolve) => setTimeout(resolve));

/** With a pause after every step. */
export async function finishSlowly<Result>(
	steps: Steps<Result>,
	pause = breathe,
): Promise<Result> {
	for (;;) {
		const step = steps.next();
		if (step.done) return step.value;
		await pause();
	}
}
