/** Signs above squads: they move apart on the screen, the squads stay where they are. */

export interface Label {
	/** Middle in CSS pixels. */
	x: number;
	y: number;
}

const ROUNDS = 40;
/** Size of a squad's sign on the screen in CSS pixels. */
export const SIGN = { width: 30, height: 45 };
/** Its lower edge above the point it belongs to, in CSS pixels. */
export const SIGN_GAP = 12;
/** That point above the feet of the squad, in metres. */
export const SIGN_LIFT = 2.4;

/** Places of the signs of all squads; whoever draws them and whoever is clicked must agree. */
export function placeSigns(points: readonly Label[]): Label[] {
	return spreadLabels(points, SIGN.width + 4, SIGN.height + 6);
}

/**
 * Height of a health bar on the screen: above the roof, but not beyond `limit` as long as
 * the foot of the building is in the picture. All values upwards from the same line.
 */
export function barHeight(roof: number, foot: number, limit: number): number {
	return foot < limit ? Math.min(roof, limit) : roof;
}

/** Places of the labels so that boxes of `width` by `height` do not cover each other. */
export function spreadLabels(
	labels: readonly Label[],
	width: number,
	height: number,
): Label[] {
	const placed = labels.map(({ x, y }) => ({ x, y }));
	// From left to right, so that the order in the list does not matter.
	const order = placed
		.map((_, i) => i)
		.sort((i, j) => {
			const [a, b] = [labels[i] as Label, labels[j] as Label];
			return a.x - b.x || a.y - b.y;
		});
	for (let round = 0; round < ROUNDS; round++) {
		let isFree = true;
		for (const [at, i] of order.entries()) {
			for (const j of order.slice(at + 1)) {
				const a = placed[i] as Label;
				const b = placed[j] as Label;
				const x = width - Math.abs(b.x - a.x);
				const y = height - Math.abs(b.y - a.y);
				if (x <= 0.5 || y <= 0.5) continue;
				isFree = false;
				// The shorter way out; side by side keeps a sign above its squad.
				if (x <= y) {
					const side = b.x >= a.x ? 1 : -1;
					a.x -= (side * x) / 2;
					b.x += (side * x) / 2;
				} else {
					const side = b.y >= a.y ? 1 : -1;
					a.y -= (side * y) / 2;
					b.y += (side * y) / 2;
				}
			}
		}
		if (isFree) break;
	}
	return placed;
}
