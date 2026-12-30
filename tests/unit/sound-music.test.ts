/** The music in the room of the match: its tones, its own branch, and when it is silent. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioRoom } from "../../src/sound/audio-room";
import { createBattleSound } from "../../src/sound/battle-sound";
import { createMusic } from "../../src/sound/music";
import { SoundSettings } from "../../src/sound/sound-settings";
import type { FromToneRenderer } from "../../src/sound/tone-renderer";
import * as tones from "../../src/sound/tones";
import { snapshot } from "../support/state";

vi.mock("../../src/sound/tones", { spy: true });

class FakeWorker {
	static all: FakeWorker[] = [];
	onmessage: ((event: { data: FromToneRenderer }) => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	terminate = vi.fn();
	constructor(readonly url: URL) {
		FakeWorker.all.push(this);
	}
	sendsAll() {
		for (const { name } of tones.TONES) {
			const samples = new Float32Array(64).fill(0.1);
			this.onmessage?.({ data: { kind: "tone", name, samples } });
		}
		this.onmessage?.({ data: { kind: "done" } });
	}
}

class FakeParam {
	value = 1;
	set: [value: number, time: number][] = [];
	setValueAtTime = vi.fn((value: number) => {
		this.value = value;
	});
	linearRampToValueAtTime = vi.fn();
	setValueCurveAtTime = vi.fn();
	setTargetAtTime = vi.fn((value: number, time: number) => {
		this.set.push([value, time]);
	});
}
class FakeNode {
	to: FakeNode[] = [];
	gain = new FakeParam();
	ratio = { value: 0 };
	threshold = { value: 0 };
	buffer: { length: number } | null = null;
	onended: (() => void) | null = null;
	start = vi.fn();
	stop = vi.fn();
	disconnect = vi.fn();
	constructor(readonly kind: string) {}
	connect(next: FakeNode) {
		this.to.push(next);
		return next;
	}
}
class FakeContext {
	static all: FakeContext[] = [];
	state = "running";
	currentTime = 0;
	destination = new FakeNode("destination");
	sources: FakeNode[] = [];
	resume = vi.fn(async () => {});
	close = vi.fn(async () => {});
	createGain = () => new FakeNode("gain");
	createDynamicsCompressor = () => new FakeNode("limiter");
	createBufferSource = () => {
		const source = new FakeNode("source");
		this.sources.push(source);
		return source;
	};
	createBuffer = vi.fn((_channels: number, length: number) => ({
		length,
		duration: length / 22_050,
		copyToChannel: vi.fn(),
	}));
	constructor() {
		FakeContext.all.push(this);
	}
}

let page: EventTarget;
const click = () => page.dispatchEvent(new Event("pointerdown"));
const context = () => FakeContext.all.at(-1) as FakeContext;
const toneWorker = () =>
	FakeWorker.all.find(({ url }) => /tone-/.test(String(url))) as FakeWorker;

function room(settings = new SoundSettings()) {
	const shared = createAudioRoom(
		() => settings.isOn,
		() => settings.isMusicOn,
	);
	return { settings, shared, music: createMusic(settings, shared, 3) };
}
/** Lets the match draw for some seconds. */
function pass(
	music: ReturnType<typeof createMusic>,
	seconds: number,
	isStill = false,
) {
	for (let i = 0; i < seconds * 60; i++) {
		context().currentTime += 1 / 60;
		music.update(isStill, context().currentTime * 1000);
	}
}
/** The way of a tone to the loudspeaker. */
function wayOf(source: FakeNode): FakeNode[] {
	const way = [source];
	for (let node = source.to[0]; node; node = node.to[0]) way.push(node);
	return way;
}
/** What the loudness of the whole music was last set to. */
const loudness = () => {
	const way = wayOf(context().sources[0] as FakeNode);
	return way.at(-2)?.gain.set.at(-1)?.[0];
};

