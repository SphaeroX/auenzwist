/** Repeatable noise for decoration. Has no influence on the simulation. */

const LATTICE = 256;
const values = new Float32Array(LATTICE * LATTICE);

/** Numbers in [0, 1), the same sequence for the same seed. */
export function createRandom(seed: number): () => number {
	let state = Math.imul(seed + 1, 0x9e3779b1) | 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

{
	const random = createRandom(4711);
	for (let i = 0; i < values.length; i++) values[i] = random();
}

/** Fixed random value of a lattice point. Repeats after 256. */
export function lattice(x: number, y: number): number {
	return values[(y & 255) * LATTICE + (x & 255)] as number;
}

/** Smooth noise in [0, 1]. Repeats after `period` steps, which must divide 256. */
export function valueNoise(x: number, y: number, period = LATTICE): number {
	const mask = period - 1;
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);
	const fx = x - x0;
	const fy = y - y0;
	const u = fx * fx * (3 - 2 * fx);
	const v = fy * fy * (3 - 2 * fy);
	const left = x0 & mask;
	const right = (x0 + 1) & mask;
	const top = (y0 & mask) * LATTICE;
	const bottom = ((y0 + 1) & mask) * LATTICE;
	const a = values[top + left] as number;
	const b = values[top + right] as number;
	const c = values[bottom + left] as number;
	const d = values[bottom + right] as number;
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Sum of octaves in [0, 1]. The period of the first octave must be a power of two. */
export function fractalNoise(
	x: number,
	y: number,
	octaves: number,
	period = LATTICE,
): number {
	let sum = 0;
	let weight = 0.5;
	let total = 0;
	for (let octave = 0; octave < octaves; octave++) {
		const scale = 1 << octave;
		// The shift keeps the octaves from lining up at the origin.
		sum +=
			weight *
			valueNoise(
				x * scale + octave * 17,
				y * scale + octave * 31,
				Math.min(LATTICE, period * scale),
			);
		total += weight;
		weight *= 0.5;
	}
	return sum / total;
}

export function smoothstep(from: number, to: number, value: number): number {
	const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
	return t * t * (3 - 2 * t);
}

export function mix(from: number, to: number, share: number): number {
	return from + (to - from) * share;
}

export function clamp(value: number, low: number, high: number): number {
	return Math.min(high, Math.max(low, value));
}
