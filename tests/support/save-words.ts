/** Changing the words of a save, with correct sums. Layout: `crates/sim/src/save.rs`. */
import { FINGERPRINT } from "./native-match";

const MASK = 0xffff_ffff_ffff_ffffn;
const PRIME_1 = 0x9e37_79b1_85eb_ca87n;
const PRIME_2 = 0xc2b2_ae3d_27d4_eb4fn;
const PRIME_3 = 0x1656_67b1_9e37_79f9n;
const PRIME_4 = 0x85eb_ca77_c2b2_ae63n;
const PRIME_5 = 0x27d4_eb2f_1656_67c5n;

const times = (a: bigint, b: bigint) => (a * b) & MASK;
const turned = (a: bigint, by: bigint) =>
	((a << by) | (a >> (64n - by))) & MASK;
const round = (lane: bigint, input: bigint) =>
	times(turned((lane + times(input, PRIME_2)) & MASK, 31n), PRIME_1);

/** Folded XXH64 over the bytes, lowest byte first, like `sum_of` in `store.rs`. */
export function sumOf(words: Int32Array): number {
	const bytes = new DataView(new ArrayBuffer(words.length * 4));
	for (const [at, word] of words.entries()) bytes.setInt32(at * 4, word, true);
	const wide = (at: number) => bytes.getBigUint64(at, true);
	const end = bytes.byteLength;
	let at = 0;
	let sum = PRIME_5;
	if (end >= 32) {
		const lanes = [
			(PRIME_1 + PRIME_2) & MASK,
			PRIME_2,
			0n,
			MASK + 1n - PRIME_1,
		];
		for (; at + 32 <= end; at += 32) {
			for (const [index, lane] of lanes.entries()) {
				lanes[index] = round(lane, wide(at + index * 8));
			}
		}
		sum = [1n, 7n, 12n, 18n].reduce(
			(mixed, by, index) => (mixed + turned(lanes[index] ?? 0n, by)) & MASK,
			0n,
		);
		for (const lane of lanes) {
			sum = (times(sum ^ round(0n, lane), PRIME_1) + PRIME_4) & MASK;
		}
	}
	sum = (sum + BigInt(end)) & MASK;
	for (; at + 8 <= end; at += 8) {
		sum = turned(sum ^ round(0n, wide(at)), 27n);
		sum = (times(sum, PRIME_1) + PRIME_4) & MASK;
	}
	if (at < end) {
		const half = BigInt(bytes.getUint32(at, true));
		sum = turned(sum ^ times(half, PRIME_1), 23n);
		sum = (times(sum, PRIME_2) + PRIME_3) & MASK;
	}
	sum = times(sum ^ (sum >> 33n), PRIME_2);
	sum = times(sum ^ (sum >> 29n), PRIME_3);
	sum ^= sum >> 32n;
	return Number(BigInt.asIntN(32, sum ^ (sum >> 32n)));
}

/** The same match, saved by a version of the game with other rules. */
export function fromOtherRules(save: Int32Array): Int32Array {
	const words = save.slice();
	const setup = words.subarray(FINGERPRINT, FINGERPRINT + (words[2] ?? 0));
	if (sumOf(setup) !== words[3]) throw new Error("not the sum of the setup");
	setup[0] = (setup[0] ?? 0) ^ 1;
	words[3] = sumOf(setup);
	return words;
}
