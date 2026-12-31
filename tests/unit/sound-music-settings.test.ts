/** Switch and volume of the music stand beside those of the battle and never touch them. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SoundSettings } from "../../src/sound/sound-settings";

const stored = new Map<string, string>();
const storage = {
	getItem: (name: string) => stored.get(name) ?? null,
	setItem: (name: string, text: string) => void stored.set(name, text),
};
const kept = () => JSON.parse(stored.get("auenzwist.sound") ?? "null");

beforeEach(() => stored.clear());

describe("switch and volume of the music", () => {
	it("are on and at 40 at first", () => {
		const sound = new SoundSettings(storage);
		expect([sound.isMusicOn, sound.musicVolume]).toEqual([true, 40]);
		expect(sound.musicLevel).toBeGreaterThan(0);
		expect(sound.musicLevel).toBeLessThan(0.3);
	});

	it("are remembered and told, and leave the battle as it is", () => {
		const sound = new SoundSettings(storage);
		const told = vi.fn();
		sound.onChange = told;
		sound.setVolume(70);
		sound.setMusicVolume(25);
		sound.toggleMusic();
		expect(told).toHaveBeenCalledTimes(3);
		expect(kept()).toEqual({
			on: true,
			volume: 70,
			music: false,
			musicVolume: 25,
		});
		const later = new SoundSettings(storage);
		expect([later.isMusicOn, later.musicVolume]).toEqual([false, 25]);
		expect([later.isOn, later.volume]).toEqual([true, 70]);
		expect(later.musicLevel).toBe(0);
		expect(later.level).toBeGreaterThan(0);
		later.toggle();
		later.toggleMusic();
		expect(later.level).toBe(0);
		expect(later.musicLevel).toBeGreaterThan(0);
	});

	it("take over an entry from before the music", () => {
		stored.set("auenzwist.sound", '{"on":false,"volume":15}');
		const sound = new SoundSettings(storage);
		expect([sound.isOn, sound.volume]).toEqual([false, 15]);
		// Whoever had turned the sound off does not want to hear music all at once.
		expect([sound.isMusicOn, sound.musicVolume]).toEqual([false, 40]);
		sound.toggle();
		expect(new SoundSettings(storage).isMusicOn).toBe(false);

		stored.set("auenzwist.sound", '{"on":true,"volume":15}');
		expect(new SoundSettings(storage).isMusicOn).toBe(true);
	});

	it("survive nonsense", () => {
		for (const [text, volume] of [
			["{", 40],
			["7", 40],
			["null", 40],
			['{"music":3,"musicVolume":"x"}', 40],
			['{"musicVolume":900}', 100],
			['{"musicVolume":-4}', 0],
			['{"musicVolume":null}', 40],
		] as const) {
			stored.set("auenzwist.sound", text);
			const sound = new SoundSettings(storage);
			expect([sound.isMusicOn, sound.musicVolume], text).toEqual([
				true,
				volume,
			]);
		}
		const sound = new SoundSettings(storage);
		sound.setMusicVolume(Number.NaN);
		expect(sound.musicVolume).toBe(40);
	});

	it("work without a storage and with a closed one", () => {
		const closed = () => {
			throw new Error("closed");
		};
		for (const sound of [
			new SoundSettings(),
			new SoundSettings({ getItem: closed, setItem: closed }),
		]) {
			sound.setMusicVolume(12);
			sound.toggleMusic();
			expect([sound.isMusicOn, sound.musicVolume]).toEqual([false, 12]);
		}
	});

	it("never let the loudest music overload the loudspeaker", () => {
		const sound = new SoundSettings();
		sound.setMusicVolume(100);
		expect(sound.musicLevel).toBeLessThanOrEqual(1);
	});
});
