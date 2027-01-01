/** Portcullises on their way down, also those of the other side and in gates of wood. */
import { expect, it } from "vitest";
import { decodeStrongholds } from "../../src/sim/decode";
import { grateAt, justFallen, restsOf } from "../../src/world/grates";
import { GRATE_FALL, wallModel } from "../../src/world/wall-models";

const words = (...list: number[]) =>
	decodeStrongholds(Int32Array.from([200, 4, 20, 128, ...list]));

it("reads the resting gates of the other side behind everything else", () => {
	const own = [1, 31, 120, 0, 3];
	const read = words(...own, 0, 0, 2, 70, 200, 71, 15);
	expect(read.hostileRests).toEqual(
		new Map([
			[70, 200],
			[71, 15],
		]),
	);
	expect(words(...own, 0, 0).hostileRests).toBeUndefined();
	expect(() => words(0, 0, 0, 1, 70)).toThrow(/strongholds/);
	expect(restsOf(read)).toEqual(
		new Map([
			[31, 120],
			[70, 200],
			[71, 15],
		]),
	);
});

it("tells whose portcullis has just fallen", () => {
	const at = (rest: number) => new Map([[70, rest]]);
	expect(justFallen(new Map(), at(200))).toEqual([70]);
	expect(justFallen(at(200), at(199))).toEqual([]);
	expect(justFallen(at(1), at(200))).toEqual([70]);
	expect(justFallen(at(1), new Map())).toEqual([]);
	// After loading it rests already.
	expect(justFallen(null, at(150))).toEqual([]);
});

it("lets the grate of a stone gate fall out of the gatehouse", () => {
	for (const state of ["open", "automatic", "shut"] as const) {
		const begin = grateAt({ part: "gate", state }, 0, true);
		expect(begin).toEqual({
			gate: "gateBare",
			grate: "grate",
			sunk: -GRATE_FALL,
		});
		expect(grateAt({ part: "gate", state }, 0.5, true)?.sunk).toBeCloseTo(
			-0.75 * GRATE_FALL,
		);
		// Once it is down, the shut gate has its own.
		expect(grateAt({ part: "gate", state }, null, true)).toBeNull();
	}
});

it("keeps the wooden grate in a gate of wood until somebody opens it", () => {
	const gate = { part: "palisadeGate", state: "shut" } as const;
	const falling = grateAt(gate, 0, true);
	expect(falling).toEqual({
		gate: "palisadeGateOpen",
		grate: "palisadeGrate",
		sunk: -GRATE_FALL,
	});
	expect(grateAt(gate, null, true)).toEqual({
		gate: "palisadeGateShut",
		grate: "palisadeGrate",
		sunk: 0,
	});
	expect(grateAt(gate, null, false)).toBeNull();
	expect(grateAt({ ...gate, state: "open" }, null, true)).toBeNull();
});

it("has nothing to do with walls and towers", () => {
	for (const part of ["wall", "palisade", "tower"] as const) {
		expect(grateAt({ part, state: "shut" }, 0, true)).toBeNull();
	}
});

it("fits the wooden grate between the posts and below the beam", () => {
	const { positions } = wallModel("palisadeGrate", true);
	const along = (axis: number) => positions.filter((_, i) => i % 3 === axis);
	expect(Math.max(...along(0).map(Math.abs))).toBeLessThanOrEqual(1.3);
	expect(Math.min(...along(1))).toBeGreaterThan(-0.1);
	expect(Math.max(...along(1))).toBeLessThan(3.1);
});
