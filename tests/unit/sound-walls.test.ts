/** Walls are heard: masons at work, blows on stone and on wood, and a collapse. */
import { describe, expect, it } from "vitest";
import type { GameEvent, WallPiece } from "../../src/sim/protocol";
import { BattleEar } from "../../src/sound/battle-ear";
import { renderVoice } from "../../src/sound/voices";
import { piece, wallsOf } from "../support/wall-fakes";
import { snapshotOf } from "./world-fixtures";

const here = { x: 40, y: 40, zoom: 0.8 };
const at = { x: 40, y: 40 };

/** Voices of ten seconds in which every state shows the pieces of its tick. */
function listen(
	pieces: (tick: number) => WallPiece[],
	events: (tick: number) => GameEvent[] = () => [],
	from = here,
) {
	let state = 7;
	const ear = new BattleEar(() => {
		state = (state * 48_271) % 2_147_483_647;
		return state / 2_147_483_647;
	});
	return Array.from({ length: 100 }, (_, tick) => {
		ear.hearWalls(wallsOf({ pieces: pieces(tick) }));
		return ear.hear(snapshotOf(tick, [], { events: events(tick) }), from);
	}).flat();
}
const voicesOf = (heard: ReturnType<typeof listen>) => [
	...new Set(heard.map(({ voice }) => voice)),
];
const lost = (tick: number): GameEvent[] =>
	tick === 50 ? [{ kind: "wallLost", owner: 0, a: 1, ...at }] : [];

describe("the ear at a wall", () => {
	it("hears hammers while a wall is built, and silence once it stands", () => {
		const site = listen(() => [piece({ ...at, isUp: false, readyTick: 200 })]);
		expect(voicesOf(site)).toEqual(["mason"]);
		expect(site.length).toBeGreaterThan(5);
		expect(listen(() => [piece(at)])).toEqual([]);
	});

	it("tells blows on stone from blows on wood", () => {
		const stone = listen((tick) => [piece({ ...at, hp: 2400 - tick * 5 })]);
		expect(voicesOf(stone)).toEqual(["wall"]);
		const wood = listen((tick) => [
			piece({ ...at, part: "palisade", hp: 600 - tick * 5 }),
		]);
		expect(voicesOf(wood)).toEqual(["timber"]);
	});

	it("hears every collapse nearby, once", () => {
		const heard = listen((tick) => (tick < 50 ? [piece(at)] : []), lost);
		expect(heard.map(({ voice }) => voice)).toEqual(["collapse"]);
		expect(heard[0]?.gain).toBeGreaterThan(0.3);
		const far = { x: 90, y: 90, zoom: 0.8 };
		expect(listen(() => [], lost, far)).toEqual([]);
	});

	it("falls for longer than a blow and deeper", () => {
		const collapse = renderVoice("collapse", 22_050, 1);
		expect(collapse.length).toBeGreaterThan(
			renderVoice("wall", 22_050, 1).length * 1.5,
		);
		// Stones still roll in the second half.
		const late = collapse.slice(collapse.length / 2, collapse.length * 0.75);
		expect(Math.max(...late.map(Math.abs))).toBeGreaterThan(0.08);
	});
});
