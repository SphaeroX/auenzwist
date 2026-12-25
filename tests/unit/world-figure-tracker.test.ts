import { describe, expect, it } from "vitest";
import { FigureTracker } from "../../src/world/figure-tracker";
import { snapshotOf } from "./world-fixtures";

function find(tracker: FigureTracker, id: number): number {
	for (let slot = 0; slot < tracker.slots; slot++) {
		if (tracker.alive[slot] && tracker.id[slot] === id) return slot;
	}
	return -1;
}

describe("figure tracker", () => {
	it("moves a figure evenly between two snapshots", () => {
		const tracker = new FigureTracker();
		tracker.update(snapshotOf(1, [{ id: 7, x: 10, y: 20 }]), 0);
		tracker.update(snapshotOf(2, [{ id: 7, x: 11, y: 20 }]), 100);
		tracker.advance(150);
		expect(tracker.x[find(tracker, 7)]).toBeCloseTo(10.5, 2);
		tracker.advance(200);
		expect(tracker.x[find(tracker, 7)]).toBeCloseTo(11, 2);
		tracker.advance(900);
		expect(tracker.x[find(tracker, 7)]).toBeCloseTo(11, 2);
	});

	it("does not jump when a snapshot comes early", () => {
		const tracker = new FigureTracker();
		tracker.update(snapshotOf(1, [{ id: 7, x: 10, y: 20 }]), 0);
		tracker.update(snapshotOf(2, [{ id: 7, x: 11, y: 20 }]), 100);
		tracker.advance(150);
		const slot = find(tracker, 7);
		const before = tracker.x[slot] ?? 0;
		tracker.update(snapshotOf(3, [{ id: 7, x: 12, y: 20 }]), 150);
		tracker.advance(150);
		expect(tracker.x[slot]).toBeCloseTo(before, 3);
	});

	it("turns the short way round", () => {
		const tracker = new FigureTracker();
		tracker.update(snapshotOf(1, [{ id: 1, x: 1, y: 1, heading: 1000 }]), 0);
		tracker.update(snapshotOf(2, [{ id: 1, x: 1, y: 1, heading: 24 }]), 100);
		tracker.advance(150);
		// Halfway is south: the sine is close to 0 and the cosine close to 1.
		expect(tracker.sin[find(tracker, 1)]).toBeCloseTo(0, 1);
		expect(tracker.cos[find(tracker, 1)]).toBeCloseTo(1, 1);
	});

	it("puts new figures at their place and never at the origin", () => {
		const tracker = new FigureTracker();
		tracker.update(snapshotOf(1, []), 0);
		tracker.update(snapshotOf(2, [{ id: 3, x: 30, y: 40 }]), 100);
		tracker.advance(101);
		expect(tracker.x[find(tracker, 3)]).toBeCloseTo(30, 3);
	});

	it("jumps over long distances instead of sliding", () => {
		const tracker = new FigureTracker();
		tracker.update(snapshotOf(1, [{ id: 3, x: 30, y: 40 }]), 0);
		tracker.update(snapshotOf(2, [{ id: 3, x: 60, y: 40 }]), 100);
		tracker.advance(110);
		expect(tracker.x[find(tracker, 3)]).toBeCloseTo(60, 3);
	});

	it("lets fallen soldiers lie for a while and removes civilians at once", () => {
		const tracker = new FigureTracker();
		tracker.update(
			snapshotOf(1, [
				{ id: 1, x: 5, y: 5, troop: 0 },
				{ id: 2, x: 6, y: 5, troop: -1 },
			]),
			0,
		);
		tracker.update(snapshotOf(2, []), 100);
		tracker.advance(150);
		expect(find(tracker, 2)).toBe(-1);
		expect(tracker.fallen[find(tracker, 1)]).toBeGreaterThan(0);
		tracker.advance(60_000);
		expect(find(tracker, 1)).toBe(-1);
	});

	it("reuses the slots of removed figures", () => {
		const tracker = new FigureTracker();
		for (let round = 0; round < 50; round++) {
			tracker.update(
				snapshotOf(round, [{ id: round, x: 5, y: 5, troop: -1 }]),
				round * 100,
			);
		}
		expect(tracker.slots).toBeLessThan(5);
	});

	it("grows beyond its first capacity and keeps the figures", () => {
		const tracker = new FigureTracker(4);
		const many = Array.from({ length: 300 }, (_, id) => ({ id, x: id, y: 1 }));
		tracker.update(snapshotOf(1, many), 0);
		tracker.advance(10);
		expect(tracker.x[find(tracker, 299)]).toBeCloseTo(299, 3);
	});

	it("walks by the distance covered, so a pause stops the legs", () => {
		const tracker = new FigureTracker();
		tracker.update(snapshotOf(1, [{ id: 1, x: 5, y: 5, activity: 1 }]), 0);
		tracker.update(snapshotOf(2, [{ id: 1, x: 5.2, y: 5, activity: 1 }]), 100);
		tracker.advance(200);
		const slot = find(tracker, 1);
		const walked = tracker.walked[slot] ?? 0;
		expect(walked).toBeCloseTo(0.2, 2);
		tracker.advance(5000);
		expect(tracker.walked[slot]).toBeCloseTo(walked, 5);
	});
});
