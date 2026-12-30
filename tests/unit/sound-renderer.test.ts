/** The waves are computed in a worker. The match itself never computes one, nor waits for one. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioRoom } from "../../src/sound/audio-room";
import { createBattleSound } from "../../src/sound/battle-sound";
import {
	createSoundRenderer,
	type FromRenderer,
	VARIANTS,
	WAVE_RATE,
} from "../../src/sound/renderer";
import { SoundSettings } from "../../src/sound/sound-settings";
import * as voices from "../../src/sound/voices";
import { snapshotOf } from "./world-fixtures";

vi.mock("../../src/sound/voices", { spy: true });

class FakeWorker {
	static all: FakeWorker[] = [];
	onmessage: ((event: { data: FromRenderer }) => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	onmessageerror: (() => void) | null = null;
	terminate = vi.fn();
	constructor() {
		FakeWorker.all.push(this);
	}
	sends(data: FromRenderer) {
		this.onmessage?.({ data });
	}
}

/** Every node of the loudspeaker, so that a test can follow the wires. */
class FakeNode {
	to: FakeNode[] = [];
	gain = { value: 1 };
	pan = { value: 0 };
	threshold = { value: 0 };
	ratio = { value: 0 };
	playbackRate = { value: 1 };
	buffer: { length: number } | null = null;
	onended: (() => void) | null = null;
	start = vi.fn();
	disconnect = vi.fn();
	connect(next: FakeNode) {
		this.to.push(next);
		return next;
	}
}

class FakeContext {
	static all: FakeContext[] = [];
	state = "running";
	currentTime = 0;
	destination = new FakeNode();
	sources: FakeNode[] = [];
	resume = vi.fn(async () => {});
	close = vi.fn(async () => {});
	createGain = () => new FakeNode();
	createDynamicsCompressor = () => new FakeNode();
	createStereoPanner = () => new FakeNode();
	createBufferSource = () => {
		const source = new FakeNode();
		this.sources.push(source);
		return source;
	};
	createBuffer = vi.fn((_channels: number, length: number, rate: number) => ({
		length,
		rate,
		copyToChannel: vi.fn(),
	}));
	constructor() {
		FakeContext.all.push(this);
	}
}

let page: EventTarget;
const click = () => page.dispatchEvent(new Event("pointerdown"));
const worker = () => FakeWorker.all.at(-1) as FakeWorker;
const context = () => FakeContext.all.at(-1) as FakeContext;
const wave = () => new Float32Array(64).fill(0.1);

/** A wall falls beside the camera every two seconds: nobody misses that. */
function collapses(sound: ReturnType<typeof createBattleSound>, count = 1) {
	for (let i = 0; i <= count; i++) {
		const event = { kind: "wallLost", owner: 0, a: 1, x: 40, y: 40 } as const;
		sound.hear(snapshotOf(++tick * 20, [], { events: [event] }), {
			x: 40,
			y: 40,
			zoom: 0.8,
		});
	}
}
let tick = 0;

