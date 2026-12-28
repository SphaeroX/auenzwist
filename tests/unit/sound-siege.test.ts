/** A siege is heard: carpenters, the arm of the sling, impacts, the ram, fire and bees. */
import { describe, expect, it } from "vitest";
import type { Siege } from "../../src/sim/protocol";
import { BattleEar } from "../../src/sound/battle-ear";
import { device, siegeOf } from "../support/siege-fakes";
import { snapshotOf } from "./world-fixtures";

const at = { x: 40, y: 40 };

function listen(siege: (tick: number) => Partial<Siege>, from = at) {
	let state = 7;
	const ear = new BattleEar(() => {
		state = (state * 48_271) % 2_147_483_647;
		return state / 2_147_483_647;
	});
	return Array.from({ length: 100 }, (_, tick) => {
		ear.hearSiege(siegeOf(siege(tick)));
		return ear.hear(snapshotOf(tick, []), { ...from, zoom: 0.8 });
	}).flat();
}
const voices = (heard: ReturnType<typeof listen>) =>
	[...new Set(heard.map(({ voice }) => voice))].sort();

describe("the ear at a siege", () => {
	it("hears carpenters at a site, and nothing from gear that rests", () => {
		const site = (tick: number) => ({
			gear: [device({ ...at, workLeft: 4000 - tick * 10 })],
		});
		expect(voices(listen(site))).toEqual(["timber"]);
		expect(listen(() => ({ gear: [device(at)] }))).toEqual([]);
	});

	it("hears every shot and every impact, once each", () => {
		const heard = listen((tick) => ({
			stones:
				tick >= 20 && tick < 40
					? [
							{
								id: 7,
								owner: 0,
								from: at,
								to: { x: 44, y: 40 },
								startTick: 20,
								landTick: 40,
							},
						]
					: [],
		}));
		expect(heard.map(({ voice }) => voice)).toEqual(["sling", "impact"]);
	});

	it("hears each blow of a ram when its work begins anew", () => {
		const heard = listen((tick) => ({
			gear: [device({ ...at, goal: 202, work: (tick % 30) * 8 })],
		}));
		expect(heard.map(({ voice }) => voice)).toEqual(["ram", "ram", "ram"]);
	});

	it("hears fire crackle and bees hum as long as they are there", () => {
		const fire = { ...at, ticksLeft: 90, restTicks: 190, owner: 1 };
		expect(voices(listen(() => ({ fires: [fire] })))).toEqual(["fire"]);
		expect(voices(listen(() => ({ swarms: [fire] })))).toEqual(["bees"]);
		const over = { ...fire, ticksLeft: 0 };
		expect(listen(() => ({ fires: [over], swarms: [over] }))).toEqual([]);
		expect(listen(() => ({ fires: [fire] }), { x: 90, y: 90 })).toEqual([]);
	});
});
