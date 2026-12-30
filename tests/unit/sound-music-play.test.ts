/** How the plan reaches the loudspeaker: loudness of each note, its end, and the change of pieces. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioRoom } from "../../src/sound/audio-room";
import { createMusic } from "../../src/sound/music";
import {
	type Fade,
	MusicPlan,
	type PlannedNote,
} from "../../src/sound/music-plan";
import { barOf, type Mood } from "../../src/sound/score";
import { SoundSettings } from "../../src/sound/sound-settings";
import { TONES } from "../../src/sound/tones";
import {
	type FakeNode,
	FakeWorker,
	installSpeaker,
	speaker,
} from "../support/fake-speaker";
import { snapshot } from "../support/state";

const SEED = 3;
const FRAME = 1 / 60;
const RELEASE = 0.18;
/** Every tone gets a length of its own, so that it can be told from its buffer. */
const lengthOf = (tone: string) =>
	100 + TONES.findIndex(({ name }) => name === tone);

function sendTones() {
	const worker = FakeWorker.all.find(({ url }) => /tone-/.test(String(url)));
	for (const { name } of TONES) {
		const samples = new Float32Array(lengthOf(name));
		worker?.onmessage?.({ data: { kind: "tone", name, samples } });
	}
	worker?.onmessage?.({ data: { kind: "done" } });
}
let click: () => void;
function start() {
	const settings = new SoundSettings();
	const room = createAudioRoom(
		() => false,
		() => true,
	);
	const music = createMusic(settings, room, SEED);
	click();
	return music;
}
/** Draws for some seconds and returns what the same plan demands by itself. */
function pass(
	music: ReturnType<typeof createMusic>,
	seconds: number,
	plan = new MusicPlan(SEED),
	mood: Mood = "calm",
) {
	const notes: PlannedNote[] = [];
	const fades: Fade[] = [];
	for (let i = 0; i < seconds / FRAME; i++) {
		speaker().currentTime += FRAME;
		const time = speaker().currentTime;
		music.update(false, time * 1000);
		const planned = plan.ahead(time, mood);
		notes.push(...planned.notes);
		fades.push(...planned.fades);
	}
	return { notes, fades };
}
/** Source, loudness of the note, branch of the piece, whole music, loudspeaker. */
const volumeOf = (source: FakeNode) => source.way[1] as FakeNode;
const branchOf = (source: FakeNode) => source.way[2] as FakeNode;

beforeEach(() => {
	({ click } = installSpeaker());
});
afterEach(() => vi.unstubAllGlobals());

describe("a note of the music", () => {
	it("is played as loud as it is written, at its time", () => {
		const music = start();
		sendTones();
		const { notes } = pass(music, 60);
		const { sources } = speaker();
		expect(sources).toHaveLength(notes.length);
		expect(notes.length).toBeGreaterThan(100);
		for (const [i, note] of notes.entries()) {
			const source = sources[i] as FakeNode;
			expect(source.buffer?.length, note.tone).toBe(lengthOf(note.tone));
			expect(source.start).toHaveBeenCalledExactlyOnceWith(note.start);
			expect(volumeOf(source).gain.value).toBe(note.gain);
		}
	});

	it("dies away at its end instead of breaking off, drum and drone by themselves", () => {
		const music = start();
		sendTones();
		music.foeHoldsAllRights = true;
		music.hear(snapshot({ tick: 1 }), 0);
		const { notes } = pass(music, 20, undefined, "tense");
		const kinds = new Set<string>();
		for (const [i, { tone, start, seconds, gain }] of notes.entries()) {
			const source = speaker().sources[i] as FakeNode;
			const { calls } = volumeOf(source).gain;
			const isLeft = /^dr/.test(tone);
			kinds.add(tone.split(" ")[0] ?? "");
			if (isLeft) {
				expect(calls).toEqual([]);
				expect(source.stop).not.toHaveBeenCalled();
				continue;
			}
			const end = start + seconds;
			expect(calls).toEqual([
				["set", gain, end],
				["ramp", 0, end + RELEASE],
			]);
			expect(source.stop).toHaveBeenCalledExactlyOnceWith(end + RELEASE);
		}
		expect(kinds).toEqual(new Set(["drone", "drum", "lute", "shawm"]));
	});

	it("leaves nothing connected behind", () => {
		const music = start();
		sendTones();
		pass(music, 5);
		for (const source of speaker().sources) {
			expect(volumeOf(source).disconnect).not.toHaveBeenCalled();
			source.onended?.();
			expect(volumeOf(source).disconnect).toHaveBeenCalledOnce();
		}
	});
});