beforeEach(() => {
	tick = 0;
	FakeWorker.all = [];
	FakeContext.all = [];
	page = new EventTarget();
	vi.stubGlobal("window", page);
	vi.stubGlobal("document", { hidden: false });
	vi.stubGlobal("Worker", FakeWorker);
	vi.stubGlobal("AudioContext", FakeContext);
	vi.mocked(voices.renderVoice).mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe("the sounds of battle", () => {
	it("are never computed by the match itself", () => {
		const sound = createBattleSound(new SoundSettings());
		click();
		collapses(sound, 40);
		expect(voices.renderVoice).not.toHaveBeenCalled();
		expect(FakeWorker.all).toHaveLength(1);
	});

	it("are silent until their wave is there, then heard", () => {
		const sound = createBattleSound(new SoundSettings());
		click();
		collapses(sound);
		worker().sends({ kind: "voice", voice: "blade", wave: wave() });
		collapses(sound);
		expect(context().sources).toEqual([]);
		worker().sends({ kind: "voice", voice: "collapse", wave: wave() });
		collapses(sound);
		expect(context().sources.length).toBeGreaterThan(0);
		for (const { buffer, start } of context().sources) {
			expect(buffer?.length).toBe(64);
			expect(start).toHaveBeenCalledOnce();
		}
	});

	it("take each wave into the loudspeaker only once", () => {
		const sound = createBattleSound(new SoundSettings());
		click();
		worker().sends({ kind: "voice", voice: "collapse", wave: wave() });
		collapses(sound, 6);
		expect(context().sources.length).toBeGreaterThan(1);
		expect(context().createBuffer).toHaveBeenCalledOnce();
		expect(context().createBuffer).toHaveBeenCalledWith(1, 64, WAVE_RATE);
	});

	it("stay silent, without an error, when the worker fails", () => {
		const sound = createBattleSound(new SoundSettings());
		click();
		const prevented = vi.fn();
		worker().onerror?.({ preventDefault: prevented });
		expect(prevented).toHaveBeenCalledOnce();
		expect(worker().terminate).toHaveBeenCalledOnce();
		collapses(sound, 3);
		click();
		expect(context().sources).toEqual([]);
		expect(FakeWorker.all).toHaveLength(1);
		expect(voices.renderVoice).not.toHaveBeenCalled();
	});

	it("stay silent where there is no worker at all", () => {
		vi.stubGlobal(
			"Worker",
			class {
				constructor() {
					throw new Error("not allowed");
				}
			},
		);
		const sound = createBattleSound(new SoundSettings());
		click();
		collapses(sound, 3);
		expect(context().sources).toEqual([]);
		sound.dispose();
	});

	it("cost nothing before the first input, nor while they are off", () => {
		const settings = new SoundSettings();
		const sound = createBattleSound(settings);
		collapses(sound);
		settings.toggle();
		click();
		expect(FakeWorker.all).toEqual([]);
		expect(FakeContext.all).toEqual([]);
		settings.toggle();
		click();
		click();
		expect(FakeWorker.all).toHaveLength(1);
		expect(FakeContext.all).toHaveLength(1);
	});

	it("end with the match, also halfway through the computing", () => {
		const sound = createBattleSound(new SoundSettings());
		click();
		sound.dispose();
		expect(worker().terminate).toHaveBeenCalledOnce();
		expect(context().close).toHaveBeenCalledOnce();
		click();
		expect(FakeWorker.all).toHaveLength(1);
		expect(FakeContext.all).toHaveLength(1);
	});
});

describe("the room of a match", () => {
	it("is shared: the battle opens no second loudspeaker and brings its own limiter", () => {
		const room = createAudioRoom(() => true);
		const sound = createBattleSound(new SoundSettings(), room);
		click();
		worker().sends({ kind: "voice", voice: "collapse", wave: wave() });
		collapses(sound);
		const audio = room.audio as unknown as FakeContext;
		expect(FakeContext.all).toEqual([audio]);
		let node = audio.sources[0] as FakeNode;
		const way = [node];
		while (node.to[0]) {
			node = node.to[0];
			way.push(node);
		}
		expect(way.at(-1)).toBe(audio.destination);
		expect(way.some(({ ratio }) => ratio.value > 1)).toBe(true);
	});

	it("opens if anyone in it wants to be heard", () => {
		let isWanted = false;
		const room = createAudioRoom(() => isWanted);
		click();
		expect(room.audio).toBeNull();
		isWanted = true;
		page.dispatchEvent(new Event("keydown"));
		expect(room.audio).not.toBeNull();
		context().state = "suspended";
		expect(room.audio).toBeNull();
		click();
		expect(context().resume).toHaveBeenCalled();
		room.dispose();
		room.dispose();
		expect(context().close).toHaveBeenCalledOnce();
	});
});

describe("the renderer", () => {
	it("ends its worker as soon as everything is computed", () => {
		const renderer = createSoundRenderer();
		renderer.start();
		worker().sends({ kind: "voice", voice: "ram", wave: wave() });
		expect(worker().terminate).not.toHaveBeenCalled();
		worker().sends({ kind: "done" });
		expect(worker().terminate).toHaveBeenCalledOnce();
		expect(renderer.wavesOf("ram")).toHaveLength(1);
		renderer.start();
		expect(FakeWorker.all).toHaveLength(1);
	});

	it("gets four waves of every voice, one after the other, without a copy", async () => {
		const sent: [FromRenderer, Transferable[]][] = [];
		vi.stubGlobal(
			"postMessage",
			(message: FromRenderer, transfer: Transferable[] = []) =>
				sent.push([message, transfer]),
		);
		await import("../../src/sound/render-worker");
		expect(sent.at(-1)?.[0]).toEqual({ kind: "done" });
		const waves = sent.slice(0, -1);
		expect(waves).toHaveLength(voices.VOICES.length * VARIANTS);
		const heard = new Map<string, Float32Array[]>();
		for (const [message, transfer] of waves) {
			if (message.kind !== "voice") throw new Error(message.kind);
			expect(transfer).toEqual([message.wave.buffer]);
			const all = heard.get(message.voice) ?? [];
			heard.set(message.voice, [...all, message.wave]);
		}
		expect([...heard.keys()]).toEqual([...voices.VOICES]);
		for (const [voice, [first, second]] of heard) {
			const name = voice as voices.Voice;
			expect(first).toEqual(voices.renderVoice(name, WAVE_RATE, 1));
			expect(second).not.toEqual(first);
		}
	});
});
