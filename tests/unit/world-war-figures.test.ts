/** Six kinds of troops that look and move each in their own way, and signs above them. */
import { describe, expect, it } from "vitest";
import { ACTIVITIES, ALL_TROOPS, type Snapshot } from "../../src/sim/protocol";
import { arrowHeights } from "../../src/world/arrow-path";
import { clipOf, kindOfTroop } from "../../src/world/figure-look";
import { figureModel } from "../../src/world/figure-models";
import { FigureTracker } from "../../src/world/figure-tracker";
import { stateSigns } from "../../src/world/marks";
import {
	BONES,
	CLIP_FRAMES,
	CLIPS,
	createBoneTexture,
	joinTextures,
	skinPoint,
} from "../../src/world/skeleton";
import { SPRITES, signOf } from "../../src/world/sprite-atlas";
import { squad } from "../support/state";
import { warSquad } from "../support/war-state";
import { snapshotOf } from "./world-fixtures";

describe("the six kinds", () => {
	it("have a figure, a sign and movements of their own", () => {
		const kinds = ALL_TROOPS.map((_, i) => kindOfTroop(i));
		expect(kinds).toEqual([...ALL_TROOPS]);
		expect(new Set(ALL_TROOPS.map((kind) => signOf(kind, 0))).size).toBe(6);
		const shapes = kinds.map(
			(kind) => figureModel(kind, "near").positions.length,
		);
		expect(new Set(shapes).size).toBe(6);
		const walk = ACTIVITIES.indexOf("walk");
		expect(clipOf("sapper", walk, false)).toBe("axeWalk");
		expect(clipOf("shieldBearer", walk, false)).toBe("shieldWalk");
		expect(clipOf("mountedKnight", walk, false)).toBe("rideWalk");
		expect(clipOf("mountedKnight", walk, false, "canter")).toBe("rideCanter");
		expect(clipOf("sapper", ACTIVITIES.indexOf("work"), false)).toBe("work");
		for (const kind of kinds) {
			for (let i = 0; i < ACTIVITIES.length; i++) {
				expect(CLIPS).toHaveProperty(clipOf(kind, i, false));
			}
		}
	});

	it("keep their pictures apart", () => {
		const all = Object.entries(SPRITES);
		for (const [i, [name, a]] of all.entries()) {
			for (const value of a) {
				expect(value, name).toBeGreaterThanOrEqual(0);
				expect(value, name).toBeLessThanOrEqual(1);
			}
			for (const [other, b] of all.slice(i + 1)) {
				const isApart =
					a[2] <= b[0] || b[2] <= a[0] || a[1] <= b[3] || b[1] <= a[3];
				expect(isApart, `${name} and ${other}`).toBe(true);
			}
		}
	});

	it("sit in the saddle, hold the shield before them", () => {
		const texture = createBoneTexture();
		const at = (clip: keyof typeof CLIPS, name: string, frame = 0) => {
			const bone = BONES.findIndex((one) => one.name === name);
			const row = CLIPS[clip] * CLIP_FRAMES + frame;
			return skinPoint(texture, row, bone, BONES[bone]?.pivot ?? [0, 0, 0]);
		};
		expect(at("rideStand", "hips")[1]).toBeGreaterThan(1.5);
		expect(at("rideStand", "foot-left")[0]).toBeGreaterThan(0.3);
		expect(at("rideStand", "foot-right")[0]).toBeLessThan(-0.3);
		expect(at("shieldStand", "hand-left")[2]).toBeGreaterThan(0.25);
		expect(at("rideFall", "head", CLIP_FRAMES - 1)[1]).toBeLessThan(0.5);
	});

	it("join their bone textures without a change", () => {
		const a = { width: 8, height: 1, data: new Float32Array(32).fill(1) };
		const b = { width: 12, height: 2, data: new Float32Array(96).fill(2) };
		const { width, height, data } = joinTextures([a, b]);
		expect([width, height, data.length]).toEqual([12, 3, 144]);
		expect([data[31], data[32], data[48]]).toEqual([1, 0, 2]);
	});
});

describe("pace of a figure", () => {
	it("follows from the way between two snapshots", () => {
		const figures = new FigureTracker();
		const rider = (x: number) => [{ id: 3, owner: 0, x, y: 10, squad: 1 }];
		for (let i = 0; i <= 20; i++) {
			figures.update(snapshotOf(i * 2, rider(10 + i * 0.4)), i * 200);
		}
		// 0.4 tiles in two of ten steps per second.
		expect(figures.pace[0]).toBeCloseTo(2, 1);
	});
});

describe("arrows", () => {
	it("fly on the path of the simulation", () => {
		const war = {
			squads: new Map(),
			arrows: Int32Array.from([7, 340, 540, 200]),
			arrowCount: 1,
		};
		const snapshot = { war } as unknown as Snapshot;
		expect(arrowHeights(snapshot, 0, 7)).toEqual({
			start: 3.4,
			end: 5.4,
			apex: 2,
		});
		expect(arrowHeights(snapshot, 0, 8)).toBeNull();
		expect(arrowHeights({} as Snapshot, 0, 7)).toBeNull();
	});
});

describe("signs of height and flight", () => {
	it("stand above the squad that they are about", () => {
		const one = squad({ id: 5 });
		expect(stateSigns(one, undefined)).toEqual([]);
		expect(stateSigns(one, warSquad())).toEqual([]);
		expect(stateSigns(one, warSquad({ isHigher: true }))).toEqual([
			"signHigher",
		]);
		expect(stateSigns(one, warSquad({ isHigher: true, flees: true }))).toEqual([
			"signFlee",
		]);
	});
});