describe("the music", () => {
	it("begins with the first bar and its fade only when all tones are there", () => {
		const music = start();
		pass(music, 20);
		expect(speaker().sources).toEqual([]);
		sendTones();
		const ready = speaker().currentTime;
		pass(music, 1);
		const [first] = speaker().sources as [FakeNode];
		const begin = first.start.mock.calls[0]?.[0];
		expect(begin).toBeGreaterThan(ready);
		expect(begin).toBeLessThan(ready + 0.5);
		const lengths = speaker().sources.map(({ buffer }) => buffer?.length);
		const bar = barOf("calm", SEED, 0).map(({ tone }) => lengthOf(tone));
		expect(lengths.slice(0, bar.length)).toEqual(bar);
		const [curve] = branchOf(first).gain.of("curve");
		expect(curve?.slice(1)).toEqual([begin, 3]);
	});

	it("lets one piece fall silent while the other rises, both on their own branch", () => {
		const music = start();
		sendTones();
		const plan = new MusicPlan(SEED);
		const before = pass(music, 10, plan);
		music.hear(
			snapshot({
				tick: 4,
				events: [{ kind: "underAttack", owner: 0, x: 1, y: 1, a: 0 }],
			}),
			speaker().currentTime * 1000,
		);
		const after = pass(music, 10, plan, "tense");
		const notes = [...before.notes, ...after.notes];
		const branches = new Map<Mood, FakeNode>();
		for (const [i, { mood }] of notes.entries()) {
			const branch = branchOf(speaker().sources[i] as FakeNode);
			branches.set(mood, branches.get(mood) ?? branch);
			expect(branch).toBe(branches.get(mood));
		}
		const { calm, tense } = Object.fromEntries(branches) as Record<
			Mood,
			FakeNode
		>;
		expect(calm).not.toBe(tense);
		// Nothing is heard of a piece before its first fade.
		expect([calm.gain.value, tense.gain.value]).toEqual([0, 0]);

		const change = after.fades[0]?.start;
		const [[, begin] = [], [falling, out, falls] = []] = calm.gain.of("curve");
		const [[rising, into, rises] = []] = tense.gain.of("curve");
		expect(begin).toBe(before.fades[0]?.start);
		expect([out, falls, into, rises]).toEqual([change, 3, change, 3]);
		const [down, up] = [falling, rising] as [Float32Array, Float32Array];
		expect([down[0], up.at(-1)]).toEqual([1, 1]);
		expect(down.at(-1)).toBeCloseTo(0, 6);
		expect(up[0]).toBe(0);
		// Two different tunes are together as loud as one if their squares add up to one.
		for (const [i, value] of down.entries()) {
			expect(value ** 2 + (up[i] ?? 0) ** 2).toBeCloseTo(1, 5);
		}
		expect(calm.gain.of("curve")).toHaveLength(2);
		expect(tense.gain.of("curve")).toHaveLength(1);
	});
});

describe("the calm piece", () => {
	const bars = Array.from({ length: 96 }, (_, i) => barOf("calm", SEED, i));

	it("has one drone at a time, every second bar", () => {
		for (const [i, bar] of bars.entries()) {
			const drones = bar.filter(({ tone }) => tone.startsWith("drone"));
			expect(drones, `bar ${i}`).toHaveLength(i % 2 ? 0 : 1);
		}
	});

	it("is adorned now and then by a short note before the tune", () => {
		const short = bars.flat().filter(({ beats }) => beats < 0.25);
		expect(short.length).toBeGreaterThan(10);
		expect(short.length).toBeLessThan(96);
	});
});
