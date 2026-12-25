/**
 * Fewer triangles for level ground: right-angled triangles are halved only where the land
 * bends. Neighbours always share the middle of an edge, so no gaps open.
 */

/** Splits a grid of `size` x `size` cells, a power of two. The rim keeps every point. */
export function lightGrid(
	size: number,
	/** How far the point is from the straight line between two others; above 1 it stays. */
	bend: (point: number, a: number, b: number) => number,
): Uint16Array<ArrayBuffer> {
	const side = size + 1;
	const needed = new Uint8Array(side * side);
	for (let i = 0; i <= size; i++) {
		needed[i] = needed[size * side + i] = 1;
		needed[i * side] = needed[i * side + size] = 1;
	}
	const indices: number[] = [];

	/** Corners `a` and `b` of the long edge and `c` opposite, each as column and row. */
	const mark = ([ax, ay]: Point, [bx, by]: Point, [cx, cy]: Point): boolean => {
		if (Math.abs(ax - cx) + Math.abs(ay - cy) <= 1) return false;
		const m: Point = [(ax + bx) / 2, (ay + by) / 2];
		const middle = m[1] * side + m[0];
		const first = mark([cx, cy], [ax, ay], m);
		const second = mark([bx, by], [cx, cy], m);
		if (first || second || bend(middle, ay * side + ax, by * side + bx) > 1) {
			needed[middle] = 1;
		}
		return needed[middle] === 1;
	};
	const emit = ([ax, ay]: Point, [bx, by]: Point, [cx, cy]: Point): void => {
		const m: Point = [(ax + bx) / 2, (ay + by) / 2];
		if (
			Math.abs(ax - cx) + Math.abs(ay - cy) > 1 &&
			needed[m[1] * side + m[0]]
		) {
			emit([cx, cy], [ax, ay], m);
			emit([bx, by], [cx, cy], m);
			return;
		}
		indices.push(by * side + bx, ay * side + ax, cy * side + cx);
	};
	const halves = [
		[
			[size, 0],
			[0, size],
			[0, 0],
		],
		[
			[0, size],
			[size, 0],
			[size, size],
		],
	] as const;
	// Points that one half needs can split triangles of the other: repeat until all agree.
	let known = -1;
	for (let now = 0; now !== known; ) {
		known = now;
		for (const [a, b, c] of halves) mark(a, b, c);
		now = needed.reduce((sum, value) => sum + value, 0);
	}
	for (const [a, b, c] of halves) emit(a, b, c);
	return Uint16Array.from(indices);
}

type Point = readonly [column: number, row: number];
