/** A save as it lies in the browser. */
import type { SavedMatch } from "../../src/saves/store";

export const saved = (part: Partial<SavedMatch> = {}): SavedMatch => ({
	id: "own-1",
	at: Date.UTC(2026, 11, 30, 12, 0),
	kind: "own",
	tick: 9800,
	houses: { own: "binsenfurt", foe: "sturmhut" },
	difficulty: "easy",
	land: { size: 128, seats: 2 },
	seed: 48213,
	data: Int32Array.of(1, -2, 3),
	view: null,
	...part,
});
