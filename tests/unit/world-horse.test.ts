/** The horse of the mounted knights: build, gaits, and hooves that stand still on the ground. */
import { describe, expect, it } from "vitest";
import { gaitOf } from "../../src/world/figure-look";
import { FIGURE_LEVELS } from "../../src/world/figure-models";
import { horseModel } from "../../src/world/horse-model";
import {
	createHorseTexture,
	GAITS,
	type Gait,
	HORSE_BONES,
	HORSE_CLIPS,
	type HorseClip,
	hoofPoint,
} from "../../src/world/horse-skeleton";
import { BONES, CLIP_FRAMES, skinPoint } from "../../src/world/skeleton";

const texture = createHorseTexture();
const LEGS = ["fore-right", "fore-left", "hind-right", "hind-left"] as const;
type Leg = (typeof LEGS)[number];
const bone = (name: string) => HORSE_BONES.findIndex((b) => b.name === name);
const row = (clip: HorseClip, frame: number) =>
	HORSE_CLIPS[clip] * CLIP_FRAMES + (frame % CLIP_FRAMES);
const hoof = (clip: HorseClip, leg: Leg, frame: number) =>
	skinPoint(texture, row(clip, frame), bone(`hoof-${leg}`), hoofPoint(leg));
const isDown = (clip: HorseClip, leg: Leg, frame: number) =>
	hoof(clip, leg, frame)[1] < 0.02;
const frames = [...Array(CLIP_FRAMES).keys()];

describe("horse model", () => {
	it("stays within the budget and binds to its bones", () => {
		const counts = FIGURE_LEVELS.map(({ name }) => {
			const mesh = horseModel(name);
			expect(Math.max(...mesh.indices)).toBeLessThan(mesh.positions.length / 3);
			expect(mesh.positions.every(Number.isFinite)).toBe(true);
			expect(Math.max(...mesh.boneIndices)).toBeLessThanOrEqual(
				HORSE_BONES.length,
			);
			for (let i = 0; i < mesh.boneWeights.length; i += 4) {
				const [a = 0, b = 0] = mesh.boneWeights.slice(i, i + 2);
				expect(a + b).toBeCloseTo(1);
			}
			return mesh.indices.length / 3;
		});
		expect(counts[0]).toBeLessThanOrEqual(6000);
		expect(counts[1]).toBeLessThanOrEqual(1500);
		expect(counts[2]).toBeLessThanOrEqual(300);
	});

	it("has the size of a war horse and wears the color of the house", () => {
		const { positions, details } = horseModel("near");
		const of = (axis: number) => positions.filter((_, i) => i % 3 === axis);
		expect(Math.max(...of(1))).toBeGreaterThan(1.9);
		expect(Math.max(...of(1))).toBeLessThan(2.3);
		expect(Math.min(...of(1))).toBeGreaterThan(-0.01);
		expect(Math.max(...of(2)) - Math.min(...of(2))).toBeGreaterThan(2.1);
		expect(Math.max(...of(0))).toBeLessThan(0.55);
		const dyed = details.filter((value, i) => i % 4 === 3 && value === 1);
		expect(dyed.length).toBeGreaterThan(100);
	});
});

describe("gaits", () => {
	it.each(["walk", "trot", "canter"] as const)(
		"a hoof on the ground does not slide: %s",
		(gait) => {
			const perFrame = GAITS[gait].stride / CLIP_FRAMES;
			for (const leg of LEGS) {
				let steps = 0;
				for (const frame of frames) {
					if (!isDown(gait, leg, frame) || !isDown(gait, leg, frame + 1)) {
						continue;
					}
					const back =
						hoof(gait, leg, frame)[2] - hoof(gait, leg, frame + 1)[2];
					expect(Math.abs(back - perFrame)).toBeLessThan(0.02);
					steps++;
				}
				expect(steps).toBeGreaterThan(3);
				const highest = Math.max(...frames.map((f) => hoof(gait, leg, f)[1]));
				expect(highest).toBeGreaterThan(0.07);
			}
		},
	);

	const landing = (gait: Gait, leg: Leg) =>
		frames.findIndex(
			(f) => isDown(gait, leg, f) && !isDown(gait, leg, f + CLIP_FRAMES - 1),
		) / CLIP_FRAMES;
	const apart = (a: number, b: number) =>
		Math.min((a - b + 2) % 1, (b - a + 2) % 1);

	it("walks in four beats and always stands on two hooves", () => {
		const beats = LEGS.map((leg) => landing("walk", leg)).sort((a, b) => a - b);
		for (const [i, beat] of beats.entries()) {
			const next = beats[(i + 1) % 4] ?? 0;
			expect(apart(beat, next)).toBeGreaterThan(0.18);
		}
		for (const frame of frames) {
			const down = LEGS.filter((leg) => isDown("walk", leg, frame));
			expect(down.length).toBeGreaterThanOrEqual(2);
		}
	});

	it("trots on the diagonal and floats in the canter", () => {
		expect(
			apart(landing("trot", "fore-left"), landing("trot", "hind-right")),
		).toBeLessThan(0.05);
		expect(
			apart(landing("trot", "fore-left"), landing("trot", "fore-right")),
		).toBeCloseTo(0.5, 1);
		const inTheAir = frames.filter(
			(frame) => !LEGS.some((leg) => isDown("canter", leg, frame)),
		);
		expect(inTheAir.length).toBeGreaterThan(1);
	});

	it("changes the gait by the pace and does not flicker", () => {
		expect(gaitOf(0.3, "walk")).toBe("walk");
		expect(gaitOf(1.9, "walk")).toBe("canter");
		expect(gaitOf(1, "walk")).toBe("trot");
		const edge = 0.65;
		expect(gaitOf(edge, "walk")).toBe("walk");
		expect(gaitOf(edge, "trot")).toBe("trot");
	});

	it("falls on its side", () => {
		const back = [0, 1.45, 0] as const;
		const last = row("fall", CLIP_FRAMES - 1);
		expect(skinPoint(texture, last, 0, back)[1]).toBeLessThan(0.7);
	});

	it("has as many matrices as bones and one for none", () => {
		expect(texture.width).toBe((HORSE_BONES.length + 1) * 4);
		expect(texture.data.every(Number.isFinite)).toBe(true);
		expect(HORSE_BONES.length).toBeGreaterThan(BONES.length);
	});
});
