/** Sounds of battle: own voices, few at a time, softer far away, silent when switched off. */
import { describe, expect, it } from "vitest";
import { KeyBindings } from "../../src/input/bindings";
import {
	ACTIVITIES,
	ALL_TROOPS,
	type Snapshot,
	UNITS_PER_TILE,
} from "../../src/sim/protocol";
import { BattleEar, MOST_PER_SECOND } from "../../src/sound/battle-ear";
import { SoundSettings } from "../../src/sound/sound-settings";
import { renderVoice, VOICES } from "../../src/sound/voices";
import { settingsWindow } from "../../src/ui/parts/settings-window";
import { KeySettings } from "../../src/ui/settings";
import { textOf } from "../../src/ui/vdom";
import { every } from "../support/match-pages";
import { building } from "../support/state";
import { snapshotOf } from "./world-fixtures";

const RATE = 22_050;
const HERE = 40 * UNITS_PER_TILE;

function battle(tick: number, count: number, part: Partial<Snapshot> = {}) {
	const spearman = ALL_TROOPS.indexOf("spearman");
	return snapshotOf(
		tick,
		Array.from({ length: count }, (_, i) => ({
			id: i,
			owner: i % 2,
			x: 40,
			y: 40,
			squad: 1,
			troop: spearman,
			activity: ACTIVITIES.indexOf("fight"),
		})),
		part,
	);
}
const near = { x: 40, y: 40, zoom: 0.8 };
let state = 1;
const random = () => {
	state = (state * 48_271) % 2_147_483_647;
	return state / 2_147_483_647;
};
const listen = (count: number, from = near, seconds = 20) => {
	const ear = new BattleEar(random);
	return Array.from({ length: seconds * 10 }, (_, i) =>
		ear.hear(battle(i, count), from),
	).flat();
};

describe("voices", () => {
	it.each(VOICES)("%s is short, clean and not too loud", (voice) => {
		const wave = renderVoice(voice, RATE, 1);
		expect(wave.length / RATE).toBeLessThan(1);
		expect(wave.every(Number.isFinite)).toBe(true);
		const peak = wave.reduce(
			(most, value) => Math.max(most, Math.abs(value)),
			0,
		);
		expect(peak).toBeGreaterThan(0.3);
		expect(peak).toBeLessThanOrEqual(1);
		// Begins and ends in silence, or it would click.
		expect(Math.abs(wave[0] ?? 1)).toBeLessThan(0.02);
		expect(Math.abs(wave.at(-1) ?? 1)).toBeLessThan(0.02);
		expect(renderVoice(voice, RATE, 1)).toEqual(wave);
		expect(renderVoice(voice, RATE, 2)).not.toEqual(wave);
	});
});

describe("the ear on the battlefield", () => {
	it("hears nothing in peace", () => {
		expect(listen(0)).toEqual([]);
	});

	it("hears more in a larger fight, but never a wall of noise", () => {
		const [few, many] = [listen(4), listen(800)];
		expect(few.length).toBeGreaterThan(5);
		expect(many.length).toBeGreaterThan(few.length);
		expect(many.length / 20).toBeLessThanOrEqual(MOST_PER_SECOND);
		for (const { gain, pan } of many) {
			expect(gain).toBeGreaterThan(0);
			expect(gain).toBeLessThanOrEqual(1);
			expect(Math.abs(pan)).toBeLessThanOrEqual(1);
		}
	});

	it("hears less from afar and from high above", () => {
		const loud = (from: typeof near) =>
			listen(40, from).reduce((sum, { gain }) => sum + gain, 0);
		expect(loud({ ...near, x: 60 })).toBeLessThan(loud(near) / 2);
		expect(loud({ ...near, zoom: 0.1 })).toBeLessThan(loud(near));
		expect(listen(40, { ...near, x: 95, y: 95 })).toEqual([]);
	});

	it("hears bows, blows on walls and hooves", () => {
		const heard = new Set<string>();
		const ear = new BattleEar(random);
		for (let i = 0; i < 200; i++) {
			const rider = snapshotOf(i, [
				{
					id: 1,
					owner: 0,
					x: 40,
					y: 40,
					squad: 1,
					troop: ALL_TROOPS.indexOf("mountedKnight"),
					activity: ACTIVITIES.indexOf("walk"),
				},
			]);
			const flight = Math.floor(i / 5);
			const snapshot = {
				...rider,
				buildings: [building({ id: 9, x: 40, y: 40, hp: 400 - i })],
				projectiles: Int32Array.from([flight, HERE, HERE, HERE, HERE, 5]),
				projectileCount: 1,
			};
			for (const { voice } of ear.hear(snapshot, near)) heard.add(voice);
		}
		expect([...heard].sort()).toEqual(["arrow", "bow", "hooves", "wall"]);
	});

	it("says nothing while the match stands still", () => {
		const ear = new BattleEar(random);
		ear.hear(battle(5, 80), near);
		const again = Array.from({ length: 50 }, () =>
			ear.hear(battle(5, 80), near),
		);
		expect(again.flat()).toEqual([]);
	});
});

describe("switch and volume", () => {
	const stored = new Map<string, string>();
	const storage = {
		getItem: (name: string) => stored.get(name) ?? null,
		setItem: (name: string, text: string) => void stored.set(name, text),
	};

	it("are on and moderate at first, and are remembered", () => {
		stored.clear();
		const sound = new SoundSettings(storage);
		expect([sound.isOn, sound.volume]).toEqual([true, 50]);
		sound.setVolume(30);
		sound.toggle();
		const later = new SoundSettings(storage);
		expect([later.isOn, later.volume, later.level]).toEqual([false, 30, 0]);
		later.toggle();
		expect(later.level).toBeGreaterThan(0);
		expect(later.level).toBeLessThan(0.3);
	});

	it("survive nonsense and a closed storage", () => {
		for (const text of ["{", "7", '{"volume":"x","on":3}', '{"volume":900}']) {
			stored.set("auenzwist.sound", text);
			const { volume } = new SoundSettings(storage);
			expect(volume).toBeGreaterThanOrEqual(0);
			expect(volume).toBeLessThanOrEqual(100);
		}
		const closed = () => {
			throw new Error("closed");
		};
		const sound = new SoundSettings({ getItem: closed, setItem: closed });
		sound.setVolume(20);
		expect(sound.volume).toBe(20);
	});

	it("stand in the settings", () => {
		const sound = new SoundSettings();
		const settings = new KeySettings(new KeyBindings(), sound);
		let drawn = 0;
		settings.onChange = () => drawn++;
		const view = () => every(settingsWindow(settings, () => {}));
		const toggle = () =>
			view().find(
				(node) =>
					node.tag === "button" && textOf(node).includes("Kampfgeräusche"),
			);
		const slider = () =>
			view().find(({ attributes }) => attributes.type === "range");
		expect(toggle()?.attributes["aria-pressed"]).toBe("true");
		expect(slider()?.attributes["aria-label"]).toBe(
			"Lautstärke der Kampfgeräusche",
		);
		const input = slider()?.attributes.onInput as (event: unknown) => void;
		input({ target: { value: "80" } });
		expect(sound.volume).toBe(80);
		expect(slider()?.attributes["aria-valuetext"]).toBe("80 Prozent");
		const click = toggle()?.attributes.onClick as () => void;
		click();
		expect(toggle()?.attributes["aria-pressed"]).toBe("false");
		expect(slider()?.attributes.disabled).toBe(true);
		expect(drawn).toBe(2);
	});
});
