/** The level of the graphics aims at 60 images, copes with a limit of 30 and outlives a match. */
import { describe, expect, it } from "vitest";
import {
	governorFor,
	QualityGovernor,
	type QualityMemory,
} from "../../src/world/quality";

/** Three groups of 60 images decide. */
const ONE_STEP = 180;
const CAPPED = 33.3;

/** Shows images that all take the same time and returns the levels it went through. */
function show(governor: QualityGovernor, ms: number, images: number) {
	const levels: string[] = [];
	for (let i = 0; i < images; i++) {
		if (governor.add(ms)) levels.push(governor.quality);
	}
	return levels;
}

describe("the level chosen by the game", () => {
	it("falls below 45 images per second and stays above", () => {
		const slow = new QualityGovernor("high");
		expect(show(slow, 28, ONE_STEP)).toEqual(["medium"]);
		const good = new QualityGovernor("high");
		expect(show(good, 20, 20 * ONE_STEP)).toEqual([]);
	});

	it("falls to the lowest at a limit of 30 images and returns exactly once", () => {
		const governor = new QualityGovernor("high");
		expect(show(governor, CAPPED, 2 * ONE_STEP)).toEqual(["medium", "low"]);
		expect(show(governor, CAPPED, ONE_STEP - 1)).toEqual([]);
		expect(show(governor, CAPPED, 1)).toEqual(["high"]);
		expect(show(governor, CAPPED, 50 * ONE_STEP)).toEqual([]);
	});

	it("stays low where that helps", () => {
		const governor = new QualityGovernor("high");
		show(governor, CAPPED, 2 * ONE_STEP);
		expect(show(governor, 16.7, 50 * ONE_STEP)).toEqual([]);
		expect(governor.quality).toBe("low");
	});

	it("returns only after three groups in a row", () => {
		const governor = new QualityGovernor("medium");
		show(governor, CAPPED, ONE_STEP);
		for (const between of [16.7, 45]) {
			show(governor, CAPPED, 120);
			show(governor, between, 60);
			expect(show(governor, CAPPED, 120), `${between}`).toEqual([]);
			show(governor, 16.7, 60);
		}
		expect(show(governor, CAPPED, ONE_STEP)).toEqual(["medium"]);
	});

	it("falls for good when it is too slow after the return", () => {
		const governor = new QualityGovernor("high");
		show(governor, CAPPED, 3 * ONE_STEP);
		expect(governor.quality).toBe("high");
		expect(show(governor, 45, 2 * ONE_STEP)).toEqual(["medium", "low"]);
		expect(show(governor, CAPPED, 50 * ONE_STEP)).toEqual([]);
		expect(show(governor, 45, 50 * ONE_STEP)).toEqual([]);
	});

	it("has nowhere to go where it starts at the lowest", () => {
		const governor = new QualityGovernor("low");
		expect(show(governor, CAPPED, 20 * ONE_STEP)).toEqual([]);
		expect(governor.quality).toBe("low");
	});
});

describe("from one match to the next", () => {
	const NVIDIA = "NVIDIA GeForce RTX 4080";

	it("never lowers a level that the player chose", () => {
		const governor = governorFor("high", NVIDIA, {});
		expect(show(governor, 45, 20 * ONE_STEP)).toEqual([]);
		expect(governor.quality).toBe("high");
	});

	it("begins with the level that was found", () => {
		const memory: QualityMemory = {};
		const first = governorFor("auto", NVIDIA, memory);
		expect(first.quality).toBe("high");
		show(first, 45, ONE_STEP);
		expect(governorFor("auto", NVIDIA, memory).quality).toBe("medium");
		// The page was loaded anew.
		expect(governorFor("auto", NVIDIA, {}).quality).toBe("high");
	});

	it("does not return a second time in the next match", () => {
		const memory: QualityMemory = {};
		show(governorFor("auto", NVIDIA, memory), CAPPED, 3 * ONE_STEP);
		const next = governorFor("auto", NVIDIA, memory);
		expect(next.quality).toBe("high");
		expect(show(next, CAPPED, 20 * ONE_STEP)).toEqual([]);
	});

	it("does not count the images of the last match", () => {
		const memory: QualityMemory = {};
		show(governorFor("auto", NVIDIA, memory), 45, ONE_STEP - 1);
		const next = governorFor("auto", NVIDIA, memory);
		expect(show(next, 45, ONE_STEP - 1)).toEqual([]);
		expect(show(next, 45, 1)).toEqual(["medium"]);
	});

	it("keeps what was found while the player tries a level of his own", () => {
		const memory: QualityMemory = {};
		show(governorFor("auto", NVIDIA, memory), 45, ONE_STEP);
		expect(governorFor("low", NVIDIA, memory).quality).toBe("low");
		expect(governorFor("auto", NVIDIA, memory).quality).toBe("medium");
	});
});
