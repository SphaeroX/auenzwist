/** Comparison of still images: research document, section 6.7, rule 3. */

function assertSameSize(a: Uint8Array, b: Uint8Array): void {
	if (a.length !== b.length) throw new Error("The images differ in size");
}

/** One entry per pixel of a black and white RGBA image: 1 is white. */
export function toMask(rgba: Uint8Array): Uint8Array {
	return Uint8Array.from({ length: rgba.length / 4 }, (_, i) =>
		(rgba[i * 4] as number) > 127 ? 1 : 0,
	);
}

/** Differing pixels divided by the union of both masks. */
export function maskDifference(a: Uint8Array, b: Uint8Array): number {
	assertSameSize(a, b);
	let different = 0;
	let union = 0;
	for (const [i, inA] of a.entries()) {
		const inB = b[i];
		if (inA !== inB) different++;
		if (inA || inB) union++;
	}
	if (union === 0) throw new Error("Both masks are empty");
	return different / union;
}

/** Mean absolute difference of two RGBA images in color steps (0 to 255), without alpha. */
export function meanColorDifference(a: Uint8Array, b: Uint8Array): number {
	assertSameSize(a, b);
	let sum = 0;
	for (const [i, value] of a.entries()) {
		if (i % 4 !== 3) sum += Math.abs(value - (b[i] as number));
	}
	return sum / ((a.length / 4) * 3);
}
