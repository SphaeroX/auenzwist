/** Whether and how loud the battle sounds, as the player chose. */

const STORAGE = "auenzwist.sound";
const FIRST_VOLUME = 50;
/** Even the full volume stays below that of other programs. */
const LOUDEST = 0.6;

type SoundStorage = Pick<Storage, "getItem" | "setItem">;

export class SoundSettings {
	isOn = true;
	/** 0 to 100. */
	volume = FIRST_VOLUME;
	/** Told after every change. */
	onChange: () => void = () => {};

	constructor(private readonly storage?: SoundStorage) {
		try {
			const stored = JSON.parse(storage?.getItem(STORAGE) ?? "null");
			this.isOn = stored?.on !== false;
			const volume = stored?.volume;
			if (typeof volume === "number") this.volume = limited(volume);
		} catch {
			// The first setting is a good one.
		}
	}

	/** Factor for the loudspeaker. The ear hears equal steps as equal ratios. */
	get level(): number {
		return this.isOn ? LOUDEST * (this.volume / 100) ** 2 : 0;
	}

	toggle(): void {
		this.isOn = !this.isOn;
		this.changed();
	}

	setVolume(volume: number): void {
		this.volume = limited(volume);
		this.changed();
	}

	private changed(): void {
		const { isOn: on, volume } = this;
		try {
			this.storage?.setItem(STORAGE, JSON.stringify({ on, volume }));
		} catch {
			// Without storage it lasts until the page is closed.
		}
		this.onChange();
	}
}

const limited = (volume: number) =>
	Number.isFinite(volume)
		? Math.round(Math.min(100, Math.max(0, volume)))
		: FIRST_VOLUME;
