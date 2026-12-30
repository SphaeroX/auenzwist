/** Battle and music go to the loudspeaker side by side, and nothing limits their sum. */
import { expect, it } from "vitest";
import { SoundSettings } from "../../src/sound/sound-settings";

/**
 * Highest factors at which both together stayed below 1, computed in Chrome over 30 s each with
 * six seeds, both pieces and eight sounds of battle at once: at most 0.95. With 0.9 for the
 * music it was 1.01, which crackles.
 */
const MEASURED = { battle: 0.6, music: 0.75 };

it("the loudest battle and the loudest music together do not overload the loudspeaker", () => {
	const settings = new SoundSettings();
	settings.setVolume(100);
	settings.setMusicVolume(100);
	expect(settings.level).toBeLessThanOrEqual(MEASURED.battle);
	expect(settings.musicLevel).toBeLessThanOrEqual(MEASURED.music);
});
