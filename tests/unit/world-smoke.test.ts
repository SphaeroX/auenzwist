/** Smoke over damaged buildings can be read from the normal height of the camera. */
import { describe, expect, it } from "vitest";
import { type Plume, plumeOf, puffOf } from "../../src/world/smoke";

const EVERY = Array.from({ length: 24 }, (_, i) => i * 0.7);

/** Share of the background that smoke hides at a height above its foot. */
function cover(plume: Plume, seconds: number, height: number): number {
	let free = 1;
	for (let i = 0; i < plume.puffs; i++) {
		const puff = puffOf(plume, seconds, i, 0.3);
		// The picture of a puff is dense only in its middle.
		if (Math.abs(puff.rise - height) < puff.width * 0.3) {
			free *= 1 - puff.alpha;
		}
	}
	return 1 - free;
}

describe("smoke of a damaged building", () => {
	const castle = plumeOf(8, false);

	it("stands dense and high over a castle at half its strength", () => {
		for (const seconds of EVERY) {
			for (const height of [3, 7, 11]) {
				expect(cover(castle, seconds, height)).toBeGreaterThan(0.6);
			}
		}
	});

	it("thins out upwards and never pops in or out", () => {
		for (const seconds of EVERY) {
			for (let i = 0; i < castle.puffs; i++) {
				const puff = puffOf(castle, seconds, i, 0.3);
				expect(puff.alpha).toBeLessThanOrEqual(1);
				if (puff.age < 0.02 || puff.age > 0.98) {
					expect(puff.alpha).toBeLessThan(0.2);
				}
			}
		}
	});

	it("is dark at the fire and paler above, to stand out from roof and meadow", () => {
		const puffs = EVERY.map((seconds) => puffOf(castle, seconds, 0, 0));
		const low = puffs.filter(({ age }) => age < 0.25);
		const high = puffs.filter(({ age }) => age > 0.75);
		expect(low.length * high.length).toBeGreaterThan(0);
		expect(Math.max(...low.map(({ tone }) => tone))).toBeLessThan(
			Math.min(...high.map(({ tone }) => tone)),
		);
	});

	it("is smaller over a house and thicker where flames burn", () => {
		const house = plumeOf(2, false);
		const top = (plume: Plume) =>
			Math.max(...EVERY.map((s) => puffOf(plume, s, 0, 0).rise));
		expect(top(house)).toBeLessThan(top(castle) * 0.75);
		expect(plumeOf(8, true).strength).toBeGreaterThan(castle.strength);
	});

	it("stays cheap: few puffs per fire", () => {
		expect(plumeOf(8, true).puffs).toBeLessThanOrEqual(14);
	});
});
