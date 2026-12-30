/** A loudspeaker and workers that note down what they are told, for tests without a browser. */
import { vi } from "vitest";

type Call = readonly unknown[];
/** A knob of a node. `calls` has every order that is given for later. */
export class FakeKnob {
	value = 1;
	calls: [name: string, ...Call][] = [];
	private readonly note =
		(name: string) =>
		(...call: Call) =>
			void this.calls.push([name, ...call]);
	setValueAtTime = this.note("set");
	linearRampToValueAtTime = this.note("ramp");
	setValueCurveAtTime = this.note("curve");
	setTargetAtTime = this.note("target");
	/** The orders of one kind, without its name. */
	of = (name: string) =>
		this.calls.filter(([kind]) => kind === name).map(([, ...call]) => call);
}

export class FakeNode {
	to: FakeNode[] = [];
	gain = new FakeKnob();
	pan = { value: 0 };
	threshold = { value: 0 };
	ratio = { value: 0 };
	playbackRate = { value: 1 };
	buffer: { length: number } | null = null;
	onended: (() => void) | null = null;
	start = vi.fn();
	stop = vi.fn();
	disconnect = vi.fn();
	connect(next: FakeNode) {
		this.to.push(next);
		return next;
	}
	/** The node and everything behind it, up to the loudspeaker. */
	get way(): FakeNode[] {
		return [this, ...(this.to[0]?.way ?? [])];
	}
}

export class FakeContext {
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
	createBuffer = (_channels: number, length: number) => ({
		length,
		copyToChannel: () => {},
	});
	constructor() {
		FakeContext.all.push(this);
	}
}

export class FakeWorker {
	static all: FakeWorker[] = [];
	onmessage: ((event: { data: unknown }) => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	terminate = vi.fn();
	constructor(readonly url: URL) {
		FakeWorker.all.push(this);
	}
}

/** Puts both in the place of the real ones and returns the page, on which the player clicks. */
export function installSpeaker(): { click: () => void } {
	FakeContext.all = [];
	FakeWorker.all = [];
	const page = new EventTarget();
	vi.stubGlobal("window", page);
	vi.stubGlobal("document", { hidden: false });
	vi.stubGlobal("Worker", FakeWorker);
	vi.stubGlobal("AudioContext", FakeContext);
	return { click: () => page.dispatchEvent(new Event("pointerdown")) };
}
export const speaker = () => FakeContext.all.at(-1) as FakeContext;
