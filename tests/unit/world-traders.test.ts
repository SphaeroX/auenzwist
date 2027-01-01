/** Strange merchants, carts on land and the day of the market: where they are drawn and how they look. */
import { describe, expect, it } from "vitest";
import type { Snapshot, Wagon } from "../../src/sim/protocol";
import type { ModelMesh } from "../../src/world/model-builder";
import {
	freightCartModel,
	marketDayModel,
	tiltModel,
} from "../../src/world/trader-models";
import { festivePlaces, wagonPlaces } from "../../src/world/traders";
import { commerce } from "../support/commerce-state";
import { building } from "../support/state";
import { tradeSnapshot } from "../support/trade-state";

const sizeOf = () => 3;
const wagon = (part: Partial<Wagon> = {}): Wagon => ({
	id: 9,
	owner: null,
	isCart: true,
	ware: null,
	amount: 0,
	x: 12.5,
	y: 10.5,
	heading: 0,
	...part,
});
const at = (
	wagons: Wagon[],
	rest: Partial<Snapshot> = {},
	day: Parameters<typeof commerce>[0] = {},
) => ({
	...tradeSnapshot({}, rest),
	commerce: commerce({ wagons, ...day }),
});

describe("who drives for trade", () => {
	it("glides between two states and turns the short way round", () => {
		const before = at([wagon({ heading: 1000 })]);
		const now = at([wagon({ y: 11.5, heading: 24 })]);
		const [half] = wagonPlaces(now, before, 0.5, sizeOf);
		expect(half).toMatchObject({ x: 12.5, owner: null, isCart: true });
		expect(half?.y).toBeCloseTo(11);
		expect(half?.cos).toBeCloseTo(1, 2);
		expect(half?.isMoving).toBe(true);
		const [still] = wagonPlaces(now, now, 0.5, sizeOf);
		expect(still?.isMoving).toBe(false);
	});

	it("keeps carts and rafts apart and sails past every pier", () => {
		const pier = building({ id: 5, kind: "landing", owner: 1, x: 9, y: 10 });
		const near = { x: 12.3, y: 11 };
		const now = at(
			[wagon({ isCart: false, ...near }), wagon({ id: 10, ...near })],
			{ buildings: [pier] },
		);
		const [raft, cart] = wagonPlaces(now, null, 1, sizeOf);
		expect(raft?.isCart).toBe(false);
		expect(raft?.x).toBeGreaterThan(12.7);
		expect(cart?.x).toBeCloseTo(12.3);
	});

	it("is nobody without research", () => {
		expect(wagonPlaces(tradeSnapshot(), null, 1, sizeOf)).toEqual([]);
		expect(wagonPlaces(null, null, 1, sizeOf)).toEqual([]);
	});
});

describe("the day of the market", () => {
	const buildings = [
		building({ id: 1, kind: "market" }),
		building({ id: 2, kind: "market", progress: 0.5 }),
		building({ id: 3, kind: "market", owner: 1 }),
		building({ id: 4, kind: "house" }),
	];
	const ids = (day: NonNullable<Parameters<typeof commerce>[0]>["day"]) =>
		festivePlaces(at([], { buildings }, { ...(day && { day }) })).map(
			({ id }) => id,
		);

	it("adorns the finished markets of whoever called it, as long as it lasts", () => {
		expect(ids({})).toEqual([]);
		expect(ids({ ticksLeft: 1 })).toEqual([1]);
		expect(ids({ foeTicksLeft: 1 })).toEqual([3]);
		expect(ids({ ticksLeft: 1, foeTicksLeft: 1 })).toEqual([1, 3]);
		expect(festivePlaces(null)).toEqual([]);
		expect(festivePlaces(tradeSnapshot({}, { buildings }))).toEqual([]);
	});
});

describe("the models", () => {
	const bounds = ({ positions }: ModelMesh) => {
		const axis = (k: number) =>
			Array.from(positions).filter((_, i) => i % 3 === k);
		const range = (k: number) =>
			[Math.min(...axis(k)), Math.max(...axis(k))] as const;
		return { x: range(0), y: range(1), z: range(2) };
	};
	const models = {
		tilt: tiltModel(),
		cart: freightCartModel(),
		day: marketDayModel(12),
	};

	it.each(Object.entries(models))("%s is a sound mesh", (_, model) => {
		expect(model.indices.length).toBeGreaterThan(30);
		expect(model.positions.every(Number.isFinite)).toBe(true);
		const count = model.positions.length / 3;
		expect(model.indices.every((i) => i < count)).toBe(true);
	});

	it("cover the freight and stay on raft and cart", () => {
		const tilt = bounds(models.tilt);
		expect(tilt.x[1]).toBeLessThan(1.5);
		expect(tilt.z[1] - tilt.z[0]).toBeLessThan(4.7);
		expect(bounds(models.cart).y[1]).toBeGreaterThan(1.8);
		expect(bounds(models.cart).x[1]).toBeLessThan(1);
	});

	it("keep the cloths on the plot, above the heads", () => {
		const day = bounds(models.day);
		for (const [low, high] of [day.x, day.z]) {
			expect(low).toBeGreaterThan(-6);
			expect(high).toBeLessThan(6);
		}
		expect(day.y[1]).toBeLessThan(6);
	});
});
