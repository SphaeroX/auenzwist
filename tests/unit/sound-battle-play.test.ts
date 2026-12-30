/** The sounds of battle on their way to the loudspeaker, and a loudspeaker that refuses. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioRoom } from "../../src/sound/audio-room";
import { createBattleSound } from "../../src/sound/battle-sound";
import { SoundSettings } from "../../src/sound/sound-settings";
import {
	type FakeNode,
	FakeWorker,
	installSpeaker,
	speaker,
} from "../support/fake-speaker";
import { snapshotOf } from "./world-fixtures";

const MOST_AT_ONCE = 8;
const near = { x: 40, y: 40, zoom: 0.8 };
let tick = 0;
let click: () => void;

/** A wall falls beside the camera every two seconds: nobody misses that. */
function collapses(sound: ReturnType<typeof createBattleSound>, count: number) {
	for (let i = 0; i < count; i++) {
		const event = { kind: "wallLost", owner: 0, a: 1, x: 40, y: 40 } as const;
		sound.hear(snapshotOf(++tick * 20, [], { events: [event] }), near);
	}
}
function start(settings = new SoundSettings()) {
	const sound = createBattleSound(settings);
	click();
	const wave = new Float32Array(64);
	FakeWorker.all[0]?.onmessage?.({
		data: { kind: "voice", voice: "collapse", wave },
	});
	// The first state tells the ear only where everything stands.
	collapses(sound, 1);
	return sound;
}

beforeEach(() => {
	tick = 0;
	({ click } = installSpeaker());
});
afterEach(() => vi.unstubAllGlobals());

describe("the sounds of battle", () => {
	it("are never more than eight at once, and go on when some have ended", () => {
		const sound = start();
		collapses(sound, 30);
		const { sources } = speaker();
		expect(sources).toHaveLength(MOST_AT_ONCE);
		for (const source of sources.slice(0, 3)) source.onended?.();
		collapses(sound, 30);
		expect(sources).toHaveLength(MOST_AT_ONCE + 3);
	});

	it("are silent in a hidden tab", () => {
		const sound = start();
		const before = speaker().sources.length;
		vi.stubGlobal("document", { hidden: true });
		collapses(sound, 5);
		expect(speaker().sources).toHaveLength(before);
		vi.stubGlobal("document", { hidden: false });
		collapses(sound, 1);
		expect(speaker().sources.length).toBeGreaterThan(before);
	});

	it("are as loud as the player wants", () => {
		const settings = new SoundSettings();
		const sound = start(settings);
		collapses(sound, 1);
		const way = (speaker().sources[0] as FakeNode).way;
		// Source, its own loudness, its side, the whole battle, limiter, loudspeaker.
		const whole = way.at(-3) as FakeNode;
		expect(way).toHaveLength(6);
		expect(whole.gain.value).toBe(settings.level);
		settings.setVolume(90);
		collapses(sound, 1);
		expect(whole.gain.value).toBe(settings.level);
	});
});

describe("a loudspeaker that refuses", () => {
	it("leaves the match silent, without an error and without computing", () => {
		vi.stubGlobal(
			"AudioContext",
			class {
				constructor() {
					throw new Error("no device");
				}
			},
		);
		// An error in a listener does not reach the click, so it is called by hand.
		const add = vi.spyOn(window, "addEventListener");
		const room = createAudioRoom(() => true);
		const wake = add.mock.calls[0]?.[1] as () => void;
		expect(wake).not.toThrow();
		expect(room.audio).toBeNull();
		expect(FakeWorker.all).toEqual([]);
		expect(() => room.dispose()).not.toThrow();
	});
});
