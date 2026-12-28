/** Where the shield of a rider lies when he has fallen. */
import { describe, expect, it } from "vitest";
import {
	BONES,
	CLIP_FRAMES,
	CLIPS,
	createBoneTexture,
	skinPoint,
} from "../../src/world/skeleton";

/** Corners of the shield in the rest pose, it follows the left hand. */
const SHIELD = [
	[0.01, 1.2, 0.13],
	[0.47, 1.2, 0.13],
	[0.24, 0.5, 0.13],
] as const;

describe("a fallen rider", () => {
	it("has his shield beside him on the ground, not up in the air", () => {
		const texture = createBoneTexture();
		const hand = BONES.findIndex(({ name }) => name === "hand-left");
		const row = (CLIPS.rideFall + 1) * CLIP_FRAMES - 1;
		const heights = SHIELD.map(
			(corner) => skinPoint(texture, row, hand, [...corner])[1],
		);
		expect(Math.max(...heights)).toBeLessThan(0.45);
		expect(Math.min(...heights)).toBeLessThan(0.25);
		expect(Math.min(...heights)).toBeGreaterThan(-0.12);
	});
});
