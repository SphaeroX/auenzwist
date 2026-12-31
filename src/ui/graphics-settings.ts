/** How finely the world is drawn, as the player chose. Takes effect with the next match. */
import type { WorldOptions } from "../world/view";

export const GRAPHICS_CHOICES = ["auto", "low", "medium", "high"] as const;
type Choice = WorldOptions["quality"];

const STORAGE = "auenzwist.graphics";

export class GraphicsSettings {
	quality: Choice = "auto";
	/** Told after every change. */
	onChange: () => void = () => {};

	constructor(private readonly storage?: Pick<Storage, "getItem" | "setItem">) {
		try {
			const stored = JSON.parse(storage?.getItem(STORAGE) ?? "null");
			const known = GRAPHICS_CHOICES.find((one) => one === stored?.quality);
			this.quality = known ?? "auto";
		} catch {
			// The game chooses.
		}
	}

	choose(quality: Choice): void {
		this.quality = quality;
		try {
			this.storage?.setItem(STORAGE, JSON.stringify({ quality }));
		} catch {
			// Without storage it lasts until the page is closed.
		}
		this.onChange();
	}
}
