/** Sieges from `tests/sim/siege_play.rs`, played on in the finished game. */
import { printedBy } from "./native-match";
import type { Scene } from "./native-walls-play";

/**
 * Sappers and spearmen before a hostile wall; an own wall that a ram and a ladder come for; a
 * storm of 400 men with every device.
 */
export type SiegeScene = "camp" | "defence" | "storm";

export function siegeScenesNatively(): Record<SiegeScene, Scene> {
	return JSON.parse(printedBy("siege_play", "print_saves", "saves"));
}
