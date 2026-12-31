/** Whether and how loud battle and music sound, as the player chose. */

const STORAGE = "auenzwist.sound";
const FIRST_VOLUME = 50;
const FIRST_MUSIC_VOLUME = 40;
/** Even the full volume stays below that of other programs. */
const LOUDEST = 0.6;
/** Leaves room for the battle: with 0.9 both together overloaded the loudspeaker. */
const LOUDEST_MUSIC = 0.75;

type SoundStorage = Pick<Storage, "getItem" | "setItem">;

export class SoundSettings {
	isOn = true;
	/** 0 to 100. */
	volume = FIRST_VOLUME;
	isMusicOn = true;
	/** 0 to 100. */
	musicVolume = FIRST_MUSIC_VOLUME;
	/** Told after every change. */
	onChange: () => void = () => {};

	constructor(private readonly storage?: SoundStorage) {
		try {
			const stored = JSON.parse(storage?.getItem(STORAGE) ?? "null");
			this.isOn = stored?.on !== false;
			// Entries from before the music only have the first two. Who had silenced the game
			// shall not suddenly hear music.
			this.isMusicOn = (stored?.music ?? stored?.on) !== false;
			const { volume, musicVolume } = stored ?? {};
			if (typeof volume === "number") this.volume = limited(volume);
			if (typeof musicVolume === "number") {
				this.musicVolume = limited(musicVolume, FIRST_MUSIC_VOLUME);
			}
		} catch {
			// The first setting is a good one.
		}
	}

	/** Factor for the loudspeaker. The ear hears equal steps as equal ratios. */
	get level(): number {
		return this.isOn ? LOUDEST * (this.volume / 100) ** 2 : 0;
	}

	/** The same for the music. */
	get musicLevel(): number {
		return this.isMusicOn ? LOUDEST_MUSIC * (this.musicVolume / 100) ** 2 : 0;
	}

	toggle(): void {
		this.isOn = !this.isOn;
		this.changed();
	}

	setVolume(volume: number): void {
		this.volume = limited(volume);
		this.changed();
	}

	toggleMusic(): void {
		this.isMusicOn = !this.isMusicOn;
		this.changed();
	}

	setMusicVolume(volume: number): void {
		this.musicVolume = limited(volume, FIRST_MUSIC_VOLUME);
		this.changed();
	}

	private changed(): void {
		const { isOn: on, volume, isMusicOn: music, musicVolume } = this;
		try {
			const entry = { on, volume, music, musicVolume };
			this.storage?.setItem(STORAGE, JSON.stringify(entry));
		} catch {
			// Without storage it lasts until the page is closed.
		}
		this.onChange();
	}
}

const limited = (volume: number, first = FIRST_VOLUME) =>
	Number.isFinite(volume)
		? Math.round(Math.min(100, Math.max(0, volume)))
		: first;
