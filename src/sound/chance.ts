/** Repeatable chance: the same numbers give the same row of values from 0 to 1. */

const MODULUS = 2_147_483_647;
const FACTOR = 48_271;

export function chanceOf(...numbers: readonly number[]): () => number {
	let state = 1;
	const next = () => {
		state = (state * FACTOR) % MODULUS;
		return state / MODULUS;
	};
	for (const number of numbers) {
		// 0 would stay 0 for ever.
		state = 1 + ((state + Math.abs(Math.trunc(number)) * 7919) % (MODULUS - 1));
		for (let i = 0; i < 4; i++) next();
	}
	return next;
}