beforeEach(() => {
	FakeWorker.all = [];
	FakeContext.all = [];
	page = new EventTarget();
	vi.stubGlobal("window", page);
	vi.stubGlobal("document", { hidden: false });
	vi.stubGlobal("Worker", FakeWorker);
	vi.stubGlobal("AudioContext", FakeContext);
	vi.mocked(tones.renderTone).mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("the music", () => {
	it("waits for all its tones and then plays, computing nothing itself", () => {
		const { music } = room();
		music.update(false, 0);
		click();
		pass(music, 3);
		expect(context().sources).toEqual([]);
		toneWorker().sendsAll();
		expect(toneWorker().terminate).toHaveBeenCalledOnce();
		pass(music, 10);
		expect(context().sources.length).toBeGreaterThan(10);
		for (const { start, buffer } of context().sources) {
			expect(start).toHaveBeenCalledOnce();
			expect(start.mock.calls[0]?.[0]).toBeGreaterThan(3);
			expect(buffer?.length).toBe(64);
		}
		expect(tones.renderTone).not.toHaveBeenCalled();
		// Each tone goes into the loudspeaker only once.
		const { calls } = context().createBuffer.mock;
		expect(calls.length).toBeLessThanOrEqual(tones.TONES.length);
	});

	it("shares the room with the battle, but not its limiter", () => {
		const { settings, shared, music } = room();
		createBattleSound(settings, shared);
		click();
		toneWorker().sendsAll();
		pass(music, 5);
		expect(FakeContext.all).toHaveLength(1);
		const way = wayOf(context().sources[0] as FakeNode);
		expect(way.at(-1)).toBe(context().destination);
		expect(way.map(({ kind }) => kind)).not.toContain("limiter");
	});

	it("opens the room and computes on its own when the battle is off", () => {
		const settings = new SoundSettings();
		settings.toggle();
		const { shared, music } = room(settings);
		click();
		expect(shared.audio).not.toBeNull();
		expect(FakeWorker.all).toHaveLength(1);
		toneWorker().sendsAll();
		pass(music, 5);
		expect(context().sources.length).toBeGreaterThan(0);
	});

	it("costs nothing while it is off, and begins when it is switched on", () => {
		const settings = new SoundSettings();
		settings.toggleMusic();
		const { music } = room(settings);
		click();
		pass(music, 3);
		expect(toneWorker()).toBeUndefined();
		settings.toggleMusic();
		pass(music, 1);
		toneWorker().sendsAll();
		pass(music, 5);
		const before = context().sources.length;
		expect(before).toBeGreaterThan(0);
		settings.toggleMusic();
		pass(music, 10);
		expect(context().sources).toHaveLength(before);
		expect(loudness()).toBe(0);
	});

	it("is half as loud while the match is halted and silent in a hidden tab", () => {
		const { settings, music } = room();
		click();
		toneWorker().sendsAll();
		pass(music, 5);
		const full = settings.musicLevel;
		expect(loudness()).toBeCloseTo(full, 9);
		pass(music, 1, true);
		expect(loudness()).toBeCloseTo(full / 2, 9);
		vi.stubGlobal("document", { hidden: true });
		const before = context().sources.length;
		pass(music, 10, true);
		expect(loudness()).toBe(0);
		expect(context().sources).toHaveLength(before);
		vi.stubGlobal("document", { hidden: false });
		pass(music, 5);
		expect(loudness()).toBeCloseTo(full, 9);
		expect(context().sources.length).toBeGreaterThan(before);
	});

	it("follows a new volume at once", () => {
		const { settings, music } = room();
		click();
		toneWorker().sendsAll();
		pass(music, 3);
		settings.setMusicVolume(80);
		pass(music, 0.1);
		expect(loudness()).toBe(settings.musicLevel);
	});

	it("beats the drum once the player is attacked, also between two pictures", () => {
		const { music } = room();
		click();
		toneWorker().sendsAll();
		pass(music, 5);
		// Equal lengths tell nothing, so the branch of the piece does.
		const branches = () =>
			new Set(context().sources.map((source) => wayOf(source)[2]));
		expect(branches().size).toBe(1);
		const events = [
			{ kind: "underAttack", owner: 0, x: 1, y: 1, a: 0 },
		] as const;
		music.hear(snapshot({ tick: 4, events: [...events] }), 5000);
		music.hear(snapshot({ tick: 5 }), 5000);
		pass(music, 8);
		expect(branches().size).toBe(2);
	});

	it("stays silent, without an error, when its worker fails", () => {
		const { music } = room();
		click();
		const preventDefault = vi.fn();
		toneWorker().onerror?.({ preventDefault });
		expect(preventDefault).toHaveBeenCalledOnce();
		pass(music, 5);
		click();
		expect(context().sources).toEqual([]);
		expect(tones.renderTone).not.toHaveBeenCalled();
	});

	it("ends with the match", () => {
		const { music } = room();
		click();
		music.dispose();
		expect(toneWorker().terminate).toHaveBeenCalledOnce();
		expect(context().close).toHaveBeenCalledOnce();
		music.update(false, 9000);
	});
});

describe("the worker of the tones", () => {
	it("hands over every tone without a copy and says when it is done", async () => {
		const sent: [FromToneRenderer, Transferable[]][] = [];
		vi.stubGlobal(
			"postMessage",
			(message: FromToneRenderer, transfer: Transferable[] = []) =>
				sent.push([message, transfer]),
		);
		await import("../../src/sound/tone-render-worker");
		expect(sent.at(-1)?.[0]).toEqual({ kind: "done" });
		const names = sent.slice(0, -1).map(([message, transfer]) => {
			if (message.kind !== "tone") throw new Error(message.kind);
			expect(transfer).toEqual([message.samples.buffer]);
			return message.name;
		});
		expect(names).toEqual(tones.TONES.map(({ name }) => name));
	});
});
