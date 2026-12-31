/** Set spears and couched lances in the world. */
import { expect, it } from "vitest";
import { ACTIVITIES } from "../../src/sim/protocol";
import { clipOf } from "../../src/world/figure-look";
import {
	boneIndex,
	CLIP_FRAMES,
	CLIPS,
	createBoneTexture,
	skinPoint,
} from "../../src/world/skeleton";

const activity = (name: (typeof ACTIVITIES)[number]) =>
	ACTIVITIES.indexOf(name);

it("spearmen plant their spears while they stand", () => {
	const clip = (name: (typeof ACTIVITIES)[number], state?: "spears") =>
		clipOf("spearman", activity(name), false, "walk", state);
	expect(clip("stand", "spears")).toBe("spearSet");
	expect(clip("stand")).toBe("spearStand");
	expect(clip("fight", "spears")).toBe("spearFight");
	expect(clip("walk", "spears")).toBe("spearWalk");
	expect(clipOf("archer", activity("stand"), false, "walk", "spears")).toBe(
		"bowStand",
	);
});

it("riders keep their lances couched in a charge, however slow they are", () => {
	const clip = (
		name: (typeof ACTIVITIES)[number],
		state?: "charge" | "runUp",
	) => clipOf("mountedKnight", activity(name), false, "walk", state);
	expect(clip("walk", "charge")).toBe("rideCanter");
	expect(clip("stand", "charge")).toBe("rideCanter");
	expect(clip("fight", "charge")).toBe("rideFight");
	expect(clip("walk", "runUp")).toBe("rideWalk");
});

it("a planted spear stands on the ground and points at the chest of a horse", () => {
	const texture = createBoneTexture();
	const hand = boneIndex("hand-right");
	for (let frame = 0; frame < CLIP_FRAMES; frame++) {
		const row = CLIPS.spearSet * CLIP_FRAMES + frame;
		const [, foot, back] = skinPoint(texture, row, hand, [-0.26, -0.05, 0.05]);
		const [, tip, front] = skinPoint(texture, row, hand, [-0.26, 2.8, 0.05]);
		expect(Math.abs(foot)).toBeLessThan(0.12);
		expect(tip).toBeGreaterThan(1.1);
		expect(tip).toBeLessThan(1.8);
		expect(front - back).toBeGreaterThan(2);
		expect(front).toBeGreaterThan(1.2);
	}
});
