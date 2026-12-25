/** Lehmer generator (minstd_rand). Products stay below 2^53, so plain numbers are exact. */

const MULTIPLIER = 48_271;
const MODULUS = 2_147_483_647;

/** Seed of the measurement scene. Each sequence adds its own offset. */
export const SCENE_SEED = 20_261_223;

export const SEED_OFFSET = {
	clip: 1,
	phase: 2,
	house: 3,
	yaw: 4,
	building: 5,
} as const;

export interface Random {
	/** Advances and returns the raw state in [1, 2147483646]. */
	nextState(): number;
	/** Advances and returns a number in [0, 1). */
	next(): number;
}

export function createRandom(seed: number): Random {
	if (!Number.isInteger(seed) || seed < 1 || seed >= MODULUS) {
		throw new RangeError(`Seed must be an integer in [1, ${MODULUS - 1}]`);
	}
	let state = seed;
	const nextState = (): number => {
		state = (MULTIPLIER * state) % MODULUS;
		return state;
	};
	return { nextState, next: () => (nextState() - 1) / (MODULUS - 1) };
}

/** Fisher-Yates shuffle. */
export function shuffleInPlace<T>(items: T[], random: Random): T[] {
	for (let i = items.length - 1; i > 0; i--) {
		const j = Math.floor(random.next() * (i + 1));
		const moved = items[i] as T;
		items[i] = items[j] as T;
		items[j] = moved;
	}
	return items;
}
